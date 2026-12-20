import { devices, expect, type Page, test } from '@playwright/test';

/**
 * The tests serve noun/vyras.html with its case notes replaced by one known note for the genitive, so
 * they do not depend on which descriptions the release holds. The script tag is added when the page
 * has none, as on a build where no description is accepted.
 */
const NOTE = '<template id="case-notes"><div data-case="genitive"><strong>Kilmininkas</strong> <span class="questions">ko? kokio? kokios?</span><p>Bandomasis aprašas.</p></div></template>';

async function withNote(page: Page): Promise<void> {
	await page.route('**/noun/vyras.html', async (route) => {
		const response = await route.fetch();
		let body = (await response.text()).replace(/<template id="case-notes">[\s\S]*?<\/template>\n?/, '');
		if (!body.includes('cases.js')) body = body.replace('</head>', '<script type="module" src="../cases.js"></script>\n</head>');
		await route.fulfill({ response, body: body.replace('</main>', `${NOTE}\n</main>`) });
	});
	await page.goto('noun/vyras.html');
}

const genitive = (page: Page) => page.locator('a[data-case="genitive"]').first();

test.describe('with JavaScript off', () => {
	test.use({ javaScriptEnabled: false });

	test('the short name of a case links to its row of the case page', async ({ page }) => {
		await page.goto('noun/vyras.html');
		const link = page.locator('a[data-case="genitive"]').first();
		await link.click();
		await expect(page).toHaveURL(/cases\.html#genitive$/);
		await expect(page.locator('#genitive th')).toHaveText('Kilmininkas');
		await expect(page.locator('#genitive')).toBeInViewport();
		await page.goBack();
		await expect(page.locator('a[data-case="genitive"] abbr').first()).toHaveAttribute('title', 'Kilmininkas');
	});
});

test('hovering a case link shows its note, and moving away hides it', async ({ page }) => {
	await withNote(page);
	const tip = page.locator('#case-tip');
	await genitive(page).hover();
	await expect(tip).toBeVisible();
	await expect(tip).toHaveAttribute('role', 'tooltip');
	await expect(tip).toContainText('Bandomasis aprašas.');
	await expect(genitive(page)).toHaveAttribute('aria-describedby', 'case-tip');
	await page.mouse.move(0, 0);
	await expect(tip).toBeHidden();
});

test('while the note is open, the short name has no title of its own, and gets it back when the note closes', async ({ page }) => {
	await withNote(page);
	const abbr = genitive(page).locator('abbr');
	await genitive(page).hover();
	await expect(page.locator('#case-tip')).toBeVisible();
	await expect(abbr).not.toHaveAttribute('title', /./);
	await page.keyboard.press('Escape');
	await expect(abbr).toHaveAttribute('title', 'Kilmininkas');
	await expect(abbr).not.toHaveAttribute('data-title', /./);
});

test('the note stays open while the pointer moves from the link onto it', async ({ page }) => {
	await withNote(page);
	const tip = page.locator('#case-tip');
	await genitive(page).hover();
	await expect(tip).toBeVisible();
	const box = (await tip.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
	await page.waitForTimeout(500);
	await expect(tip).toBeVisible();
});

test('focusing a case link shows its note, and Escape hides it', async ({ page }) => {
	await withNote(page);
	await genitive(page).focus();
	await expect(page.locator('#case-tip')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('#case-tip')).toBeHidden();
	await expect(genitive(page)).toBeFocused();
	await expect(genitive(page)).not.toHaveAttribute('aria-describedby', /./);
});

test('a case without a note shows no tooltip', async ({ page }) => {
	await withNote(page);
	await page.locator('a[data-case="dative"]').first().hover();
	await expect(page.locator('#case-tip')).toBeHidden();
});

test.describe('on a touch screen', () => {
	const { defaultBrowserType: _, ...pixel } = devices['Pixel 7'];
	test.use(pixel);

	test('a tap follows the link and no tooltip is made', async ({ page }) => {
		await withNote(page);
		await expect(page.locator('#case-tip')).toHaveCount(0);
		await genitive(page).tap();
		await expect(page).toHaveURL(/cases\.html#genitive$/);
	});
});

test.describe('the case page at 320 px', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	test('the page does not scroll sideways, and a cell such as -ams / -iams stays on one line', async ({ page }) => {
		await page.goto('cases.html');
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		const lines = await page.evaluate(() => {
			const cell = [...document.querySelectorAll('.nouns td')].find((td) => td.textContent === '-ams / -iams')!;
			const range = document.createRange();
			range.selectNodeContents(cell);
			return range.getClientRects().length;
		});
		expect(lines).toBe(1);
	});

	test('after a scroll to the right and back, the sticky case cell keeps its own left border', async ({ page }) => {
		await page.goto('cases.html');
		const scroll = page.locator('#nouns + .table-scroll');
		await scroll.evaluate((el) => (el.scrollLeft = 300));
		await scroll.evaluate((el) => (el.scrollLeft = 0));
		const style = await scroll.evaluate((el) => {
			const cell = getComputedStyle(el.querySelector('th.case-name')!);
			return { collapse: getComputedStyle(el.querySelector('table')!).borderCollapse, left: cell.borderLeftWidth, sticky: cell.position };
		});
		expect(style).toEqual({ collapse: 'separate', left: '1px', sticky: 'sticky' });
	});
});
