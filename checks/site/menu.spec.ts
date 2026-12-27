import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/** One page of each kind: the home page, an entry, the case page, the practice app and a wrong address. */
const PAGES = ['', 'zodynas/noun/gatve.html', 'zodynas/cases.html', 'practice/', 'nera/'];

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Svetainės meniu' });
const header = (page: Page) => page.locator('header.site-header');
const summary = (page: Page, name: string) => menu(page).locator('summary', { hasText: new RegExp(`^${name}$`) });
const list = (page: Page, name: string) => menu(page).locator('details', { has: page.locator(`> summary:text-is("${name}")`) });

/**
 * Waits for the lists' motion to end, so axe reads their colours at full opacity. Two frames first: right
 * after a click the browser may not have started the transition yet.
 */
const settled = async (page: Page) => {
	await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
	await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
};

const violationsOf = async (page: Page, covered: string[] = []) =>
	(await settled(page), await covered.reduce((axe, part) => axe.exclude(part), new AxeBuilder({ page })).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);

for (const path of PAGES) {
	test.describe(`the menu on /${path}`, () => {
		test('its links lead to the pages site/navigation names, each of which the site serves', async ({ page, request }) => {
			await page.goto(path);
			const links = await menu(page)
				.locator('a')
				.evaluateAll((anchors) => anchors.map((a) => ({ text: a.textContent!.trim(), url: (a as HTMLAnchorElement).href })));
			const byText = new Map(links.map((link) => [link.text, new URL(link.url).pathname + new URL(link.url).hash]));
			expect(byText.get('Pradžia')).toBe('/');
			expect(byText.get('Spalvos')).toBe('/zodynas/categories/topic/colors.html');
			expect(byText.get('Linksniai')).toBe('/zodynas/cases.html');
			expect(byText.get('Asmenavimas')).toBe('/zodynas/conjugation.html');
			expect(byText.get('Mažybiniai žodžiai')).toBe('/zodynas/diminutives.html');
			expect(byText.get('Sakinių pratybos')).toBe('/practice/');
			expect(byText.get('Kaladės')).toBe('/practice/#/decks');
			expect(links.length).toBe(6 + 20);
			for (const link of links) expect((await request.get(link.url)).status(), link.url).toBe(200);
		});

		test('hover opens no list; a click opens one and closes the other; Escape closes and returns focus; a click outside closes', async ({ page }) => {
			await page.goto(path);
			await summary(page, 'Žodynas').hover();
			await expect(list(page, 'Žodynas')).not.toHaveAttribute('open');
			await summary(page, 'Žodynas').click();
			await expect(list(page, 'Žodynas')).toHaveAttribute('open');
			await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeVisible();
			await summary(page, 'Pratybos').click();
			await expect(list(page, 'Pratybos')).toHaveAttribute('open');
			await expect(list(page, 'Žodynas')).not.toHaveAttribute('open');
			await menu(page).getByRole('link', { name: 'Kaladės' }).focus();
			await page.keyboard.press('Escape');
			await expect(list(page, 'Pratybos')).not.toHaveAttribute('open');
			await expect(summary(page, 'Pratybos')).toBeFocused();
			await summary(page, 'Gramatika').click();
			// The heading's start: with a wider font the open list covers its middle.
			await page.locator('h1').click({ position: { x: 4, y: 4 } });
			await expect(list(page, 'Gramatika')).not.toHaveAttribute('open');
		});

		test('the header spans the window, and the menu in it lines up with the page’s column', async ({ page }) => {
			for (const width of [360, 768, 1280]) {
				await page.setViewportSize({ width, height: 640 });
				await page.goto(path);
				const bar = (await header(page).boundingBox())!;
				const nav = (await menu(page).boundingBox())!;
				const column = (await page.locator('main').boundingBox())!;
				expect([bar.x, bar.width], `${width}`).toEqual([0, width]);
				expect([nav.x, nav.width], `${width}`).toEqual([column.x, column.width]);
			}
		});

		test('the bar is under 50 px high at the default font size', async ({ page }) => {
			await page.goto(path);
			expect((await header(page).boundingBox())!.height).toBeLessThan(50);
		});

		test('at 320 px the page does not scroll sideways', async ({ page }) => {
			await page.setViewportSize({ width: 320, height: 640 });
			await page.goto(path);
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		});

		test('axe finds no violation in either scheme, with a list open and with the narrow panel open', async ({ page }) => {
			for (const scheme of ['light', 'dark'] as const) {
				await page.setViewportSize({ width: 1280, height: 720 });
				await page.emulateMedia({ colorScheme: scheme });
				await page.goto(path);
				await summary(page, 'Žodynas').click();
				expect(await violationsOf(page), `${scheme}, Žodynas open`).toEqual([]);
				await menu(page).locator('.menu-theme > summary').click();
				expect(await violationsOf(page), `${scheme}, scheme choice open`).toEqual([]);
				await page.setViewportSize({ width: 360, height: 640 });
				await page.goto(path);
				await summary(page, 'Meniu').click();
				await summary(page, 'Pratybos').click();
				// The panel lies over the page: a link half under it would count as a target too small.
				expect(await violationsOf(page, ['main']), `${scheme}, narrow panel open`).toEqual([]);
			}
		});
	});
}

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('Gramatika opens, Linksniai leads to the case page, and no scheme choice is shown', async ({ page }) => {
		await page.goto('zodynas/noun/gatve.html');
		await expect(menu(page).locator('.menu-theme')).toBeHidden();
		await expect(menu(page).locator('.menu-theme:not([data-placeholder]) > summary')).toHaveCount(0);
		await summary(page, 'Gramatika').click();
		await menu(page).getByRole('link', { name: 'Linksniai' }).click();
		await expect(page).toHaveURL(/\/zodynas\/cases\.html$/);
	});

	test('at 360 px Meniu opens the panel', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await page.goto('');
		await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeHidden();
		await summary(page, 'Meniu').click();
		await summary(page, 'Žodynas').click();
		await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeVisible();
	});
});

