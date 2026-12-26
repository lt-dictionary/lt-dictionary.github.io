import { expect, type Page, test } from '@playwright/test';

import { act, menuButton, openMenu, showStress, stressSwitch } from './word-menu';

// The window writes what the page shows, and most checks compare it with the data, which has stress marks.
test.beforeEach(({ page }) => showStress(page));

const GATVE = 'noun/gatve.html';
const STALAS = 'noun/stalas.html';

const cell = (page: Page, key: string) => page.locator(`td[data-cell="declension.${key}"]`);
const form = (page: Page, key: string) => cell(page, key).getByRole('button');
const dialog = (page: Page) => page.getByRole('dialog');
const example = (page: Page) => dialog(page).locator('.form-example-text');

test.describe('forms of a noun', () => {
	test('each filled cell of the table holds its form as a button', async ({ page }) => {
		await page.goto(GATVE);
		await expect(page.locator('td[data-cell] button')).toHaveCount(14);
		await expect(form(page, 'plural.genitive')).toHaveText('gãtvių', { useInnerText: true });
	});

	test('the buttons change neither the size of the table nor the text of its cells', async ({ page, browser }) => {
		const measure = (on: Page) =>
			on.locator('section[data-word] table').evaluate((table) => ({ width: table.getBoundingClientRect().width, height: table.getBoundingClientRect().height, text: table.textContent }));
		await page.goto(GATVE);
		await expect(page.locator('td[data-cell] button')).toHaveCount(14);
		const context = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL });
		const plain = await context.newPage();
		await plain.goto(GATVE);
		expect(await measure(page)).toEqual(await measure(plain));
		await context.close();
	});

	test('the forms of a verb and of an adjective are plain text', async ({ page }) => {
		for (const path of ['verb/eiti.html', 'adjective/aiskus.html']) {
			await page.goto(path);
			await expect(menuButton(page)).toBeVisible();
			await expect(page.locator('td button')).toHaveCount(0);
		}
	});
});

test.describe('with JavaScript off', () => {
	test.use({ javaScriptEnabled: false });

	test('the table shows every form as plain text, with its stress marks', async ({ page }) => {
		await page.goto(STALAS);
		await expect(page.locator('td button')).toHaveCount(0);
		await expect(cell(page, 'singular.dative')).toHaveText('stãlui', { useInnerText: true });
	});
});

test.describe('a form without links', () => {
	const PHRASES: [string, string, string][] = [
		[STALAS, 'singular.nominative', 'tai stãlas'],
		[STALAS, 'singular.dative', 'skirta stãlui'],
		[STALAS, 'singular.accusative', 'apie stãlą'],
		[STALAS, 'singular.instrumental', 'su stalù'],
		[STALAS, 'singular.locative', 'kas yra stalè?'],
		[STALAS, 'singular.vocative', 'labas, stãle!'],
		// The link of stãlas asks for the genitive singular only.
		[STALAS, 'plural.genitive', 'be stalų̃'],
		['noun/draugas.html', 'plural.genitive', 'be draugų̃']
	];
	for (const [path, key, phrase] of PHRASES)
		test(`${key} of ${path} shows ${phrase} without a request`, async ({ page }) => {
			await page.goto(path);
			await expect(form(page, key)).toBeVisible();
			await page.waitForLoadState('networkidle');
			const requests: string[] = [];
			page.on('request', (request) => requests.push(request.url()));
			await form(page, key).click();
			await expect(example(page)).toHaveText(phrase);
			await expect(example(page).locator('strong')).toHaveText(await form(page, key).innerText());
			await expect(dialog(page).getByRole('combobox')).toHaveCount(0);
			expect(requests).toEqual([]);
		});
});

