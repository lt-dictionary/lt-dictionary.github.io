import { expect, type Page, test } from '@playwright/test';

/** The fonts the browser draws the text of the first `selector` with, as `<family> <site or system>`. The protocol tells them of one element at a time. */
async function drawnWith(page: Page, selector: string): Promise<string[]> {
	// Text a check has just added has no fonts until the browser draws it.
	await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
	const client = await page.context().newCDPSession(page);
	await client.send('DOM.enable');
	await client.send('CSS.enable');
	const { root } = await client.send('DOM.getDocument');
	const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector });
	const inside = await client.send('DOM.querySelectorAll', { nodeId, selector: '*' });
	const fonts = [];
	for (const id of [nodeId, ...inside.nodeIds]) fonts.push(...(await client.send('CSS.getPlatformFontsForNode', { nodeId: id })).fonts);
	await client.detach();
	return [...new Set(fonts.map((font) => `${font.familyName} ${font.isCustomFont ? 'site' : 'system'}`))];
}

const fontRequests = (page: Page) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('.woff2')) requests.push(new URL(request.url()).pathname);
	});
	return requests;
};

/** Loads a page and waits for every font file its text asks for. */
async function open(page: Page, path: string): Promise<void> {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await page.evaluate(() => document.fonts.ready);
}

const LATIN = ['/fonts/noto-sans-latin-400.woff2', '/fonts/noto-sans-latin-700.woff2'];

for (const { path, texts } of [
	{ path: '', texts: ['h1', '.menu-list summary'] },
	{ path: 'zodynas/noun/gatve.html', texts: ['h1', 'td[data-cell="declension.plural.genitive"]'] },
	{ path: 'zodynas/verb/ryskinti.html', texts: ['h1', 'th[scope="row"]', 'td[data-cell]'] },
	{ path: 'practice/#/decks', texts: ['h1', 'button[type="button"].btn-primary'] },
	{ path: 'zodynas/nera/', texts: ['h1', 'main p'] }
])
	test(`/${path} shows its texts and controls in the site's font`, async ({ page }) => {
		await open(page, path);
		for (const text of texts) expect(await drawnWith(page, text), text).toEqual(['Noto Sans site']);
	});

test('the actions in the menu of a word are in the site’s font', async ({ page }) => {
	await open(page, 'zodynas/noun/gatve.html');
	await page.getByRole('button', { name: 'Kirčiai ir pratybos' }).click();
	expect(await drawnWith(page, '.word-menu-panel .action')).toEqual(['Noto Sans site']);
});

test('letters with a mark of their own under the stress mark, and Russian, come from the site’s font', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('stress-marks', 'on'));
	await open(page, 'zodynas/adjective/aiskus.html');
	expect(await drawnWith(page, '.translations [lang="ru"]')).toEqual(['Noto Sans site']);
	await page.locator('main').evaluate((main) => main.insertAdjacentHTML('afterbegin', '<p id="marks">ė́ ė̃ ų̃ ū́ ū̃ ą́ į́ į̃ ę̃ r̃ l̃ m̃</p>'));
	expect(await drawnWith(page, '#marks')).toEqual(['Noto Sans site']);
});

test('a page fetches each Latin file once, and the Cyrillic one only for Russian text', async ({ page }) => {
	const requests = fontRequests(page);
	await open(page, 'zodynas/noun/abadas.html');
	expect([...requests].sort()).toEqual(LATIN);
	requests.length = 0;
	await open(page, 'zodynas/adjective/aiskus.html');
	expect(requests.filter((path) => path.includes('cyrillic'))).toEqual(['/fonts/noto-sans-cyrillic-400.woff2']);
	expect(requests.filter((path) => path.includes('latin')).sort()).toEqual(LATIN);
});

test('a page whose font does not load is whole in a system font, and its menu works', async ({ page }) => {
	await page.route('**/*.woff2*', (route) => route.abort());
	await page.goto('zodynas/noun/gatve.html');
	expect((await drawnWith(page, 'h1')).every((font) => font.endsWith('system'))).toBe(true);
	await expect(page.locator('td[data-cell="declension.plural.genitive"]')).toBeVisible();
	await page.getByRole('button', { name: 'Kirčiai ir pratybos' }).click();
	await page.getByRole('checkbox', { name: 'Rodyti kirčius' }).check();
	await expect(page.locator('h1')).toHaveText('gãtvė', { useInnerText: true });
});

/** The edges, in the page, of every text, table and control in sight. */
const edges = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>('body *')]
			.filter((el) => el.getClientRects().length && !el.closest('.stressed, .plain, svg'))
			.map((el) => {
				const range = document.createRange();
				range.selectNodeContents(el);
				return [el.getBoundingClientRect(), range.getBoundingClientRect()].flatMap(({ left, right, top, bottom }) => [left, right, top + scrollY, bottom + scrollY]);
			})
	);

for (const width of [1280, 320])
	for (const path of ['noun/gatve.html', 'noun/namas.html', 'verb/ryskinti.html', 'verb/eiti.html', 'adjective/aiskus.html', 'participle/uzdarytas.html'])
		test(`switching the stress marks of ${path} moves nothing at ${width} px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await open(page, `zodynas/${path}`);
			const before = await edges(page);
			await page.evaluate(() => document.documentElement.setAttribute('data-stress', 'on'));
			await expect(page.locator('h1 .stressed')).toBeVisible();
			const after = await edges(page);
			expect(before.length).toBeGreaterThan(50);
			expect(after).toHaveLength(before.length);
			const moved = before.map((box, index) => Math.max(...box.map((edge, side) => Math.abs(edge - after[index][side]))));
			expect(Math.max(...moved)).toBeLessThanOrEqual(0.05);
		});