test('at 360 px Meniu opens a panel where Žodynas shows the topics, the panel scrolling within the screen', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await page.goto('zodynas/noun/gatve.html');
	await expect(summary(page, 'Žodynas')).toBeHidden();
	await summary(page, 'Meniu').click();
	await summary(page, 'Žodynas').click();
	await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeVisible();
	await settled(page);
	const panel = menu(page).locator('.menu-links');
	const box = (await panel.boundingBox())!;
	expect(box.y + box.height).toBeLessThanOrEqual(640);
	// The items' text starts on the page's column, as the logo does.
	const textStart = await summary(page, 'Žodynas').evaluate((el) => el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft));
	expect(textStart).toBe((await page.locator('main').boundingBox())!.x);
	expect(await panel.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
	const last = menu(page).getByRole('link', { name: 'Kaladės' });
	await summary(page, 'Pratybos').click();
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport();
	await expect(summary(page, 'Meniu')).toBeInViewport();
});

test.describe('the sticky bar on the page of rỹškinti', () => {
	const PAGE = 'zodynas/verb/ryskinti.html';
	const barBottom = async (page: Page) => {
		const box = (await header(page).boundingBox())!;
		return box.y + box.height;
	};

	test('stays at the top of the window after scrolling', async ({ page }) => {
		await page.goto(PAGE);
		await page.mouse.wheel(0, 1500);
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(await header(page).evaluate((bar) => bar.getBoundingClientRect().height));
		expect((await header(page).boundingBox())!.y).toBe(0);
	});

	test('the skip link puts the heading below the bar', async ({ page }) => {
		await page.goto(PAGE);
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		await page.locator('a.skip').focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('h1')).toBeFocused();
		expect((await page.locator('h1').boundingBox())!.y).toBeGreaterThanOrEqual(await barBottom(page));
	});

	test('Shift+Tab back to a table above, which the bar covers, puts it below the bar', async ({ page }) => {
		await page.goto(PAGE);
		const tables = page.locator('main [tabindex="0"]');
		expect(await tables.count()).toBeGreaterThan(1);
		// The second table is focused without scrolling, with the first one's top just under the bar.
		await tables.nth(0).evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 10));
		await tables.nth(1).evaluate((el) => (el as HTMLElement).focus({ preventScroll: true }));
		expect((await tables.nth(0).boundingBox())!.y).toBeLessThan(await barBottom(page));
		await page.keyboard.press('Shift+Tab');
		await expect(tables.nth(0)).toBeFocused();
		expect((await tables.nth(0).boundingBox())!.y).toBeGreaterThanOrEqual(await barBottom(page));
	});
});

