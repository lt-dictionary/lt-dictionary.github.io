import { expect, type Page, test } from '@playwright/test';

import { act, menuButton, openMenu, panel, stressSwitch } from './word-menu';

const GATVE = 'noun/gatve.html';
const cell = (page: Page, key: string) => page.locator(`td[data-cell="${key}"]`);
const heading = (page: Page) => page.locator('h1');
const uses = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: 'Vartojama su' }) }).getByRole('listitem').first();
const shows = (text: string) => [text, { useInnerText: true }] as const;

test.describe('the switch of the stress marks', () => {
	test('is off at first, and shows and hides them in the heading, the table and the uses at once', async ({ page }) => {
		await page.goto(GATVE);
		await expect(heading(page)).toHaveText(...shows('gatvė'));
		await expect(cell(page, 'declension.plural.accusative')).toHaveText(...shows('gatves'));
		await expect(uses(page)).toHaveText(...shows('eiti gatve'));
		await openMenu(page);
		await expect(stressSwitch(page)).not.toBeChecked();
		await stressSwitch(page).check();
		await expect(panel(page)).toBeVisible();
		await expect(heading(page)).toHaveText(...shows('gãtvė'));
		await expect(cell(page, 'declension.plural.accusative')).toHaveText(...shows('gatvès'));
		await expect(uses(page)).toHaveText(...shows('eĩti gatvè'));
		await stressSwitch(page).uncheck();
		await expect(heading(page)).toHaveText(...shows('gatvė'));
		await expect(cell(page, 'declension.plural.accusative')).toHaveText(...shows('gatves'));
		await expect(uses(page)).toHaveText(...shows('eiti gatve'));
	});

	test('leaves the trail and the title alone', async ({ page }) => {
		await page.goto(GATVE);
		await openMenu(page);
		await stressSwitch(page).check();
		await expect(page.locator('[aria-current="page"]')).toHaveText(...shows('gatvė'));
		await expect(page).toHaveTitle('gatvė (daiktavardis) – lietuvių kalbos žodynas');
	});

	test('covers the word of a comparative’s title and the verb a participle comes from', async ({ page }) => {
		await page.goto('adjective/aiskus.html');
		await openMenu(page);
		await stressSwitch(page).check();
		await expect(page.locator('h3').nth(2)).toHaveText(...shows('Aukštesnysis laipsnis: aiškèsnis'));
		await page.goto('participle/uzdarytas.html');
		await expect(page.locator('.facts a')).toHaveText(...shows('uždarýti'));
	});

	test('shows two stresses of one spelling as one word when off, and leaves no space before a comma', async ({ page }) => {
		await page.goto('noun/abatija.html');
		await expect(heading(page)).toHaveText(...shows('abatija'));
		await expect(cell(page, 'declension.singular.nominative')).toHaveText(...shows('abatija'));
		await openMenu(page);
		await stressSwitch(page).check();
		await expect(heading(page)).toHaveText(...shows('abatijà, abãtija'));
		await page.goto('verb/eiti.html');
		const text = () => page.locator('main').evaluate((main) => (main as HTMLElement).innerText);
		expect(await text()).not.toMatch(/ ,| {2}/);
		await openMenu(page);
		await stressSwitch(page).uncheck();
		expect(await text()).not.toMatch(/ ,| {2}/);
	});

	test('holds for the next word and for a page reached with the back button', async ({ page }) => {
		await page.goto(GATVE);
		await page.getByRole('link', { name: 'eiti', exact: true }).click();
		await expect(heading(page)).toHaveText(...shows('eiti'));
		await openMenu(page);
		await stressSwitch(page).check();
		await page.goBack();
		await expect(heading(page)).toHaveText(...shows('gãtvė'));
		await openMenu(page);
		await expect(stressSwitch(page)).toBeChecked();
	});

	test('is applied to a page the browser kept whole', async ({ page }) => {
		await page.goto(GATVE);
		await page.evaluate(() => {
			localStorage.setItem('stress-marks', 'on');
			window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
		});
		await expect(heading(page)).toHaveText(...shows('gãtvė'));
		await openMenu(page);
		await expect(stressSwitch(page)).toBeChecked();
	});

	test('is applied before the page’s scripts have run', async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem('stress-marks', 'on'));
		await page.route('**/*.js*', (route) => route.abort());
		await page.goto(GATVE);
		await expect(heading(page)).toHaveText(...shows('gãtvė'));
	});

	test('works for the open page only where the browser refuses its storage', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.addInitScript(() =>
			Object.defineProperty(window, 'localStorage', {
				get() {
					throw new DOMException('blocked', 'SecurityError');
				}
			})
		);
		await page.goto(GATVE);
		await expect(heading(page)).toHaveText(...shows('gatvė'));
		await openMenu(page);
		await stressSwitch(page).check();
		await expect(heading(page)).toHaveText(...shows('gãtvė'));
		await page.goto('verb/eiti.html');
		await expect(heading(page)).toHaveText(...shows('eiti'));
		expect(errors).toEqual([]);
	});

	test('gives a screen reader the shown spelling alone', async ({ page }) => {
		await page.goto('verb/eiti.html');
		await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('eiti');
		await expect(cell(page, 'conjugation.present.firstSingular')).toHaveAccessibleName('einu');
	});
});

