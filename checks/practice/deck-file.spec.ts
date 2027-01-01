import { readFileSync } from 'node:fs';

import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';

import type { StoredCard } from '../../shared/decks/cards';
import { ABATIJA, ACC_PL, ALL_GATVE, DAT_SG, deck, deckAction, deckItem, GEN_PL, KEY, openDeck, openWith, overflow, start, state, stored, type Stored, type StoredDeck, VAZIUOJA, waiting, WCAG_22_AA, write } from './deck-steps';

const SAVED_AT = 'practice-decks-saved-at';
const NOON = new Date('2026-12-30T12:00:00Z');
const NOTHING_NEW = 'Faile naujų duomenų nėra.';
const NO_DECKS = 'Faile kaladžių rasti nepavyko.';
const LOADED = 'Kaladės įkeltos iš failo.';

const saveButton = (page: Page) => page.getByRole('button', { name: 'Išsaugoti į failą' });
const loadButton = (page: Page) => page.getByRole('button', { name: 'Įkelti iš failo' });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Įkelti kalades iš failo?' });
const inDialog = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true });
const lines = (page: Page) => dialog(page).getByRole('listitem');
const said = (page: Page, text: string) => expect(page.getByRole('status').filter({ hasText: text })).toHaveCount(1);
const day = (page: Page) => page.locator('.deck-files > p');

const fileOf = (decks: Stored | object, savedAt = '2026-12-30') => JSON.stringify({ savedAt, ...decks });
async function choose(page: Page, text: string | Buffer, name = 'kalades-2026-12-30.json'): Promise<void> {
	const chooser = page.waitForEvent('filechooser');
	await loadButton(page).click();
	await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
}
async function save(page: Page): Promise<{ name: string; text: string }> {
	const download = page.waitForEvent('download');
	await saveButton(page).click();
	const file = await download;
	return { name: file.suggestedFilename(), text: readFileSync((await file.path())!, 'utf8') };
}

const empty = (count: number, prefix = 'm'): StoredDeck[] => Array.from({ length: count }, (_, i) => deck(`${prefix}${i}`, `Kaladė ${prefix}${i}`, '2026-12-01', []));
const copies = (count: number, prefix: string): StoredCard[] => Array.from({ length: count }, (_, i) => ({ ...GEN_PL, key: `noun/${prefix}${i}#declension.plural.genitive` }));
const FIVE = ALL_GATVE.slice(0, 5);
const NINE = ALL_GATVE.slice(5);
const VERBS = deck('v1', 'Veiksmažodžiai', '2026-12-20', copies(80, 'v'));

test.beforeEach(({ page }) => page.clock.setFixedTime(NOON));

test.describe('saving the decks to a file', () => {
	const two = state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, waiting(ACC_PL, '2027-01-04')]), deck('v1', 'Veiksmažodžiai', '2026-12-02', [VAZIUOJA])]);

	test('one file holds every deck, and the page names the day, also after a reload', async ({ page }) => {
		const requests: string[] = [];
		await openWith(page, two);
		await expect(day(page)).toHaveText('Į failą dar nesaugota.');
		page.on('request', (request) => requests.push(request.url()));
		const { name, text } = await save(page);
		expect(name).toBe('kalades-2026-12-30.json');
		expect(JSON.parse(text)).toEqual({ ...two, savedAt: '2026-12-30' });
		expect(requests.filter((url) => !url.startsWith('blob:'))).toEqual([]);
		await expect(day(page)).toHaveText('Paskutinį kartą saugota į failą: 2026-12-30');
		await page.reload();
		await expect(day(page)).toHaveText('Paskutinį kartą saugota į failą: 2026-12-30');
		expect(await stored(page)).toEqual(two);
	});

	test('no deck: only loading is offered', async ({ page }) => {
		await openWith(page, null);
		await expect(loadButton(page)).toBeVisible();
		await expect(saveButton(page)).toHaveCount(0);
		await expect(day(page)).toHaveCount(0);
	});

	test('a deck another tab changed is saved as it is stored', async ({ page, context }) => {
		await openWith(page, two);
		await page.evaluate((key) => localStorage.setItem(key, localStorage.getItem(key)!.replace('Veiksmažodžiai', 'Kiti')), KEY);
		expect(JSON.parse((await save(page)).text).decks[1].name).toBe('Kiti');
		await context.close();
	});

	test('nothing moves after the list is drawn', async ({ page }) => {
		await page.addInitScript(() => {
			const moved: number[] = [];
			(window as unknown as { moved: number[] }).moved = moved;
			new PerformanceObserver((list) => moved.push(...list.getEntries().map((entry) => (entry as unknown as { value: number }).value))).observe({ type: 'layout-shift', buffered: true });
		});
		await openWith(page, two);
		await expect(saveButton(page)).toBeVisible();
		await page.waitForTimeout(500);
		expect(await page.evaluate(() => (window as unknown as { moved: number[] }).moved.reduce((sum, value) => sum + value, 0))).toBeLessThan(0.01);
	});
});

