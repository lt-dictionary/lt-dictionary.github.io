import { expect, type Page, test } from '@playwright/test';

// The search field of the home page in Chromium, Firefox and WebKit (playwright.config.ts). Each engine
// is held to what the styles say, not to the picture of another one.

const input = (page: Page) => page.getByRole('combobox');
const cross = (page: Page) => page.locator('.search-cross');
const chosen = (page: Page) => page.locator('[role="option"][aria-selected="true"]');

const type = async (page: Page, text: string) => {
	await input(page).fill(text);
	await expect(page.getByRole('option').first()).toBeVisible();
};

/** Moves the mouse in two steps: the field takes the first move after the list opens for a mouse that lies still. */
const pointAt = async (page: Page, index: number) => {
	const box = (await page.getByRole('option').nth(index).boundingBox())!;
	await page.mouse.move(box.x + 20, box.y + box.height / 2 - 2);
	await page.mouse.move(box.x + 24, box.y + box.height / 2);
};

test.beforeEach(async ({ page }) => {
	await page.goto('');
	await expect(input(page)).toBeVisible();
});

test('the frame has the height its styles give, and the magnifier, the text and one cross stand at their distances from its edges', async ({ page }) => {
	await type(page, 'aišk');
	const at = await page.locator('.search-field').evaluate((frame) => {
		const edge = frame.getBoundingClientRect();
		const [magnifier, field, button] = [...frame.children].map((el) => el.getBoundingClientRect());
		const style = getComputedStyle(frame);
		const inner = getComputedStyle(frame.querySelector('input')!);
		return {
			root: parseFloat(getComputedStyle(document.documentElement).fontSize),
			parts: frame.children.length,
			height: edge.height,
			fieldHeight: field.height,
			magnifierLeft: magnifier.left - edge.left,
			magnifierMiddle: magnifier.top + magnifier.height / 2 - edge.top - edge.height / 2,
			textLeft: field.left - magnifier.right,
			crossLeft: button.left - field.right,
			crossRight: edge.right - button.right,
			crossTop: button.top - edge.top,
			crossSize: [button.width, button.height],
			frameBorder: style.borderTopWidth,
			own: [inner.borderTopWidth, inner.backgroundColor, inner.boxShadow, inner.outlineStyle],
			sameFont: inner.fontFamily === getComputedStyle(document.body).fontFamily && inner.fontSize === style.fontSize
		};
	});
	const line = 1.25 * 1.5 * at.root;
	const inside = line + 2 * 0.5 * at.root;
	const near = (actual: number, expected: number, what: string) => expect(Math.abs(actual - expected), `${what}: ${actual}, not ${expected}`).toBeLessThanOrEqual(1);
	expect(at.parts).toBe(3);
	near(at.height, inside + 2, 'height');
	near(at.fieldHeight, inside, 'height of the input');
	near(at.magnifierLeft, 0.75 * at.root + 1, 'magnifier from the left');
	near(at.magnifierMiddle, 0, 'magnifier from the middle');
	near(at.textLeft, 0, 'input from the magnifier');
	near(at.crossLeft, 0, 'cross from the input');
	near(at.crossRight, 1, 'cross from the right');
	near(at.crossTop, 1, 'cross from the top');
	for (const side of at.crossSize) near(side, inside, 'side of the cross');
	expect(at.frameBorder).toBe('1px');
	expect(at.own).toEqual(['0px', 'rgba(0, 0, 0, 0)', 'none', 'none']);
	expect(at.sameFont).toBe(true);
	await expect(input(page)).toHaveAttribute('type', 'text');
});

test('the placeholder has the muted colour of the site, undimmed', async ({ page }) => {
	const look = await input(page).evaluate((el) => {
		const probe = document.body.appendChild(document.createElement('span'));
		probe.style.color = 'var(--muted)';
		const { color, opacity } = getComputedStyle(el, '::placeholder');
		return { color, opacity, muted: getComputedStyle(probe).color };
	});
	expect(look).toEqual({ color: look.muted, opacity: '1', muted: look.muted });
});

test('pointed at, the cross shows the pointer cursor and another colour, and no box', async ({ page }) => {
	await type(page, 'aišk');
	const look = () =>
		cross(page).evaluate((el) => {
			const { color, cursor, backgroundColor, borderTopColor, outlineStyle } = getComputedStyle(el);
			return { color, cursor, box: [backgroundColor, borderTopColor, outlineStyle] };
		});
	const before = await look();
	await cross(page).hover();
	const after = await look();
	expect(after.cursor).toBe('pointer');
	expect(after.color).not.toBe(before.color);
	expect(after.box).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)', 'none']);
	await expect(cross(page)).toHaveAttribute('title', 'Išvalyti paiešką');
});

test('a text longer than the field ends before the cross, which stays whole', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await input(page).fill('nebeprisikiškiakopūsteliaujantiesiems');
	const [frame, field, button] = await Promise.all([page.locator('.search-field').boundingBox(), input(page).boundingBox(), cross(page).boundingBox()]);
	expect(field!.x + field!.width).toBeLessThanOrEqual(button!.x + 1);
	expect(button!.x + button!.width).toBeLessThanOrEqual(frame!.x + frame!.width);
	expect(button!.width).toBeGreaterThanOrEqual(24);
});

test('pressing the magnifier puts the focus in the field, and the outline goes around the frame', async ({ page }) => {
	await page.locator('.search-field > .icon').click();
	await expect(input(page)).toBeFocused();
	await expect(page.locator('.search-field')).toHaveCSS('outline-style', 'solid');
});

