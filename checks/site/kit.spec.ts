import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { contrastsWithPage } from '../contrast';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const KEY = 'practice-decks';

/** `npm run check:static` writes the kit page; it is not part of the site. */
const kit = (scheme: string) => pathToFileURL(resolve('.tmp/kit', `${scheme}.html`)).href;

const FIELDS = '.form-control, .form-select, .form-check-input';

for (const scheme of ['light', 'dark'] as const) {
	test.describe(`the kit page in the ${scheme} scheme`, () => {
		// The page's popup fades in on load, and axe would measure its text while it is still pale.
		test.use({ reducedMotion: 'reduce' });

		test.beforeEach(({ page }) => page.goto(kit(scheme)));

		test('has no WCAG 2.2 AA violations axe can find', async ({ page }) => {
			const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
			expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
		});

		test('draws the borders of fields and checks at 3:1 or more', async ({ page }) => {
			const contrasts = await contrastsWithPage(page, `:is(${FIELDS}):not(.show-focus)`, 'borderTopColor');
			expect(contrasts.length).toBeGreaterThan(10);
			expect(Math.min(...contrasts)).toBeGreaterThanOrEqual(3);
		});

		test('keeps the parts of every search field in one line, and shows no box around a cross pointed at', async ({ page }) => {
			const heights = await page.locator('.search-field').evaluateAll((frames) => frames.map((frame) => Math.round(frame.getBoundingClientRect().height)));
			expect(heights.length).toBeGreaterThan(4);
			expect(new Set(heights).size).toBe(1);
			await expect(page.locator('.search-cross.show-hover')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
		});

		test('outlines every control that has the keyboard focus', async ({ page }) => {
			const controls = page.locator('button:enabled, a[href], input:enabled, select:enabled, summary').filter({ visible: true });
			const count = await controls.count();
			expect(count).toBeGreaterThan(40);
			const without: string[] = [];
			for (let i = 0; i < count; i++) {
				await page.keyboard.press('Tab');
				const missing = await page.evaluate(() => {
					// The input of a search field has no look: its frame is outlined.
					const control = document.activeElement!;
					const { outlineStyle, outlineWidth } = getComputedStyle(control.matches('input') ? (control.closest('.search-field') ?? control) : control);
					return outlineStyle === 'solid' && parseFloat(outlineWidth) >= 2 ? null : document.activeElement!.outerHTML.slice(0, 120);
				});
				if (missing) without.push(missing);
			}
			expect(without).toEqual([]);
		});
	});

	test(`the search field's border keeps 3:1 in the ${scheme} scheme`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		await page.goto('');
		const [contrast] = await contrastsWithPage(page, '.search-field', 'borderTopColor');
		expect(contrast).toBeGreaterThanOrEqual(3);
	});
}

/** Looks a control may have besides the kit's: the items of the menu bar and of a menu of actions, a form in a table cell, the parts of an exercise and the input inside the frame of a search field. */
const OWN_LOOK = '.menu *, .action, .form-button, .hint-word, .number-mark, .option, .letter-field input, .add-pronoun, .search-field input';

/** The visible controls of the page without a look of the kit. */
const bareControls = async (page: Page) => {
	const bare = await page
		.locator('button, input, select, textarea')
		.filter({ visible: true })
		.evaluateAll((controls, own) => controls.filter((control) => !control.matches(`.btn, .form-control, .form-select, .form-check-input, ${own}`)).map((control) => control.outerHTML.slice(0, 120)), OWN_LOOK);
	return bare.map((control) => `${new URL(page.url()).pathname.slice(1)}${new URL(page.url()).hash}: ${control}`);
};

/** The enabled filled buttons in sight, without those of a confirmation, a form opened on the page, or the bar. */
const mainActions = (page: Page) =>
	page
		.locator('.btn-primary:not(:disabled)')
		.filter({ visible: true })
		.evaluateAll((buttons) => buttons.filter((button) => !button.closest('.confirm, .dialog, .join, .rename, .add-cards, .deck-bar')).map((button) => button.textContent!.trim()));

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });

/** Chooses an action from the menu beside the only deck of the list. */
const deckAction = async (page: Page, action: string) => {
	await page.getByRole('button', { name: /veiksmai$/ }).click();
	await page.locator('.action', { hasText: action }).click();
};

/** Opens the menu of a word page and presses one of its actions. */
const wordAction = async (page: Page, name: string) => {
	await button(page, 'Kirčiai ir pratybos').click();
	await button(page, name).click();
};

/** Opens the page of `gatvė` and puts its forms into a deck. */
const makeDeck = async (page: Page) => {
	await page.goto('zodynas/noun/gatve.html');
	await wordAction(page, 'Pridėti į pratybas');
	const id = await page.evaluate((key) => (JSON.parse(localStorage.getItem(key)!) as { current: string }).current, KEY);
	return `practice/#/decks/${id}`;
};

