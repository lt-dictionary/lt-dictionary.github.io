import { type CDPSession, expect, type Page, test } from '@playwright/test';

import { GATVE_DECK, openWith } from './deck-steps';

const button = (page: Page) => page.getByRole('button', { name: 'Įdiegti programėlę', exact: true });

/** Chrome's own question cannot be answered by a check, so the event that offers it is acted. */
const offer = (page: Page, outcome: 'accepted' | 'dismissed') =>
	page.evaluate((answer) => {
		const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
			prompt: async () => {
				(window as unknown as { asked: number }).asked = 1;
				if (answer === 'accepted') window.dispatchEvent(new Event('appinstalled'));
			},
			userChoice: Promise.resolve({ outcome: answer })
		});
		window.dispatchEvent(event);
		return event.defaultPrevented;
	}, outcome);
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked?: number }).asked);
const openAnew = async (page: Page) => {
	await page.goto('#/decks/g1');
	await expect(page.getByRole('heading', { name: 'Gatvė ir kt.' })).toBeVisible();
	await page.goto('#/decks');
	await expect(page.getByRole('button', { name: 'Nauja kaladė' })).toBeVisible();
};

/** The checks' own Chrome may be ready by itself; its event is held back so that only the acted one counts. */
test.beforeEach(({ page }) => page.addInitScript(() => window.addEventListener('beforeinstallprompt', (event) => event.isTrusted && event.stopImmediatePropagation(), { capture: true })));

test('the browser becomes ready later: nothing moves, and the button is there when the list is opened next', async ({ page }) => {
	await openWith(page, GATVE_DECK);
	const list = page.locator('#decks');
	await expect(page.getByRole('button', { name: 'Nauja kaladė' })).toBeVisible();
	const before = await list.innerHTML();
	expect(await offer(page, 'accepted')).toBe(true);
	await page.waitForTimeout(200);
	expect(await list.innerHTML()).toBe(before);
	await openAnew(page);
	await expect(button(page)).toBeVisible();
	await expect(page.locator('.deck-copies')).toContainText('Įdiegtai programėlei leisti rašyti užtenka vieną kartą.');
});

for (const [name, outcome] of [
	['agreed', 'accepted'],
	['declined', 'dismissed']
] as const)
	test(`${name}: the button has asked once and is gone, and the page works as before`, async ({ page }) => {
		await openWith(page, GATVE_DECK);
		await offer(page, outcome);
		await openAnew(page);
		await button(page).click();
		await expect(button(page)).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Rinktis aplanką' })).toBeFocused();
		expect(await asked(page)).toBe(1);
		await openAnew(page);
		await expect(button(page)).toHaveCount(0);
		await page.getByRole('button', { name: 'Nauja kaladė' }).click();
		await expect(page.locator('article.deck-item')).toHaveCount(2);
	});

test('ready before the decks are opened from the sentence form', async ({ page }) => {
	await openWith(page, GATVE_DECK);
	await page.goto('#/sentences');
	await page.reload();
	await expect(page.locator('#nustatymai')).toBeVisible();
	await offer(page, 'accepted');
	await page.goto('#/decks');
	await expect(button(page)).toBeVisible();
});

test('ready without a deck: the button waits for the first one', async ({ page }) => {
	await openWith(page, null);
	await page.goto('#/sentences');
	await page.reload();
	await expect(page.locator('#nustatymai')).toBeVisible();
	await offer(page, 'accepted');
	await page.goto('#/decks');
	await expect(page.getByRole('button', { name: 'Nauja kaladė' })).toBeVisible();
	await expect(button(page)).toHaveCount(0);
	await page.getByRole('button', { name: 'Nauja kaladė' }).click();
	await expect(button(page)).toBeVisible();
});

test('a browser that cannot write to a folder but installs apps: the button without the sentence on folders', async ({ page }) => {
	await page.addInitScript(() => {
		delete window.showDirectoryPicker;
		delete (Window.prototype as Window).showDirectoryPicker;
	});
	await openWith(page, GATVE_DECK);
	await offer(page, 'accepted');
	await openAnew(page);
	await expect(button(page)).toBeVisible();
	await expect(page.locator('.deck-copies p')).toHaveCount(0);
	await button(page).click();
	await expect(page.locator('.deck-copies')).toHaveCount(0);
});

test('a browser that offers nothing: no button', async ({ page }) => {
	await openWith(page, GATVE_DECK);
	await openAnew(page);
	await expect(button(page)).toHaveCount(0);
});

test('Chrome finds no fault with the manifest, whose icons are images of their size', async ({ page, context, request }) => {
	await page.goto('#/decks');
	await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
	const session: CDPSession = await context.newCDPSession(page);
	const { url, errors, data } = await session.send('Page.getAppManifest');
	expect(new URL(url).pathname).toBe('/practice/app.webmanifest');
	expect(errors).toEqual([]);
	expect((await request.get(url)).headers()['content-type']).toBe('application/manifest+json');
	const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
	// The checks run in a private context, which installs nothing.
	expect(installabilityErrors.map(({ errorId }) => errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
	for (const { src, sizes } of (JSON.parse(data!) as { icons: { src: string; sizes: string }[] }).icons) {
		const size = await page.evaluate(async (address) => {
			const image = new Image();
			image.src = address;
			await image.decode();
			return `${image.naturalWidth}x${image.naturalHeight}`;
		}, new URL(src, url).href);
		expect(size).toBe(sizes);
	}
});

test('only the practice page names the manifest, and not while the page is still loading', async ({ page }) => {
	await page.clock.install();
	for (const [path, count] of [['./', 1], ['../', 0], ['../zodynas/noun/gatve.html', 0]] as const) {
		await page.goto(path);
		await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
		await page.clock.runFor(3000);
		await expect(page.locator('link[rel="manifest"]')).toHaveCount(count);
	}
});