test.describe('what the file holds', () => {
	const other = async (browser: Browser, baseURL: string) => {
		const context = await browser.newContext({ baseURL });
		const page = await context.newPage();
		await page.clock.setFixedTime(NOON);
		await openWith(page, null);
		return page;
	};
	const UNKNOWN = { ...GEN_PL, key: 'noun/gatve#later', exercise: 'later', params: { any: [1] } } as StoredCard;

	test('an empty browser shows the same decks, cards, marks and due dates', async ({ page, browser, baseURL }) => {
		const cards = [
			{ ...waiting(GEN_PL, '2027-01-04'), results: [{ right: false, revealed: 0, self: 'again' as const, answeredAt: '2026-12-26' }, { right: true, revealed: 0, self: 'hard' as const, answeredAt: '2026-12-27' }] },
			{ ...ACC_PL, retiredAt: '2026-12-20' },
			DAT_SG,
			UNKNOWN
		];
		const decks = state('v1', [{ ...deck('g1', 'Gatvė ir kt.', '2026-12-27', cards), newLimited: true, newPerDay: 7 } as StoredDeck, deck('v1', 'Veiksmažodžiai', '2026-12-02', [VAZIUOJA])]);
		await openWith(page, decks);
		const shown = async (where: Page) => {
			await where.goto('#/decks/g1');
			await expect(where.getByRole('heading', { name: 'Gatvė ir kt.' })).toBeVisible();
			return where.locator('#decks').innerText();
		};
		const { text } = await save(page);
		const second = await other(browser, baseURL!);
		await choose(second, text);
		await inDialog(second, 'Įkelti').click();
		await said(second, LOADED);
		expect(await stored(second)).toEqual(decks);
		await expect(day(second)).toHaveText('Į failą dar nesaugota.');
		await expect(deckItem(second, 'Veiksmažodžiai').locator('.current-mark')).toBeVisible();
		const there = await shown(second);
		expect(there).toBe(await shown(page));
		expect(there).toContain('Nežinomos kortelės');
		await second.context().close();
	});

	test('the answers of an unfinished session, and not the session', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', [GEN_PL, ACC_PL])]), 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await write(page, 'gatvių');
		await page.locator('.grade.btn-primary').click();
		await expect(page.locator('p.exercise')).toBeVisible();
		await page.goto('#/decks');
		const { text } = await save(page);
		const file = JSON.parse(text);
		expect(Object.keys(file).sort()).toEqual(['current', 'decks', 'savedAt', 'version']);
		expect(file.decks[0].cards[0]).toMatchObject({ results: [{ right: true, answeredAt: '2026-12-30' }], schedule: { step: 'second' } });
		expect(file.decks[0].cards[1].results).toEqual([]);
	});

	test('a name with markup is shown as text', async ({ page }) => {
		const name = '<img src=x onerror="window.hacked=1">';
		await openWith(page, null);
		await choose(page, fileOf(state('g1', [deck('g1', name, '2026-12-01', [GEN_PL, ACC_PL])])));
		await expect(dialog(page)).toContainText(name);
		await inDialog(page, 'Įkelti').click();
		await expect(deckItem(page, name)).toBeVisible();
		await page.goto('#/decks/g1');
		await expect(page.getByRole('heading', { name })).toBeVisible();
		await start(page);
		await expect(page.locator('p.exercise')).toBeVisible();
		await page.goto('../');
		await expect(page.getByText(name)).toBeVisible();
		expect(await page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
	});
});