/** Opens a page of the site. The practice app keeps the view before on screen until the next one is ready, so its own is waited for. */
const open = async (page: Page, path: string) => {
	await page.goto(path);
	if (!path.startsWith('practice/')) return;
	const own = path === 'practice/' ? '#nustatymai' : path === 'practice/#/decks' ? '.deck-item' : '.cards';
	await expect(page.locator(own).first()).toBeVisible();
};

test('no page of the site shows a control outside the kit', async ({ page }) => {
	const bare: string[] = [];
	const look = async () => void bare.push(...(await bareControls(page)));

	const deck = await makeDeck(page);
	await expect(page.locator('.deck-bar')).toBeVisible();
	await look();
	await button(page, 'Uždaryti').click();
	await button(page, 'Kirčiai ir pratybos').click();
	await look();
	await page.keyboard.press('Escape');
	await wordAction(page, 'Pasirinkti formas');
	await look();
	await button(page, 'Atšaukti').click();
	await wordAction(page, 'Pridėti junginį');
	await button(page, 'Pridėti žodį').click();
	await look();
	await button(page, 'Atšaukti').click();
	await page.locator('td[data-cell="declension.singular.instrumental"] button').click();
	await expect(page.getByRole('dialog').getByLabel('Laikas')).toBeVisible();
	await look();

	for (const path of ['', 'zodynas/cases.html', 'zodynas/verb/ryskinti.html', 'nera/']) {
		await page.goto(path);
		await look();
	}
	await page.goto('zodynas/sakiniai/vaziuoti.html');
	await button(page, 'Įrašykite veiksmažodį').click();
	await look();

	await page.goto('practice/');
	await expect(button(page, 'Pradėti')).toBeVisible();
	await look();
	await button(page, 'Pradėti').click();
	await expect(button(page, 'Tikrinti')).toBeVisible();
	await look();

	await page.goto('practice/#/decks');
	await page.getByRole('button', { name: /veiksmai$/ }).click();
	await look();
	await button(page, 'Pervadinti').click();
	await look();
	await deckAction(page, 'Ištrinti');
	await look();
	await page.goto(deck);
	await button(page, 'Pridėti kortelių').click();
	await page.getByRole('combobox', { name: 'Ieškoti žodžio' }).fill('vaziuo');
	await page.getByRole('option').first().click();
	await expect(button(page, 'Pridėti pasirinktas')).toBeVisible();
	await look();
	await button(page, 'Uždaryti').click();
	await button(page, 'Būdvardis ar dalyvis').click();
	await look();
	await page.keyboard.press('Escape');
	await button(page, 'Pradėti').click();
	await look();
	await button(page, 'Tikrinti').click();
	await look();

	expect(bare).toEqual([]);
});

test('a page shows at most one main action', async ({ page }) => {
	const deck = await makeDeck(page);
	expect(await mainActions(page)).toEqual([]);
	await wordAction(page, 'Pasirinkti formas');
	expect(await mainActions(page)).toEqual(['Pridėti pasirinktas']);

	await page.goto('practice/#/decks');
	await expect(button(page, 'Nauja kaladė')).toBeVisible();
	expect(await mainActions(page)).toEqual(['Nauja kaladė']);
	await deckAction(page, 'Ištrinti');
	const confirmation = page.locator('.confirm');
	await expect(confirmation.getByRole('button', { name: 'Ištrinti' })).toHaveClass(/btn-danger/);
	await expect(confirmation.getByRole('button', { name: 'Atšaukti' })).toHaveClass(/btn-outline-primary/);

	await page.goto(deck);
	await expect(button(page, 'Pradėti')).toBeVisible();
	expect(await mainActions(page)).toEqual(['Pradėti']);
	await button(page, 'Pridėti kortelių').click();
	await page.getByRole('combobox', { name: 'Ieškoti žodžio' }).fill('vaziuo');
	await page.getByRole('option').first().click();
	await expect(page.locator('.add-cards .btn-primary')).toHaveText(['Pridėti pasirinktas']);
	expect(await mainActions(page)).toEqual(['Pradėti']);
	await button(page, 'Uždaryti').click();

	await button(page, 'Pradėti').click();
	await expect(button(page, 'Tikrinti')).toBeVisible();
	expect(await mainActions(page)).toEqual(['Tikrinti']);
	await button(page, 'Tikrinti').click();
	await expect(button(page, 'Tikrinti')).toBeDisabled();
	expect(await mainActions(page)).toEqual([expect.stringMatching(/^Dar kartą/)]);
	await expect(page.locator('.grades .btn-outline-primary')).toHaveCount(3);

	await page.goto('practice/#/decks');
	await page.goto(deck);
	await expect(button(page, 'Tęsti')).toHaveClass(/btn-outline-primary/);
	await expect(button(page, 'Pradėti iš naujo')).toHaveClass(/btn-outline-primary/);
	await expect(button(page, 'Visa kaladė')).toHaveClass(/btn-outline-primary/);
	expect(await mainActions(page)).toEqual([]);

	await button(page, 'Visa kaladė').click();
	while (await page.locator('p.exercise').count()) {
		await button(page, 'Tikrinti').click();
		await button(page, /^Lengva/).click();
	}
	await page.goto('practice/#/decks');
	await page.goto(deck);
	await expect(page.getByText('Šiandien viskas pakartota.')).toBeVisible();
	expect(await mainActions(page)).toEqual([]);
});

