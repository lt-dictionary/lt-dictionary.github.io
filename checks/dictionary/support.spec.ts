import { expect, type Page, test } from '@playwright/test';

import { CHECKED_PAGES } from './pages';

test.describe('at a viewport 320 CSS pixels wide', () => {
	test.use({ viewport: { width: 320, height: 568 } });

	for (const path of CHECKED_PAGES) {
		test(`${path} does not scroll sideways`, async ({ page }) => {
			await page.goto(path);
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}

	test('the rỹškinti conjugation table scrolls sideways in its block with the keyboard', async ({ page }) => {
		await page.goto('verb/ryskinti.html');
		const block = page.locator('.table-scroll').first();
		const widths = await block.evaluate((b) => ({ scroll: b.scrollWidth, client: b.clientWidth }));
		expect(widths.scroll).toBeGreaterThan(widths.client);
		await block.focus();
		await expect(block).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => block.evaluate((b) => b.scrollLeft)).toBeGreaterThan(0);
	});

	/** Scrolls the first table block to its end; returns where its row headers and title then are. */
	async function scrolledToEnd(page: import('@playwright/test').Page, title: string) {
		const heading = page.locator('#forms ~ h3', { hasText: title }).first();
		const block = heading.locator('xpath=following-sibling::div[1]');
		const before = await heading.boundingBox();
		await block.evaluate((b) => (b.scrollLeft = b.scrollWidth));
		await expect.poll(() => block.evaluate((b) => b.scrollLeft)).toBeGreaterThan(0);
		const left = (await block.boundingBox())!.x;
		const headers = await block.locator('tbody th').evaluateAll((ths) => ths.map((th) => ({ text: th.firstChild!.textContent!.trim(), x: th.getBoundingClientRect().x })));
		return { left, headers, before, after: await heading.boundingBox() };
	}

	test('the rỹškinti conjugation table keeps its row headers and its title in view when scrolled to its end', async ({ page }) => {
		await page.goto('verb/ryskinti.html');
		const { left, headers, before, after } = await scrolledToEnd(page, 'Asmenavimas');
		expect(headers.map((h) => h.text)).toEqual(['aš', 'tu', 'jis / ji', 'mes', 'jūs', 'jie / jos']);
		for (const header of headers) expect(Math.abs(header.x - left)).toBeLessThanOrEqual(1);
		expect(after).toEqual(before);
		expect(before!.x).toBeGreaterThanOrEqual(0);
	});

	test('a person’s row header of rỹškinti takes 2 lines: its pronoun and its note', async ({ page }) => {
		await page.goto('verb/ryskinti.html');
		const header = page.locator('.paradigm-table tbody th').first();
		const lines = await header.evaluate((th) => {
			const line = parseFloat(getComputedStyle(th.querySelector('.note')!).lineHeight);
			const text = parseFloat(getComputedStyle(th).lineHeight);
			const padding = parseFloat(getComputedStyle(th).paddingTop) + parseFloat(getComputedStyle(th).paddingBottom);
			return { height: th.getBoundingClientRect().height - padding, twoLines: text + line };
		});
		expect(lines.height).toBeLessThanOrEqual(lines.twoLines + 1);
	});

	test('the aiškùs declension table keeps its case row headers in view when scrolled to its end', async ({ page }) => {
		await page.goto('adjective/aiskus.html');
		const { left, headers } = await scrolledToEnd(page, 'Linksniavimas');
		expect(headers.map((h) => h.text)).toEqual(['V.', 'K.', 'N.', 'G.', 'Įn.', 'Vt.', 'Š.']);
		for (const header of headers) expect(Math.abs(header.x - left)).toBeLessThanOrEqual(1);
	});

	test('the gãtvė declension table fits its block, with its title above it', async ({ page }) => {
		await page.goto('noun/gatve.html');
		const block = page.locator('#forms ~ .table-scroll').first();
		const widths = await block.evaluate((b) => ({ scroll: b.scrollWidth, client: b.clientWidth }));
		expect(widths.scroll).toBeLessThanOrEqual(widths.client);
		await expect(block.locator('xpath=preceding-sibling::*[1]')).toHaveText('Linksniavimas');
	});
});

test.describe('with JavaScript turned off', () => {
	test.use({ javaScriptEnabled: false });

	test('the page of aiškùs shows its plain heading, its four tables with each form once, and the footer', async ({ page }) => {
		await page.goto('adjective/aiskus.html');
		await expect(page.locator('h1')).toHaveText('aiškus', { useInnerText: true });
		await expect(page.locator('table')).toHaveCount(4);
		await expect(page.locator('td[data-cell="declension.masculine.singular.genitive"]')).toHaveText('aiškaũs', { useInnerText: true });
		await expect(page.locator('#word-menu')).toBeHidden();
		await expect(page.locator('footer a[href="https://github.com/lt-dictionary/lt-dictionary"]')).toBeVisible();
	});
});

test('every request of the checked pages goes to the site itself', async ({ page, baseURL }) => {
	const origin = new URL(baseURL!).origin;
	const requests: string[] = [];
	page.on('request', (request) => requests.push(request.url()));
	for (const path of CHECKED_PAGES) await page.goto(path);
	expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test.describe('under a subpath', () => {
	test('a letter page with a Lithuanian letter and the stylesheet load', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('link', { name: 'Š', exact: true }).click();
		await expect(page).toHaveURL(/\/zodynas\/letters\/%C5%A1\.html$/);
		await expect(page.locator('h1')).toHaveText('Š');
		// The stylesheet sets the page's column: without it main would touch the window's edge.
		const inset = await page.locator('main').evaluate((main) => getComputedStyle(main).marginLeft);
		expect(inset).not.toBe('0px');
	});

	test('an entry links back to its letter under the subpath', async ({ page }) => {
		await page.goto('adjective/aiskus.html');
		await trail(page).getByRole('link', { name: 'A', exact: true }).click();
		await expect(page).toHaveURL(/\/zodynas\/letters\/a\.html$/);
	});

	test('Temos in the trail of a topic opens the topics on the home page, their heading below the menu bar', async ({ page, baseURL }) => {
		await page.goto('categories/topic/colors.html');
		await trail(page).getByRole('link', { name: 'Temos', exact: true }).click();
		await expect(page).toHaveURL(new URL('/#topic', baseURL).href);
		const heading = page.getByRole('heading', { name: 'Temos' });
		await expect(heading).toBeInViewport();
		const bar = (await page.locator('header.site-header').boundingBox())!;
		expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
	});
});

const trail = (page: Page) => page.getByRole('navigation', { name: 'Naršymo kelias' });
const GATVE_TRAIL = ['Pradžia', 'G', 'gatvė'];

test.describe('the breadcrumb trail', () => {
	test('of gãtvė reads Pradžia / G / gatvė, marks gatvė as the current page, and Pradžia opens the home page', async ({ page, baseURL }) => {
		await page.goto('noun/gatve.html');
		await expect(trail(page).getByRole('listitem')).toHaveText(GATVE_TRAIL);
		await expect(trail(page).locator('[aria-current="page"]')).toHaveText('gatvė');
		await expect(trail(page).getByRole('link')).toHaveCount(2);
		await trail(page).getByRole('link', { name: 'Pradžia' }).click();
		await expect(page).toHaveURL(new URL('/', baseURL).href);
	});

	test('is the same with JavaScript turned off', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		await page.goto('noun/gatve.html');
		await expect(trail(page).getByRole('listitem')).toHaveText(GATVE_TRAIL);
		await context.close();
	});
});


// A browser without module scripts loads none of the site's files of code and runs only the inline classic
// scripts: the colour scheme script and the builder's. Both must stop at once there and raise no error.
test.describe('in a browser without module scripts', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			delete (HTMLScriptElement.prototype as { noModule?: boolean }).noModule;
			localStorage.setItem('theme', 'dark');
		});
		await page.route((url) => url.pathname.endsWith('.js'), (route) => route.abort());
	});

	for (const path of ['sakiniai/vaziuoti.html', 'noun/gatve.html']) {
		test(`${path} raises no error, keeps the saved scheme unapplied and shows no builder controls and no scheme choice`, async ({ page }) => {
			const errors: string[] = [];
			page.on('pageerror', (error) => errors.push(error.message));
			await page.goto(path);
			expect(await page.evaluate(() => 'noModule' in HTMLScriptElement.prototype)).toBe(false);
			await expect(page.locator('h1')).toBeVisible();
			expect(await page.locator('html').getAttribute('data-theme')).toBeNull();
			await expect(page.locator('.menu-theme')).toBeHidden();
			expect(await page.locator('html').getAttribute('data-stress')).toBeNull();
			await expect(page.getByRole('button', { name: 'Kirčiai ir pratybos' })).toHaveCount(0);
			await expect(page.locator('.menu-theme:not([data-placeholder]) > summary')).toHaveCount(0);
			await expect(page.locator('#konstruktorius select, #konstruktorius button, #konstruktorius input')).toHaveCount(0);
			expect(errors).toEqual([]);
		});
	}

	test('the builder page still lists its five sentences', async ({ page }) => {
		await page.goto('sakiniai/vaziuoti.html');
		await expect(page.locator('ol.sentences > li')).toHaveCount(5);
	});
});