test.describe('asking before loading', () => {
	const mine = state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-10', NINE)]);
	const file = fileOf(state('v1', [deck('g1', 'Senas pavadinimas', '2026-12-11', [...NINE, ...FIVE]), VERBS]));

	test('the window says what each deck gets, and loading does it', async ({ page }) => {
		await openWith(page, mine);
		await choose(page, file);
		await expect(dialog(page)).toContainText('Failas išsaugotas 2026-12-30.');
		await expect(lines(page)).toHaveText(['Gatvė ir kt.: pridedama kortelių: 5', 'Veiksmažodžiai: nauja kaladė, 80 kortelių']);
		await expect(dialog(page).getByRole('checkbox')).toHaveCount(0);
		expect(await stored(page)).toEqual(mine);
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		await expect(dialog(page)).toHaveCount(0);
		await expect(loadButton(page)).toBeFocused();
		await expect(deckItem(page, 'Gatvė ir kt.')).toContainText('14 kortelių');
		await expect(deckItem(page, 'Veiksmažodžiai')).toContainText('80 kortelių');
		const after = await stored(page);
		expect(after.current).toBe('g1');
		expect(after.decks[0]).toEqual({ ...mine.decks[0], updatedAt: '2026-12-30', cards: [...NINE, ...FIVE] });
		expect(after.decks[1]).toEqual(VERBS);

		await choose(page, file);
		await said(page, NOTHING_NEW);
		await expect(dialog(page)).toHaveCount(0);
	});

	test('newer progress is counted, and a deck without changes is named', async ({ page }) => {
		const answered = { ...waiting(GEN_PL, '2027-01-04'), results: [{ right: true, revealed: 0, answeredAt: '2026-12-29' }] };
		await openWith(page, state('a', [deck('a', 'A', '2026-12-01', [GEN_PL]), deck('b', 'B', '2026-12-01', [GEN_PL]), deck('c', 'C', '2026-12-01', [ABATIJA])]));
		await choose(page, fileOf(state('a', [deck('a', 'A', '2026-12-01', [answered]), deck('b', 'B', '2026-12-01', [answered, ACC_PL]), deck('c', 'C', '2026-12-01', [ABATIJA])])));
		await expect(lines(page)).toHaveText(['A: atnaujinama kortelių: 1', 'B: pridedama kortelių: 1, atnaujinama: 1', 'C: be pakeitimų']);
	});

	for (const [name, close] of [
		['Atšaukti', (page: Page) => inDialog(page, 'Atšaukti').click()],
		['Escape', (page: Page) => page.keyboard.press('Escape')],
		['a press outside', (page: Page) => page.mouse.click(5, 5)]
	] as const)
		test(`${name} changes nothing and gives the focus back`, async ({ page }) => {
			await openWith(page, mine);
			await choose(page, file);
			await expect(dialog(page)).toBeVisible();
			await close(page);
			await expect(dialog(page)).toHaveCount(0);
			await expect(loadButton(page)).toBeFocused();
			expect(await stored(page)).toEqual(mine);
		});

	test('full storage: says so and keeps the decks', async ({ page }) => {
		await openWith(page, mine);
		await choose(page, file);
		await page.evaluate((key) => {
			const set = Storage.prototype.setItem;
			Storage.prototype.setItem = function (name: string, value: string) {
				if (name === key) throw new DOMException('full', 'QuotaExceededError');
				set.call(this, name, value);
			};
		}, KEY);
		await inDialog(page, 'Įkelti').click();
		await said(page, 'Kaladžių išsaugoti nepavyko.');
		expect(await stored(page)).toEqual(mine);
	});

	test('an older file of the same decks brings nothing', async ({ page }) => {
		await openWith(page, mine);
		const { text } = await save(page);
		await page.evaluate(
			([key, card]) => {
				const decks = JSON.parse(localStorage.getItem(key)!);
				decks.decks[0].cards.push(JSON.parse(card));
				decks.decks[0].cards[0].results = [{ right: true, revealed: 0, answeredAt: '2026-12-30' }];
				localStorage.setItem(key, JSON.stringify(decks));
			},
			[KEY, JSON.stringify(ABATIJA)] as const
		);
		await choose(page, text);
		await said(page, NOTHING_NEW);
	});

	test('a card removed here comes back', async ({ page }) => {
		await openWith(page, mine);
		const { text } = await save(page);
		await page.evaluate((key) => {
			const decks = JSON.parse(localStorage.getItem(key)!);
			decks.decks[0].cards.pop();
			localStorage.setItem(key, JSON.stringify(decks));
		}, KEY);
		await choose(page, text);
		await expect(lines(page)).toHaveText(['Gatvė ir kt.: pridedama kortelių: 1']);
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		expect((await stored(page)).decks[0].cards).toEqual(NINE);
	});

	test('a deck deleted here is a new one', async ({ page }) => {
		await openWith(page, state('g1', [...mine.decks, deck('v1', 'Veiksmažodžiai', '2026-12-02', [])]));
		const { text } = await save(page);
		await deckAction(deckItem(page, 'Veiksmažodžiai'), 'Ištrinti');
		await expect(deckItem(page, 'Veiksmažodžiai')).toHaveCount(0);
		await choose(page, text);
		await expect(lines(page)).toHaveText(['Gatvė ir kt.: be pakeitimų', 'Veiksmažodžiai: nauja kaladė, 0 kortelių']);
	});
});