test('buttons and fields of the parts of the site have one height, radius and font', async ({ page }) => {
	const look = (name: string) =>
		button(page, name).evaluate((el) => {
			const { borderRadius, backgroundColor, fontSize, fontFamily } = getComputedStyle(el);
			return { height: Math.round(el.getBoundingClientRect().height), borderRadius, backgroundColor, fontSize, fontFamily };
		});
	const field = (selector: string) =>
		page.locator(selector).evaluate((el) => {
			const { borderRadius, borderTopColor, fontFamily } = getComputedStyle(el);
			return { borderRadius, borderTopColor, fontFamily };
		});
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('');
	const search = await field('.search-field');
	await makeDeck(page);
	await wordAction(page, 'Pasirinkti formas');
	await page.mouse.move(0, 0);
	const add = await look('Pridėti pasirinktas');
	await page.goto('practice/#/decks');
	expect(await look('Nauja kaladė')).toEqual(add);
	await deckAction(page, 'Pervadinti');
	await button(page, 'Atšaukti').focus();
	expect(await field('.rename input')).toEqual(search);
});

/** The links in sight that are underlined, and those less than 3:1 lighter or darker than the words beside them. */
const unclearLinks = (page: Page) =>
	page
		.locator(':is(main, footer, .crumbs) a:not(.btn)')
		.filter({ visible: true })
		.evaluateAll((links) => {
			const luminance = (color: string) => {
				const [r, g, b] = color.match(/[\d.]+/g)!.map((c) => (Number(c) / 255 <= 0.03928 ? Number(c) / 255 / 12.92 : ((Number(c) / 255 + 0.055) / 1.055) ** 2.4));
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const problems: string[] = [];
			for (const link of links) {
				const lines = [link, ...link.querySelectorAll('*')].map((el) => getComputedStyle(el).textDecorationLine);
				if (lines.some((line) => line !== 'none')) problems.push(`underlined: ${link.outerHTML.slice(0, 100)}`);
				const beside = [...link.parentElement!.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && /\p{L}/u.test(node.textContent!));
				if (!beside) continue;
				const [high, low] = [luminance(getComputedStyle(link).color), luminance(getComputedStyle(link.parentElement!).color)].sort((a, b) => b - a);
				if ((high + 0.05) / (low + 0.05) < 3) problems.push(`like its text: ${link.outerHTML.slice(0, 100)}`);
			}
			return problems.map((problem) => `${location.pathname}${location.hash} ${problem}`);
		});

for (const scheme of ['light', 'dark'] as const)
	test(`in the ${scheme} scheme links have no underline and differ from the text beside them by lightness`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: scheme });
		const deck = await makeDeck(page);
		await page.mouse.move(0, 0);
		const problems = await unclearLinks(page);
		for (const path of ['', 'zodynas/cases.html', 'zodynas/letters/g.html', 'zodynas/verb/ryskinti.html', 'zodynas/participle/uzdarytas.html', 'zodynas/categories/topic/colors.html', 'zodynas/sakiniai/vaziuoti.html', 'nera/', 'practice/', 'practice/#/decks', deck]) {
			await open(page, path);
			problems.push(...(await unclearLinks(page)));
		}
		expect(problems).toEqual([]);
	});

test('a link is underlined when pointed at or focused', async ({ page }) => {
	await page.goto('zodynas/noun/gatve.html');
	const lines = () => page.locator('.crumbs a, .crumbs [aria-current]').evaluateAll((items) => items.map((item) => `${item.textContent}: ${getComputedStyle(item).textDecorationLine}`));
	expect(await lines()).toEqual(['Pradžia: none', 'G: none', 'gatvė: none']);
	await page.locator('.crumbs a', { hasText: /^G$/ }).hover();
	expect(await lines()).toEqual(['Pradžia: none', 'G: underline', 'gatvė: none']);
	const link = page.locator('footer a').first();
	await link.focus();
	await expect(link).toHaveCSS('text-decoration-line', 'underline');
});