// The bar's background lets 20% of the page show through. The worst case mixes it with the colour of the
// page that differs most from it, any text or background colour of main; the bar's text must keep 4.5:1.
for (const scheme of ['light', 'dark'] as const) {
	test(`in the ${scheme} scheme the bar's text keeps 4.5:1 over any colour of the page beneath it`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await page.goto('zodynas/verb/ryskinti.html');
		const worst = await page.evaluate(() => {
			const rgba = (value: string) => value.match(/[\d.]+/g)!.map(Number);
			const luminance = ([r, g, b]: number[]) => {
				const channel = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
				return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
			};
			const contrast = (a: number[], b: number[]) => {
				const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
				return (hi + 0.05) / (lo + 0.05);
			};
			const bar = document.querySelector('.site-header')!;
			const [br, bg, bb, alpha = 1] = rgba(getComputedStyle(bar).backgroundColor);
			const beneath = new Set<string>();
			for (const el of document.querySelectorAll('main *')) {
				const style = getComputedStyle(el);
				beneath.add(style.color);
				if (rgba(style.backgroundColor)[3] !== 0) beneath.add(style.backgroundColor);
			}
			const texts = [...document.querySelectorAll('.menu a, .menu summary')].map((el) => rgba(getComputedStyle(el).color));
			let lowest = Infinity;
			for (const colour of beneath) {
				const [r, g, b] = rgba(colour);
				const mixed = [br * alpha + r * (1 - alpha), bg * alpha + g * (1 - alpha), bb * alpha + b * (1 - alpha)];
				for (const text of texts) lowest = Math.min(lowest, contrast(text, mixed));
			}
			return { lowest, alpha };
		});
		expect(worst.alpha).toBeLessThan(1);
		expect(worst.lowest).toBeGreaterThanOrEqual(4.5);
	});
}

for (const path of ['', 'zodynas/noun/gatve.html', 'practice/']) {
	test(`on /${path} at 360 px the menu script puts the scheme choice in its place without shifting the bar`, async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await page.addInitScript(() => {
			const shifted: string[] = ((window as unknown as { menuShifts: string[] }).menuShifts = []);
			new PerformanceObserver((list) => {
				for (const entry of list.getEntries() as unknown as { sources: { node?: Node }[] }[])
					for (const source of entry.sources) if (source.node instanceof Element && source.node.closest('.menu')) shifted.push(source.node.outerHTML.slice(0, 60));
			}).observe({ type: 'layout-shift', buffered: true });
		});
		await page.goto(path);
		await expect(menu(page).locator('.menu-theme:not([data-placeholder]) > summary')).toBeVisible();
		await page.waitForTimeout(300);
		expect(await page.evaluate(() => (window as unknown as { menuShifts: string[] }).menuShifts)).toEqual([]);
	});
}

test.describe('the lists’ motion', () => {
	const opacity = (page: Page, selector: string) => page.locator(selector).evaluate((el) => Number(getComputedStyle(el).opacity));
	const ZODYNAS = '.menu-links > li:first-child > details';

	test('a list fades in on opening and, in Chromium, fades out on closing before it is hidden', async ({ page }) => {
		await page.goto('zodynas/noun/gatve.html');
		await summary(page, 'Žodynas').click();
		expect(await opacity(page, `${ZODYNAS} > ul`)).toBeLessThan(1);
		await settled(page);
		expect(await opacity(page, `${ZODYNAS} > ul`)).toBe(1);
		await summary(page, 'Žodynas').click();
		await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeVisible();
		await settled(page);
		await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeHidden();
	});

	test('the narrow panel fades in and out the same way', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await page.goto('');
		await summary(page, 'Meniu').click();
		expect(await opacity(page, '.menu-links')).toBeLessThan(1);
		await settled(page);
		await summary(page, 'Meniu').click();
		await expect(menu(page).locator('.menu-links')).toBeVisible();
		await settled(page);
		await expect(menu(page).locator('.menu-links')).toBeHidden();
	});

	test('in the narrow panel a list grows over several frames each way rather than at once', async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 640 });
		await page.goto('zodynas/noun/gatve.html');
		await summary(page, 'Meniu').click();
		await settled(page);
		const topics = page.locator(`${ZODYNAS} > ul`);
		const height = async () => (await topics.boundingBox())?.height ?? 0;
		await summary(page, 'Žodynas').click();
		await page.waitForTimeout(40);
		const midway = await height();
		await settled(page);
		const full = await height();
		expect(midway).toBeGreaterThan(0);
		expect(midway).toBeLessThan(full);
		await summary(page, 'Žodynas').click();
		await page.waitForTimeout(60);
		const closing = await height();
		expect(closing).toBeGreaterThan(0);
		expect(closing).toBeLessThan(full);
	});

	test('with reduced motion a list opens and closes at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('zodynas/noun/gatve.html');
		await summary(page, 'Žodynas').click();
		expect(await opacity(page, `${ZODYNAS} > ul`)).toBe(1);
		expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
		await summary(page, 'Žodynas').click();
		await expect(menu(page).getByRole('link', { name: 'Spalvos' })).toBeHidden({ timeout: 50 });
	});
});