test.describe('limits', () => {
	const three = [deck('n1', 'Pirma', '2026-12-01', []), deck('n2', 'Antra', '2026-12-03', []), deck('n3', 'Trečia', '2026-12-02', [])];
	const box = (page: Page, name: string) => dialog(page).getByRole('checkbox', { name: new RegExp(`^${name}`) });

	test('two places for three new decks: the learner chooses two', async ({ page }) => {
		await openWith(page, state('m0', empty(8)));
		await choose(page, fileOf(state('n1', three)));
		await expect(dialog(page)).toContainText('Telpa dar kaladžių: 2.');
		await expect(box(page, 'Pirma')).not.toBeChecked();
		await expect(box(page, 'Pirma')).toBeDisabled();
		await expect(box(page, 'Antra')).toBeChecked();
		await expect(box(page, 'Trečia')).toBeChecked();
		await box(page, 'Antra').uncheck();
		await box(page, 'Pirma').check();
		await expect(box(page, 'Antra')).toBeDisabled();
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		expect((await stored(page)).decks.slice(8).map(({ name }) => name)).toEqual(['Pirma', 'Trečia']);
	});

	test('nothing chosen: nothing to load', async ({ page }) => {
		await openWith(page, state('m0', empty(9)));
		await choose(page, fileOf(state('n1', three)));
		await box(page, 'Antra').uncheck();
		await expect(inDialog(page, 'Įkelti')).toBeDisabled();
		await box(page, 'Trečia').check();
		await expect(inDialog(page, 'Įkelti')).toBeEnabled();
	});

	test('no place left: the window only says so', async ({ page }) => {
		const ten = state('m0', empty(10));
		await openWith(page, ten);
		await choose(page, fileOf(state('n1', [three[0]])));
		await expect(dialog(page)).toContainText('Kaladžių gali būti ne daugiau kaip 10, naujos nebetelpa.');
		await expect(dialog(page).getByRole('button')).toHaveCount(1);
		await expect(dialog(page).getByRole('checkbox')).toHaveCount(0);
		await inDialog(page, 'Uždaryti').click();
		await expect(loadButton(page)).toBeFocused();
		expect(await stored(page)).toEqual(ten);
	});

	test('no place left, but newer cards for a deck both have', async ({ page }) => {
		await openWith(page, state('m0', empty(10)));
		await choose(page, fileOf(state('n1', [three[0], deck('m0', 'Kaladė m0', '2026-12-01', [GEN_PL])])));
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		const { decks } = await stored(page);
		expect(decks).toHaveLength(10);
		expect(decks[0].cards).toEqual([GEN_PL]);
	});

	test('a deck of 301 cards is left out and the others are loaded', async ({ page }) => {
		const large = deck('g1', 'Gatvė ir kt.', '2026-12-01', copies(290, 'a'));
		await openWith(page, state('g1', [large]));
		await choose(page, fileOf(state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', copies(11, 'b')), VERBS])));
		await expect(lines(page).first()).toHaveText('Gatvė ir kt.: netelpa, kaladėje gali būti ne daugiau kaip 300 kortelių');
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		expect((await stored(page)).decks).toEqual([large, VERBS]);
	});
});

test.describe('a file that cannot be loaded', () => {
	const mine = state('g1', [deck('g1', 'G', '2026-12-10', [GEN_PL])]);
	const due = (dueAt: string) => fileOf(state('n1', [deck('n1', 'N', '2026-12-01', [waiting(GEN_PL, dueAt)])]));

	for (const [name, content, message] of [
		['a photo', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), NO_DECKS],
		['a CSV export', '\ufeffŽodis;Forma;Užuomina\r\n', NO_DECKS],
		['a date that is none', due('abc'), NO_DECKS],
		['a file over 10 MB', due('2027-01-04').padEnd(10_000_001), NO_DECKS],
		['a newer version', fileOf({ version: 3, decks: [] }), 'Failas išsaugotas naujesne pratybų versija. Atnaujinkite puslapį.']
	] as const)
		test(name, async ({ page }) => {
			await openWith(page, mine);
			await choose(page, content);
			await said(page, message);
			await expect(dialog(page)).toHaveCount(0);
			expect(await stored(page)).toEqual(mine);
			await page.goto('#/decks/g1');
			await expect(page.getByRole('heading', { name: 'G', exact: true })).toBeVisible();
		});

	test('corrected under the same name, it is read anew', async ({ page }) => {
		await openWith(page, mine);
		await choose(page, due('abc'));
		await said(page, NO_DECKS);
		// A browser reports no change when the file chosen is the one the field still holds; Playwright always does.
		expect(await page.locator('.deck-files input[type="file"]').evaluate((field: HTMLInputElement) => field.files!.length)).toBe(0);
		await choose(page, due('2027-01-04'));
		await expect(dialog(page)).toBeVisible();
	});
});

test.describe('decks changed while the window is open', () => {
	test('a card another tab added stays', async ({ page, context }) => {
		await openWith(page, state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL])]));
		await choose(page, fileOf(state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL])])));
		await expect(dialog(page)).toBeVisible();
		const tab = await context.newPage();
		await tab.goto('#/decks/g1');
		await tab.evaluate(
			([key, card]) => {
				const decks = JSON.parse(localStorage.getItem(key)!);
				decks.decks[0].cards.push(JSON.parse(card));
				localStorage.setItem(key, JSON.stringify(decks));
			},
			[KEY, JSON.stringify(ABATIJA)] as const
		);
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		expect((await stored(page)).decks[0].cards).toEqual([GEN_PL, ABATIJA, ACC_PL]);
	});

	test('the first deck created in another tab leaves the window open', async ({ page, context }) => {
		await openWith(page, null);
		await choose(page, fileOf(state('v1', [VERBS])));
		await expect(dialog(page)).toBeVisible();
		const tab = await context.newPage();
		await tab.goto('#/decks');
		await tab.getByRole('button', { name: 'Nauja kaladė' }).click();
		await expect(page.locator('article.deck-item')).toHaveCount(1);
		await expect(dialog(page)).toBeFocused();
		await inDialog(page, 'Įkelti').click();
		await said(page, LOADED);
		expect((await stored(page)).decks).toHaveLength(2);
	});

	test('the last place taken: no deck is deleted, and the page says that not all fitted', async ({ page, context }) => {
		await openWith(page, state('m0', empty(9)));
		await choose(page, fileOf(state('v1', [VERBS])));
		await expect(dialog(page)).toBeVisible();
		const tab = await context.newPage();
		await tab.goto('#/decks');
		await tab.getByRole('button', { name: 'Nauja kaladė' }).click();
		await expect(tab.locator('article.deck-item')).toHaveCount(10);
		await inDialog(page, 'Įkelti').click();
		await said(page, 'Įkeltos ne visos kaladės: kai kurios netelpa.');
		const { decks } = await stored(page);
		expect(decks).toHaveLength(10);
		expect(decks.map(({ id }) => id)).not.toContain('v1');
	});
});