test.describe('the menu', () => {
	test('opens from three dots at the edge of the column, which a screen reader and a tooltip name', async ({ page }) => {
		await page.goto(GATVE);
		const button = menuButton(page);
		await expect(button).toHaveText('');
		await expect(button).toHaveAccessibleName('Kirčiai ir pratybos');
		await expect(button).toHaveAttribute('title', 'Kirčiai ir pratybos');
		await expect(button).toHaveAttribute('aria-expanded', 'false');
		await expect(button.locator('svg')).toHaveCount(1);
		await expect(button.locator('svg')).toHaveAttribute('aria-hidden', 'true');
		await expect(button).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		await expect(button).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
		const right = (selector: string) => page.locator(selector).evaluate((element) => element.getBoundingClientRect().right);
		expect(Math.abs((await right('.word-menu-button')) - (await right('.word-head')))).toBeLessThanOrEqual(1);
	});

	test('of a noun holds the switch, the ways of answering and the actions, and moves nothing when it opens', async ({ page }) => {
		await page.goto(GATVE);
		const top = () => page.locator('.table-scroll').evaluate((block) => block.getBoundingClientRect().top + window.scrollY);
		const before = await top();
		for (const name of ['Pridėti į pratybas', 'Pasirinkti formas', 'Pridėti junginį']) await expect(page.getByRole('button', { name })).toHaveCount(0);
		await openMenu(page);
		await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true');
		await expect(panel(page).getByRole('checkbox')).toHaveCount(1);
		await expect(panel(page).getByRole('radio')).toHaveCount(4);
		await expect(panel(page).getByRole('button')).toHaveText(['Pridėti į pratybas', 'Pasirinkti formas', 'Pridėti junginį']);
		expect(await top()).toBe(before);
	});

	test('starts the texts of its choices and of its actions on one line', async ({ page }) => {
		await page.goto(GATVE);
		await openMenu(page);
		const starts = await panel(page).locator('.choice, .action').evaluateAll((lines) =>
			lines.map((line) => {
				const range = document.createRange();
				range.selectNodeContents(line.lastChild!);
				return range.getBoundingClientRect().left;
			})
		);
		expect(starts).toHaveLength(8);
		expect(Math.max(...starts) - Math.min(...starts)).toBeLessThanOrEqual(1);
	});

	test('of an entry without tables holds the switch alone', async ({ page }) => {
		await page.route('**/noun/gatve.html', async (route) => {
			const response = await route.fetch();
			const body = (await response.text()).replace(/<div id="deck"[^>]*><\/div>\n/, '').replace(/<section data-word[\s\S]*?<\/section>\n/, '');
			await route.fulfill({ response, body });
		});
		await page.goto(GATVE);
		await openMenu(page);
		await expect(panel(page).locator('input, button')).toHaveCount(1);
		await expect(stressSwitch(page)).toBeVisible();
	});

	test('works by the keyboard, and Escape gives the focus back to its button', async ({ page }) => {
		await page.goto(GATVE);
		await heading(page).focus();
		await page.keyboard.press('Tab');
		await expect(menuButton(page)).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('Tab');
		await expect(stressSwitch(page)).toBeFocused();
		await page.keyboard.press('Space');
		await page.keyboard.press('Escape');
		await expect(panel(page)).toBeHidden();
		await expect(menuButton(page)).toBeFocused();
		await expect(heading(page)).toHaveText(...shows('gãtvė'));
	});

	test('closes at a press outside and when the focus leaves it', async ({ page }) => {
		await page.goto(GATVE);
		await openMenu(page);
		await heading(page).click();
		await expect(panel(page)).toBeHidden();
		await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false');
		await openMenu(page);
		await panel(page).getByRole('button', { name: 'Pridėti junginį' }).focus();
		await page.keyboard.press('Tab');
		await expect(panel(page)).toBeHidden();
	});

	test('closes for the selection of forms, and offers its actions again when that ends', async ({ page }) => {
		await page.goto(GATVE);
		await act(page, 'Pasirinkti formas');
		await expect(panel(page)).toBeHidden();
		await expect(cell(page, 'declension.singular.nominative').getByRole('checkbox')).toBeFocused();
		await openMenu(page);
		await expect(panel(page).getByRole('radio')).toHaveCount(4);
		await expect(panel(page).getByRole('button')).toHaveCount(0);
		await page.keyboard.press('Escape');
		await page.getByRole('button', { name: 'Atšaukti' }).click();
		await expect(menuButton(page)).toBeFocused();
		await expect(page.getByRole('button', { name: 'Pridėti pasirinktas' })).toBeHidden();
		await openMenu(page);
		await expect(panel(page).getByRole('button')).toHaveCount(3);
	});

	test('switches the spelling of a box’s label and leaves the box checked', async ({ page }) => {
		await page.goto(GATVE);
		await act(page, 'Pasirinkti formas');
		await page.getByRole('checkbox', { name: 'gatvių (Linksniavimas: Kilmininkas, Daugiskaita)', exact: true }).check();
		await openMenu(page);
		await stressSwitch(page).check();
		await expect(page.getByRole('checkbox', { name: 'gãtvių (Linksniavimas: Kilmininkas, Daugiskaita)', exact: true })).toBeChecked();
	});

	test('switches the words of the open phrase form', async ({ page }) => {
		await page.goto(GATVE);
		await act(page, 'Pridėti junginį');
		await expect(page.getByRole('radio', { name: 'Be įvardžio' })).toBeFocused();
		await expect(page.getByRole('radio', { name: 'šis', exact: true })).toBeVisible();
		await expect(page.locator('#deck-phrase-words option[value="naujas"]')).toHaveCount(1);
		await openMenu(page);
		await stressSwitch(page).check();
		await expect(page.getByRole('radio', { name: 'šìs', exact: true })).toBeVisible();
		await expect(page.locator('#deck-phrase-words option[value="naũjas"]')).toHaveCount(1);
		await expect(page.locator('#deck-phrase-words option[value="naujas"]')).toHaveCount(0);
	});
});