test.describe('a form with links', () => {
	test('gatvè names its case and number and starts with jìs in the present', async ({ page }) => {
		await page.goto(GATVE);
		await form(page, 'singular.instrumental').click();
		await expect(dialog(page)).toHaveAccessibleName('gatvè');
		await expect(dialog(page)).toContainText('Įnagininkas, Vienaskaita');
		await expect(example(page)).toHaveText('Jìs dabar̃ eĩna gatvè.');
		await expect(example(page).locator('strong')).toHaveText('gatvè');
	});

	test('the lines of the window stand at one distance from each other', async ({ page }) => {
		await page.goto(GATVE);
		await form(page, 'singular.instrumental').click();
		await expect(dialog(page).getByLabel('Laikas')).toBeVisible();
		const gaps = await dialog(page).evaluate((window) => {
			const lines = [...window.children].flatMap((child) => (child.className === 'form-example-controls' ? [...child.children] : [child])).map((line) => line.getBoundingClientRect());
			return lines.slice(1).map((line, i) => Math.round(line.top - lines[i].bottom));
		});
		expect(gaps).toHaveLength(5);
		expect(new Set(gaps).size).toBe(1);
	});

	test('the tense, the person and the verb change the sentence and keep the other choices', async ({ page }) => {
		await page.goto(GATVE);
		await form(page, 'singular.instrumental').click();
		await dialog(page).getByLabel('Laikas').selectOption('būtasis kartinis');
		await expect(example(page)).toHaveText('Jìs vãkar ė̃jo gatvè.');
		await dialog(page).getByLabel('Asmuo').selectOption('mẽs');
		await expect(example(page)).toHaveText('Mẽs vãkar ė̃jome gatvè.');
		await expect(dialog(page).getByLabel('Veiksmažodis').getByRole('option')).toHaveText(['eĩti gatvè', 'važiúoti gatvè']);
		await dialog(page).getByLabel('Veiksmažodis').selectOption('važiúoti gatvè');
		await expect(example(page)).toHaveText('Mẽs vãkar važiãvome gatvè.');
		await dialog(page).getByRole('link', { name: 'Sakinių konstruktorius' }).click();
		await expect(page).toHaveURL(/sakiniai\/vaziuoti\.html$/);
	});

	test('stãlo stands after its preposition, and its one verb is not a choice', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.genitive').click();
		await expect(example(page)).toHaveText('Jìs dabar̃ sė́di añt stãlo.');
		await expect(dialog(page).getByRole('combobox')).toHaveCount(2);
	});

	test('a noun used only in the plural, and one that fills its slot through a category', async ({ page }) => {
		await page.goto('noun/nyderlandai.html');
		await form(page, 'plural.locative').click();
		await expect(example(page)).toHaveText('Jìs dabar̃ gyvẽna Nyderlánduose.');
	});

	test('without a connection the window shows the use alone, and the next press loads the sentence', async ({ page }) => {
		await page.goto(GATVE);
		await page.route('**/sakiniai/**', (route) => route.abort());
		const failed = page.waitForEvent('requestfailed');
		await form(page, 'singular.instrumental').click();
		await failed;
		await expect(example(page)).toHaveText('eĩti gatvè');
		await expect(dialog(page).getByRole('combobox')).toHaveCount(0);
		await page.unroute('**/sakiniai/**');
		await form(page, 'singular.instrumental').click();
		await expect(example(page)).toHaveText('Jìs dabar̃ eĩna gatvè.');
	});
});

test.describe('opening and closing', () => {
	test('Enter opens the window with the focus inside, and Escape gives the focus back to the form', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.nominative').focus();
		for (let i = 0; i < 20; i++) {
			await page.keyboard.press('Tab');
			if (await form(page, 'singular.dative').evaluate((button) => button === document.activeElement)) break;
		}
		await expect(form(page, 'singular.dative')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(dialog(page)).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(dialog(page)).toHaveCount(0);
		await expect(form(page, 'singular.dative')).toBeFocused();
	});

	test('Uždaryti closes it and gives the focus back, and a press outside closes it', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.dative').click();
		await dialog(page).getByRole('button', { name: 'Uždaryti' }).click();
		await expect(dialog(page)).toHaveCount(0);
		await expect(form(page, 'singular.dative')).toBeFocused();
		await form(page, 'singular.dative').click();
		await page.locator('h1').click();
		await expect(dialog(page)).toHaveCount(0);
	});

	test('another form takes the window over', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.dative').click();
		await form(page, 'singular.nominative').click();
		await expect(dialog(page)).toHaveCount(1);
		await expect(example(page)).toHaveText('tai stãlas');
	});
});