test.describe('the window', () => {
	const TEN = fileOf(state('n0', empty(10, 'n').map((deck, i) => ({ ...deck, name: `Labai ilgas kaladės pavadinimas ${i}` }))));

	test('keeps the page from being used, with one filled button', async ({ page }) => {
		await openWith(page, state('m0', empty(1)));
		const create = (await page.getByRole('button', { name: 'Nauja kaladė' }).boundingBox())!;
		await choose(page, fileOf(state('v1', [VERBS])));
		await expect(inDialog(page, 'Įkelti')).toHaveClass(/btn-primary/);
		await expect(dialog(page).locator('.btn-primary')).toHaveCount(1);
		await page.mouse.click(create.x + 5, create.y + 5);
		expect((await stored(page)).decks).toHaveLength(1);
	});

	test('keeps the focus, both ways, and takes it back', async ({ page }) => {
		await openWith(page, state('m0', empty(1)));
		await choose(page, fileOf(state('v1', [VERBS])));
		await expect(dialog(page)).toBeFocused();
		await page.keyboard.press('Shift+Tab');
		await expect(inDialog(page, 'Atšaukti')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(inDialog(page, 'Įkelti')).toBeFocused();
		await page.keyboard.press('Shift+Tab');
		await expect(inDialog(page, 'Atšaukti')).toBeFocused();
		await saveButton(page).evaluate((button) => button.focus());
		await expect(dialog(page)).toBeFocused();
	});

	test('on a phone the list scrolls, by the keyboard too, and the buttons stay in view', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 568 });
		await openWith(page, null);
		await choose(page, TEN);
		for (const name of ['Įkelti', 'Atšaukti']) await expect(inDialog(page, name)).toBeInViewport({ ratio: 1 });
		const content = page.locator('.dialog-content');
		expect(await content.evaluate((element) => element.scrollHeight > element.clientHeight && element.scrollWidth <= element.clientWidth)).toBe(true);
		expect(await overflow(page)).toBe(0);
		await page.keyboard.press('Tab');
		await expect(content).toBeFocused();
		await page.keyboard.press('End');
		await expect(dialog(page).getByRole('listitem').last()).toBeInViewport();
	});

	test('the page under it does not move', async ({ page }) => {
		await openWith(page, state('m0', empty(10)));
		const place = await loadButton(page).boundingBox();
		await choose(page, fileOf(state('m0', [deck('m0', 'Kaladė m0', '2026-12-01', [GEN_PL])])));
		await expect(dialog(page)).toBeVisible();
		expect(await loadButton(page).boundingBox()).toEqual(place);
		expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(200);
		await page.keyboard.press('PageDown');
		await page.mouse.move(5, 5);
		await page.mouse.wheel(0, 300);
		// A scroll by the keyboard or the wheel is drawn over some frames.
		await page.waitForTimeout(400);
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await page.keyboard.press('Escape');
		expect(await page.evaluate(() => document.documentElement.getAttribute('style') ?? '')).toBe('');
	});

	for (const scheme of ['light', 'dark'] as const)
		test(`axe finds no WCAG 2.2 AA violation in the ${scheme} scheme`, async ({ page }) => {
			const violations = async () => (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width: 320, height: 568 });
			await openWith(page, state('m0', empty(8)));
			await page.evaluate((key) => localStorage.setItem(key, '2026-12-29'), SAVED_AT);
			await page.reload();
			await expect(day(page)).toHaveText('Paskutinį kartą saugota į failą: 2026-12-29');
			expect(await violations()).toEqual([]);
			await choose(page, TEN);
			await expect(dialog(page).getByRole('checkbox')).toHaveCount(10);
			expect(await violations()).toEqual([]);
		});
});