test.describe('the menu at 320 px', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	// The longest headings of the dictionary, one with several words and one that is a single word.
	for (const path of [GATVE, 'verb/sutikti-naujuosius-metus.html', 'noun/liepsnosvaidininkas.html'])
		test(`of ${path} is in view from edge to edge, with the heading whole beside or above its button`, async ({ page }) => {
			await page.goto(path);
			const word = await heading(page).evaluate((h1) => ({ scroll: h1.scrollWidth, client: h1.clientWidth, right: h1.getBoundingClientRect().right }));
			expect(word.scroll).toBeLessThanOrEqual(word.client);
			expect(word.right).toBeLessThanOrEqual(320);
			await openMenu(page);
			for (const part of [menuButton(page), panel(page)]) {
				const box = (await part.boundingBox())!;
				expect(box.x).toBeGreaterThanOrEqual(0);
				expect(box.x + box.width).toBeLessThanOrEqual(320);
			}
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
		});

	test('has its button on the line of the heading', async ({ page }) => {
		await page.goto(GATVE);
		const word = (await heading(page).boundingBox())!;
		const button = (await menuButton(page).boundingBox())!;
		const middle = button.y + button.height / 2;
		expect(middle).toBeGreaterThan(word.y);
		expect(middle).toBeLessThan(word.y + word.height);
	});

	test('takes its room before the script runs, so the table does not move', async ({ page }) => {
		const top = () => page.locator('.table-scroll').evaluate((block) => block.getBoundingClientRect().top);
		await page.goto(GATVE);
		const ready = await top();
		await page.route('**/decks.js*', (route) => route.abort());
		await page.reload();
		expect(await top()).toBe(ready);
	});
});