test.describe('the cross', () => {
	const cross = (page: Page) => dialog(page).getByRole('button', { name: 'Uždaryti', exact: true });

	test('stands at the right of the title, and the phrase is the last line of the window', async ({ page }) => {
		await page.goto('noun/abadas.html');
		await form(page, 'singular.dative').click();
		await expect(cross(page)).toBeVisible();
		await expect(dialog(page)).toHaveText(/^\s*abãdui Naudininkas, Vienaskaita\s*skirta abãdui\s*$/);
		const [window, button, phrase] = await Promise.all([dialog(page), cross(page), example(page)].map(async (part) => (await part.boundingBox())!));
		// The border of the window is 1 px wide.
		expect(button.x + button.width).toBeCloseTo(window.x + window.width - 1, 0);
		expect(button.y).toBeCloseTo(window.y + 1, 0);
		const below = window.y + window.height - (phrase.y + phrase.height);
		const title = (await dialog(page).locator('strong').first().boundingBox())!;
		expect(below).toBeLessThan(title.height);
	});

	test('shows no text, and its tooltip is its name', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.dative').click();
		await expect(cross(page)).toHaveText('');
		await expect(cross(page)).toHaveAttribute('title', 'Uždaryti');
		await expect(cross(page).locator('svg')).toHaveAttribute('aria-hidden', 'true');
	});

	test('has no fill, border or outline when pointed at or pressed, and only changes its colour', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.dative').click();
		const color = await cross(page).evaluate((button) => getComputedStyle(button).color);
		const plain = async () => {
			await expect(cross(page)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
			await expect(cross(page)).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
			await expect(cross(page)).toHaveCSS('outline-style', 'none');
			await expect(cross(page)).toHaveCSS('box-shadow', 'none');
			await expect(cross(page)).not.toHaveCSS('color', color);
		};
		await cross(page).hover();
		await plain();
		await page.mouse.down();
		await plain();
	});

	test('is the first stop of Tab, shows its focus, and Enter on it gives the focus back to the form', async ({ page }) => {
		await page.goto(GATVE);
		await form(page, 'singular.instrumental').focus();
		await page.keyboard.press('Enter');
		await expect(dialog(page).getByLabel('Laikas')).toBeVisible();
		await page.keyboard.press('Tab');
		await expect(cross(page)).toBeFocused();
		await expect(cross(page)).toHaveCSS('outline-style', 'solid');
		await page.keyboard.press('Enter');
		await expect(dialog(page)).toHaveCount(0);
		await expect(form(page, 'singular.instrumental')).toBeFocused();
	});

	test('at 320 px it is in the corner, large enough to press, and over no text', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await page.goto(GATVE);
		await form(page, 'plural.instrumental').click();
		const box = (await cross(page).boundingBox())!;
		expect(box.width).toBeGreaterThanOrEqual(24);
		expect(box.height).toBeGreaterThanOrEqual(24);
		expect(box.x + box.width).toBeLessThanOrEqual(320);
		const covered = await dialog(page).evaluate((window) => {
			const cross = window.querySelector('button')!.getBoundingClientRect();
			const texts = document.createTreeWalker(window, NodeFilter.SHOW_TEXT);
			const found: string[] = [];
			while (texts.nextNode()) {
				const range = document.createRange();
				range.selectNodeContents(texts.currentNode);
				for (const line of range.getClientRects()) if (line.right > cross.left && line.left < cross.right && line.bottom > cross.top && line.top < cross.bottom) found.push(texts.currentNode.textContent!);
			}
			return found;
		});
		expect(covered).toEqual([]);
	});
});