test('a line without text takes no room', async ({ page }) => {
	const deck = await makeDeck(page);
	const problems: string[] = [];
	const look = async () =>
		void problems.push(
			...(await page
				.locator('main p:empty')
				.evaluateAll((lines) =>
					lines
						.filter((line) => line.getBoundingClientRect().height > 0 || parseFloat(getComputedStyle(line).marginTop) + parseFloat(getComputedStyle(line).marginBottom) > 0)
						.filter((line) => getComputedStyle(line).position !== 'absolute')
						.map((line) => `${location.pathname}${location.hash} ${line.outerHTML}`)
				))
		);
	for (const path of ['', 'practice/', 'practice/#/decks', deck]) {
		await open(page, path);
		await look();
	}
	await button(page, 'Pradėti').click();
	await expect(button(page, 'Tikrinti')).toBeVisible();
	await look();
	expect(problems).toEqual([]);
});

test('a letter of the home page fills its whole box when pointed at, as a button does', async ({ page }) => {
	await page.goto('');
	const letter = page.locator('.letters a').first();
	await letter.hover({ position: { x: 3, y: 3 } });
	const { background, border, line } = await letter.evaluate((el) => {
		const style = getComputedStyle(el);
		return { background: style.backgroundColor, border: style.borderTopColor, line: style.textDecorationLine };
	});
	expect(background).toBe(border);
	expect(line).toBe('none');
});

test('the deck page: play icons, two plus icons of one size, and a hand over the choices', async ({ page }) => {
	const deck = await makeDeck(page);
	await page.goto(deck);
	const icon = (name: string) => button(page, name).locator('svg.icon path');
	await expect(icon('Pradėti')).toHaveCount(1);
	const triangle = await icon('Pradėti').getAttribute('d');
	const sizes = await page.locator('.pronoun-select svg, .add-word svg').evaluateAll((icons) => icons.map((el) => ({ width: el.getBoundingClientRect().width, top: el.getBoundingClientRect().top })));
	expect(sizes).toHaveLength(2);
	expect(sizes[0].width).toBe(sizes[1].width);
	expect(Math.abs(sizes[0].top - sizes[1].top)).toBeLessThan(1);
	for (const part of ['.choice', '.choice input']) await expect(page.locator(part).first()).toHaveCSS('cursor', 'pointer');

	await button(page, 'Pradėti').click();
	await expect(button(page, 'Tikrinti')).toBeVisible();
	await page.goto('practice/#/decks');
	await page.goto(deck);
	for (const name of ['Tęsti', 'Pradėti iš naujo']) await expect(icon(name)).toHaveAttribute('d', triangle!);
});

test('the first step of the trail has a house before its name', async ({ page }) => {
	for (const path of ['zodynas/letters/g.html', 'practice/#/decks']) {
		await page.goto(path);
		const home = page.locator('.crumbs a').first();
		await expect(home).toHaveText('Pradžia');
		await expect(home.locator('svg[aria-hidden="true"]')).toBeVisible();
		await expect(page.locator('.crumbs svg')).toHaveCount(1);
	}
});

test('every rounded corner of the site has the one radius, a radio button apart', async ({ page }) => {
	const other = new Set<string>();
	const look = async () => {
		const found = await page.evaluate(() => {
			const probe = document.body.appendChild(document.createElement('div'));
			probe.style.borderRadius = 'var(--radius)';
			const radius = getComputedStyle(probe).borderTopLeftRadius;
			probe.remove();
			return Array.from(document.body.querySelectorAll('*'))
				.filter((el) => !el.matches('[type="radio"]'))
				.map((el) => ({ name: `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`, value: getComputedStyle(el).borderTopLeftRadius }))
				.filter(({ value }) => value !== '0px' && value !== radius)
				.map(({ name, value }) => `${location.pathname}${location.hash} ${name}: ${value}`);
		});
		for (const problem of found) other.add(problem);
	};
	const deck = await makeDeck(page);
	await look();
	await page.goto('');
	await page.locator('#search-input').fill('gat');
	const suggestion = page.getByRole('option').first();
	await expect(suggestion).toBeVisible();
	await expect(suggestion).not.toHaveCSS('border-top-left-radius', '0px');
	await look();
	for (const path of ['zodynas/letters/g.html', 'zodynas/cases.html', 'zodynas/sakiniai/vaziuoti.html', 'practice/']) {
		await page.goto(path);
		await look();
	}
	await page.goto('practice/#/decks');
	await page.getByRole('button', { name: /veiksmai$/ }).click();
	await look();
	await page.goto(deck);
	await button(page, 'Būdvardis ar dalyvis').click();
	await look();
	await button(page, 'Pradėti').click();
	await expect(button(page, 'Tikrinti')).toBeVisible();
	await look();
	expect([...other]).toEqual([]);
});