test('the suggestions lie over the letters, at least as wide as the frame, and move nothing', async ({ page }) => {
	const letters = page.locator('main .letters a');
	const places = () => letters.evaluateAll((all) => all.map((link) => link.getBoundingClientRect().top));
	const before = await places();
	expect(before.length).toBeGreaterThan(20);
	await type(page, 's');
	expect(await places()).toEqual(before);
	const [frame, list] = await Promise.all([page.locator('.search-field').boundingBox(), page.getByRole('listbox').boundingBox()]);
	expect(list!.width).toBeGreaterThanOrEqual(frame!.width - 1);
	expect(list!.y).toBeGreaterThanOrEqual(frame!.y + frame!.height);
	expect(list!.y + list!.height).toBeGreaterThan(before[0]);
	await expect(page.getByRole('status')).toHaveClass(/visually-hidden/);
});

test('a press beside the list closes it and keeps the text', async ({ page }) => {
	await type(page, 's');
	await page.mouse.click(5, 500);
	await expect(page.getByRole('listbox')).toBeHidden();
	await expect(input(page)).toHaveValue('s');
});

test('the mouse and the arrow keys move one highlight', async ({ page }) => {
	await type(page, 's');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	const options = page.getByRole('option');
	await expect(chosen(page)).toHaveCount(1);
	await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
	await pointAt(page, 4);
	await expect(chosen(page)).toHaveCount(1);
	await expect(options.nth(4)).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('ArrowDown');
	await expect(chosen(page)).toHaveCount(1);
	await expect(options.nth(5)).toHaveAttribute('aria-selected', 'true');
	await expect(input(page)).toBeFocused();
});

test('a mouse that lies still where the list opens highlights nothing, and Enter takes the first suggestion', async ({ page }) => {
	const frame = (await page.locator('.search-field').boundingBox())!;
	await page.mouse.move(frame.x + 40, frame.y + frame.height + 80);
	await type(page, 'aišk');
	const first = await page.getByRole('option').first().getAttribute('href');
	expect(await page.getByRole('option').count()).toBeGreaterThan(1);
	await expect(chosen(page)).toHaveCount(0);
	await page.keyboard.press('Enter');
	await page.waitForURL(`**/${first}`);
});

test('at 320 CSS pixels the page with open suggestions does not scroll sideways', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await type(page, 's');
	expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('on a page that keeps the field, a choice puts its word there and closes the list, and nothing opens it until the text changes', async ({ page }) => {
	await page.goto('zodynas/diminutives.html');
	await type(page, 'katin');
	await page.getByRole('option').first().click();
	await expect(input(page)).toHaveValue('kãtinas');
	await expect(input(page)).toBeFocused();
	await expect(input(page)).toHaveAttribute('aria-expanded', 'false');
	await expect(page.locator('.search-status')).toHaveText('');
	await page.keyboard.press('ArrowDown');
	await expect(page.getByRole('listbox')).toBeHidden();
	await page.keyboard.press('Backspace');
	await expect(page.getByRole('listbox')).toBeVisible();
	await expect(cross(page)).toBeVisible();
});

test('the two fields on the page of a deck look as the one of the home page, and each empty one shows its whole placeholder', async ({ page }) => {
	const look = (name: string) =>
		page.getByRole('combobox', { name }).evaluate((field: HTMLInputElement) => {
			const frame = field.closest('.search-field')!;
			const { borderTopColor, borderTopWidth, borderRadius, backgroundColor } = getComputedStyle(frame);
			const edge = frame.getBoundingClientRect();
			const [magnifier, input, button] = [...frame.children].map((part) => part.getBoundingClientRect());
			const style = getComputedStyle(field);
			const text = document.body.appendChild(document.createElement('span'));
			Object.assign(text.style, { position: 'absolute', whiteSpace: 'nowrap', fontFamily: style.fontFamily, fontSize: style.fontSize });
			text.textContent = field.placeholder;
			const room = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - text.getBoundingClientRect().width;
			text.remove();
			return { frame: { borderTopColor, borderTopWidth, borderRadius, backgroundColor }, order: magnifier.right <= input.left + 1 && input.right <= button.left + 1 && button.right <= edge.right, room: room >= 0 };
		});
	await type(page, 'na');
	const home = await look('Ieškoti žodyne');
	const card = { key: 'noun/gatve#declension.plural.genitive', exercise: 'word-form', input: 'enter-answer', params: { entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'], gender: 'feminine' }, addedAt: '2026-12-01', results: [] };
	await page.evaluate((value) => localStorage.setItem('practice-decks', value), JSON.stringify({ version: 2, current: 'g1', decks: [{ id: 'g1', name: 'Gatvė', updatedAt: '2026-12-01', cards: [card] }] }));
	await page.goto('practice/#/decks/g1');
	for (const [opener, name] of [['Pridėti kortelių', 'Ieškoti žodžio'], ['Būdvardis ar dalyvis', 'Būdvardis ar dalyvis']]) {
		await page.getByRole('button', { name: opener }).click();
		const field = page.getByRole('combobox', { name });
		await expect(field).toBeFocused();
		expect((await look(name)).room).toBe(true);
		await field.fill('na');
		await expect(page.locator('.suggestions').getByRole('option').first()).toBeVisible();
		expect(await look(name)).toEqual(home);
	}
});