test.describe('fading in and out', () => {
	/** The state of the window in the same moment as a press on a form or on the cross. */
	const pressed = (page: Page, selector: string) =>
		page.evaluate((target) => {
			document.querySelector<HTMLElement>(target)!.click();
			const { display, opacity, pointerEvents } = getComputedStyle(document.querySelector('.popup')!);
			return { display, opacity: Number(opacity), pointerEvents };
		}, selector);
	const DATIVE = 'td[data-cell="declension.singular.dative"] button';
	const ACCUSATIVE = 'td[data-cell="declension.singular.accusative"] button';
	const popup = (page: Page) => page.locator('.popup');

	test('the window starts clear and becomes solid, and on closing stays in sight until it is clear again', async ({ page }) => {
		await page.goto(STALAS);
		await expect(form(page, 'singular.dative')).toBeVisible();
		expect((await pressed(page, DATIVE)).opacity).toBeLessThan(0.5);
		await expect(popup(page)).toHaveCSS('opacity', '1');
		expect(await pressed(page, '.popup-close')).toMatchObject({ display: 'block', pointerEvents: 'none' });
		await expect(form(page, 'singular.dative')).toBeFocused();
		await expect(popup(page)).toBeHidden();
	});

	test('another form fades it in at the new place, and the same form leaves it solid', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.dative').click();
		await expect(popup(page)).toHaveCSS('opacity', '1');
		expect((await pressed(page, DATIVE)).opacity).toBe(1);
		expect((await pressed(page, ACCUSATIVE)).opacity).toBeLessThan(0.5);
		await expect(example(page)).toHaveText('apie stãlą');
		await expect(popup(page)).toHaveCSS('opacity', '1');
	});

	test('opened again before it has gone, it stays open', async ({ page }) => {
		await page.goto(STALAS);
		await form(page, 'singular.dative').click();
		await expect(popup(page)).toHaveCSS('opacity', '1');
		await pressed(page, '.popup-close');
		await pressed(page, DATIVE);
		await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
		await expect(popup(page)).toHaveCSS('opacity', '1');
		await expect(dialog(page)).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(popup(page)).toBeHidden();
	});

	test('with reduced motion it appears and goes at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto(STALAS);
		await expect(form(page, 'singular.dative')).toBeVisible();
		expect(await pressed(page, DATIVE)).toMatchObject({ display: 'block', opacity: 1 });
		expect(await pressed(page, '.popup-close')).toMatchObject({ display: 'none' });
	});
});

test.describe('at 320 px', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	test('the window of the last column is in view from edge to edge, and nothing on the page moves', async ({ page }) => {
		await page.goto(GATVE);
		const table = page.locator('section[data-word] table');
		const top = () => table.evaluate((node) => node.getBoundingClientRect().top + window.scrollY);
		await form(page, 'plural.instrumental').scrollIntoViewIfNeeded();
		const before = await top();
		await form(page, 'plural.instrumental').click();
		const box = (await dialog(page).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(320);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		expect(await top()).toBe(before);
	});

	test('the window with its controls fits too', async ({ page }) => {
		await page.goto(GATVE);
		await form(page, 'singular.instrumental').click();
		await expect(dialog(page).getByLabel('Laikas')).toBeVisible();
		const box = (await dialog(page).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(320);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
	});
});

test('while forms are chosen for a deck a press changes the box, and afterwards it opens the window again', async ({ page }) => {
	await page.goto(GATVE);
	await act(page, 'Pasirinkti formas');
	await cell(page, 'singular.instrumental').getByText('gatvè').click();
	await expect(cell(page, 'singular.instrumental').getByRole('checkbox')).toBeChecked();
	await expect(dialog(page)).toHaveCount(0);
	await page.locator('.deck').getByRole('button', { name: 'Atšaukti' }).first().click();
	await form(page, 'singular.instrumental').click();
	await expect(example(page)).toHaveText('Jìs dabar̃ eĩna gatvè.');
});

test.describe('with the stress marks switched off', () => {
	const hideStress = async (page: Page) => {
		await openMenu(page);
		await stressSwitch(page).uncheck();
		await page.keyboard.press('Escape');
	};

	test('the window and its choices show the words without them, with the form marked', async ({ page }) => {
		await page.goto(GATVE);
		await hideStress(page);
		await form(page, 'singular.instrumental').click();
		await expect(dialog(page)).toHaveAccessibleName('gatve');
		await expect(example(page)).toHaveText('Jis dabar eina gatve.');
		await expect(example(page).locator('strong')).toHaveText('gatve');
		await expect(dialog(page).getByLabel('Asmuo').locator('option:checked')).toHaveText('jis');
		await expect(dialog(page).getByLabel('Veiksmažodis').getByRole('option')).toHaveText(['eiti gatve', 'važiuoti gatve']);
	});

	test('a form spelled like another shows its own example', async ({ page }) => {
		await page.goto(GATVE);
		await hideStress(page);
		await form(page, 'singular.vocative').click();
		await expect(example(page)).toHaveText('labas, gatve!');
	});

	test('switching them back closes the window, and the next one has them', async ({ page }) => {
		await page.goto(GATVE);
		await hideStress(page);
		await form(page, 'singular.instrumental').click();
		await expect(dialog(page)).toBeVisible();
		await openMenu(page);
		await expect(dialog(page)).toHaveCount(0);
		await stressSwitch(page).check();
		await form(page, 'singular.instrumental').click();
		await expect(example(page)).toHaveText('Jìs dabar̃ eĩna gatvè.');
	});
});