test('an open list lies above the page with rounded corners and a shadow, and marks the item pointed at', async ({ page }) => {
	await page.goto('zodynas/noun/gatve.html');
	await summary(page, 'Žodynas').click();
	const link = menu(page).getByRole('link', { name: 'Spalvos' });
	const style = (el: Element) => {
		const { boxShadow, borderTopLeftRadius, backgroundColor, textDecorationLine } = getComputedStyle(el);
		return { shadow: boxShadow !== 'none', rounded: parseFloat(borderTopLeftRadius) > 0, backgroundColor, textDecorationLine };
	};
	expect(await list(page, 'Žodynas').locator('> ul').evaluate(style)).toMatchObject({ shadow: true, rounded: true });
	const before = await link.evaluate(style);
	await link.hover();
	const after = await link.evaluate(style);
	expect(after.backgroundColor).not.toBe(before.backgroundColor);
	expect(after.textDecorationLine).toBe('none');
});

test('every icon of the bar and of the scheme list is 20 px wide and high, its line 2 units thick', async ({ page }) => {
	await page.goto('');
	await menu(page).locator('.menu-theme:not([data-placeholder]) > summary').click();
	await settled(page);
	const icons = await menu(page)
		.locator('.menu-theme svg')
		.evaluateAll((all) => all.map((icon) => ({ width: icon.getBoundingClientRect().width, height: icon.getBoundingClientRect().height, line: getComputedStyle(icon).strokeWidth, fill: getComputedStyle(icon).fill })));
	expect(icons).toHaveLength(7);
	for (const icon of icons) expect(icon).toEqual({ width: 20, height: 20, line: '2px', fill: 'none' });
});

test('the bar casts a shadow on the page', async ({ page }) => {
	await page.goto('');
	await expect(header(page)).not.toHaveCSS('box-shadow', 'none');
});

test('in the narrow panel a list opens in place without a shadow', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await page.goto('');
	await summary(page, 'Meniu').click();
	await summary(page, 'Žodynas').click();
	const opened = list(page, 'Žodynas').locator('> ul');
	await expect(opened).toBeVisible();
	expect(await opened.evaluate((el) => ({ shadow: getComputedStyle(el).boxShadow, position: getComputedStyle(el).position }))).toEqual({ shadow: 'none', position: 'static' });
});

test('an item pointed at touches neither the edges of the bar nor those of its list', async ({ page }) => {
	await page.goto('zodynas/letters/g.html');
	const item = summary(page, 'Žodynas');
	await item.hover();
	const bar = (await header(page).boundingBox())!;
	const box = (await item.boundingBox())!;
	expect(box.y - bar.y).toBeGreaterThanOrEqual(5);
	expect(bar.y + bar.height - box.y - box.height).toBeGreaterThanOrEqual(5);
	expect(await item.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(0);

	await item.click();
	const opened = page.locator('.menu-links > li > .menu-list[open] > ul');
	// The list drops into place.
	await expect.poll(async () => (await opened.boundingBox())!.y).toBeGreaterThan(bar.y + bar.height);
	const list = (await opened.boundingBox())!;
	const link = (await menu(page).getByRole('link', { name: 'Spalvos' }).boundingBox())!;
	expect(link.x - list.x).toBeGreaterThanOrEqual(4);
	expect(list.x + list.width - link.x - link.width).toBeGreaterThanOrEqual(4);
});

test('the items of a list keep the same distance to each of its sides', async ({ page }) => {
	await page.goto('zodynas/letters/g.html');
	/** From the outer sides of the first and the last item to the inner sides of the list. */
	const gaps = (name: string) =>
		list(page, name)
			.locator('> ul')
			.evaluate((ul) => {
				const items = Array.from(ul.children, (item) => item.getBoundingClientRect());
				const box = ul.getBoundingClientRect();
				const { borderTopWidth } = getComputedStyle(ul);
				const [first, last] = [items[0], items[items.length - 1]];
				return [first.top - box.top, first.left - box.left, box.right - first.right, box.bottom - last.bottom].map((gap) => Math.round(gap - parseFloat(borderTopWidth)));
			});
	await summary(page, 'Pratybos').click();
	await expect.poll(() => gaps('Pratybos')).toEqual([4, 4, 4, 4]);
});
