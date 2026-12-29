import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import type { StoredCard } from '../../shared/decks/cards';
import { ACC_PL, automatic, CHOSEN_GEN_PL, chooseWord, DAT_SG, deck, gatve, GEN_PL, grade, grades, KEY, lineOf, oneCard, openDeck, openLetters, openWith, option, overflow, pass, prompt, start, state, stored, STRESS_GEN_PL, syllable, typed, waiting, waits, write } from './deck-steps';

test.use({ timezoneId: 'Europe/Vilnius' });

const TODAY = '2026-12-29';
/** Sets the browser's clock and leaves its timers running. */
const at = (page: Page, time: string, day = TODAY) => page.clock.setFixedTime(new Date(`${day}T${time}+02:00`));
test.beforeEach(({ page }) => at(page, '12:00:00'));

const word = (i: number): StoredCard => typed({ entry: `noun/zodis-${i}`, cell: 'declension.singular.genitive', baseForm: `žodis-${i}`, label: 'Linksniavimas: Kilmininkas, Vienaskaita', forms: [`žodžio-${i}`] });
const words = (count: number, from = 0) => Array.from({ length: count }, (_, i) => word(from + i));
const due = (cards: StoredCard[], day = TODAY) => cards.map((card) => waiting(card, day));
const startedToday = (card: StoredCard): StoredCard => ({ ...waiting(card, '2026-12-30', 1), results: [{ right: true, revealed: 0, self: 'good', answeredAt: TODAY }] });

const today = (page: Page) => page.locator('.today');
const left = (page: Page) => page.locator('.decks h2').first();
const startButton = (page: Page) => page.getByRole('button', { name: /^Pradėti/ });
const wholeDeck = (page: Page) => page.getByRole('button', { name: 'Visa kaladė' });
const allNew = (page: Page) => page.getByRole('checkbox', { name: 'Neriboti naujų kortelių' });
const perDay = (page: Page) => page.getByRole('spinbutton', { name: 'Naujų kortelių per dieną' });
const mainAction = (page: Page) => page.locator('.btn-primary:visible:enabled');
/** Waits for a card: the page draws it a moment after a grade is pressed. */
const shows = (page: Page, card: ReturnType<typeof typed>) => expect.poll(() => prompt(page)).toBe(lineOf(card.params));
const scheduleOf = async (page: Page, { key }: StoredCard) => (await stored(page)).decks[0].cards.find((card) => card.key === key)!.schedule;
const begin = async (page: Page, ...cards: StoredCard[]) => {
	await openDeck(page, oneCard(...cards), 'g1');
	await start(page, { order: 'Kaip kaladėje' });
};

test.describe('the cards for today', () => {
	test('are the due and the new ones, over which Pradėti starts a session', async ({ page }) => {
		await openDeck(page, oneCard(...due(words(6)), ...due(words(14, 6), '2027-01-05'), ...words(10, 20)), 'g1');
		await expect(today(page)).toHaveText('Šiandien: kartoti 6, naujos 10');
		await startButton(page).click();
		await expect(left(page)).toHaveText('Liko atsakyti: 16 iš 16');
	});

	test('follow the number of new cards, which is kept with its deck and changes no date', async ({ page }) => {
		await openDeck(page, state('g1', [deck('g1', 'G', '2026-12-01', words(42)), deck('h1', 'H', '2026-12-01', words(42))]), 'g1');
		await expect(allNew(page)).toBeChecked();
		await expect(perDay(page)).toBeDisabled();
		await expect(perDay(page)).toHaveValue('20');
		await expect(today(page)).toHaveText('Šiandien: kartoti 0, naujos 42');
		await allNew(page).uncheck();
		await expect(today(page)).toHaveText('Šiandien: kartoti 0, naujos 20');
		await perDay(page).fill('30');
		await perDay(page).blur();
		await expect(today(page)).toHaveText('Šiandien: kartoti 0, naujos 30');
		for (const refused of ['', '500', '-1', '2.5']) {
			await perDay(page).fill(refused);
			await perDay(page).blur();
			await expect(perDay(page)).toHaveValue('30');
		}
		await page.reload();
		await expect(allNew(page)).not.toBeChecked();
		await expect(perDay(page)).toHaveValue('30');
		expect((await stored(page)).decks[0].updatedAt).toBe('2026-12-01');
		await page.goto('#/decks/h1');
		await expect(allNew(page)).toBeChecked();
	});

	test('leave out the new cards started today, and a greater number gives more', async ({ page }) => {
		const limited = { ...deck('g1', 'G', '2026-12-01', [...words(20).map(startedToday), ...words(22, 20)]), newLimited: true as const };
		await openDeck(page, state('g1', [limited]), 'g1');
		await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
		await expect(page.getByText('Kita kortelė: rytoj (40 kortelių)')).toBeVisible();
		await perDay(page).fill('30');
		await perDay(page).blur();
		await expect(today(page)).toHaveText('Šiandien: kartoti 0, naujos 10');
	});

	test('change overnight in a tab left open', async ({ page }) => {
		await openDeck(page, oneCard(waiting(GEN_PL, '2026-12-30')), 'g1');
		await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
		const show = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
		await at(page, '03:59:00', '2026-12-30');
		await show();
		await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
		await at(page, '04:00:00', '2026-12-30');
		await show();
		await expect(today(page)).toHaveText('Šiandien: kartoti 1, naujos 0');
	});
});

test.describe('nothing left for today', () => {
	for (const [name, days, text] of [
		['tomorrow', ['2026-12-30', '2026-12-30', '2026-12-30', '2026-12-30', '2027-01-06'], 'Kita kortelė: rytoj (4 kortelės)'],
		['later', ['2027-01-06', '2027-01-06', '2027-02-01'], 'Kita kortelė: sausio 6 d. (2 kortelės)'],
		['in more than a year', ['2028-01-06'], 'Kita kortelė: 2028 m. sausio 6 d. (1 kortelė)']
	] as const)
		test(`names the next day: ${name}`, async ({ page }) => {
			await openDeck(page, oneCard(...days.map((day, i) => waiting(word(i), day))), 'g1');
			await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
			await expect(page.getByText(text)).toBeVisible();
			await expect(startButton(page)).toHaveCount(0);
			await expect(wholeDeck(page)).toBeVisible();
		});

	test('is said on the summary too, with each card’s day and one offer of the whole deck', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await write(page, 'gatvių');
		await pass(page);
		await write(page, 'x');
		await automatic(page).click();
		for (let i = 0; i < 2; i++) {
			await write(page, 'gatves');
			await automatic(page).click();
		}
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 1 iš 2');
		await expect(page.locator('.summary li .due')).toHaveText(['po 4 d.', 'rytoj']);
		await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
		await expect(page.getByText('Kita kortelė: rytoj (1 kortelė)')).toBeVisible();
		await expect(startButton(page)).toHaveCount(0);
		await wholeDeck(page).click();
		await expect(left(page)).toHaveText('Liko atsakyti: 2 iš 2');
		await shows(page, GEN_PL);
	});
});

test.describe('the time on the grades', () => {
	for (const [name, card, times] of [
		['a new card', GEN_PL, ['1 min.', '6 min.', '10 min.', '4 d.']],
		['a card due after 3 days', waiting(GEN_PL, TODAY, 3), ['10 min.', '4 d.', '8 d.', '10 d.']]
	] as const)
		for (const mode of ['Pratimai', 'Kortelės'])
			test(`${name}, in ${mode}`, async ({ page }) => {
				await openDeck(page, oneCard(card), 'g1');
				await start(page, { mode });
				if (mode === 'Pratimai') await write(page, 'gatvių');
				else await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
				expect(await waits(page)).toEqual(times);
				await expect(page.getByRole('button', { name: `Dar kartą, ${times[0]}`, exact: true })).toBeVisible();
				await expect(automatic(page)).toHaveText(/^Gerai/);
				const [time, whole] = await Promise.all([automatic(page).locator('.wait').boundingBox(), automatic(page).boundingBox()]);
				expect(time!.y + time!.height / 2).toBeLessThan(whole!.y + whole!.height / 2);
			});

	test('a card not due yet keeps its day when right, and comes back in 10 minutes when wrong', async ({ page }) => {
		const early = [waiting(GEN_PL, '2027-01-12', 20), waiting(ACC_PL, '2027-01-12', 20)];
		await openDeck(page, oneCard(...early), 'g1');
		await page.getByRole('radio', { name: 'Kaip kaladėje' }).check();
		await wholeDeck(page).click();
		await write(page, 'gatvių');
		expect(await waits(page)).toEqual(['10 min.', '14 d.', '14 d.', '14 d.']);
		await grade(page, 'Gerai').click();
		expect(await scheduleOf(page, GEN_PL)).toEqual(early[0].schedule);
		await write(page, 'x');
		await automatic(page).click();
		await write(page, 'gatves');
		expect(await waits(page)).toEqual(['10 min.', '15 min.', '1 d.', '2 d.']);
		await grade(page, 'Gerai').click();
		expect(await scheduleOf(page, ACC_PL)).toMatchObject({ interval: 1, dueAt: '2026-12-30' });
	});
});

test.describe('the automatic grade', () => {
	test('is Gerai, Sunku with some letters opened and Dar kartą after a wrong answer, and the only filled button', async ({ page }) => {
		await begin(page, GEN_PL);
		await expect(mainAction(page)).toHaveText('Tikrinti');
		await openLetters(page, 2);
		await page.keyboard.type('tvių');
		await page.keyboard.press('Enter');
		await expect(mainAction(page)).toHaveText(/^Sunku/);
		await expect(grade(page, 'Sunku')).toBeFocused();
		await begin(page, CHOSEN_GEN_PL);
		await option(page, 'gãtvėms').click();
		await expect(mainAction(page)).toHaveText(/^Dar kartą/);
		await begin(page, STRESS_GEN_PL);
		await syllable(page, 'ga').click();
		await expect(mainAction(page)).toHaveText(/^Gerai/);
	});

	test('is given by Enter after the focus is lost', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await write(page, 'x');
		await page.evaluate(() => (document.activeElement as HTMLElement).blur());
		await page.keyboard.press('Enter');
		await shows(page, ACC_PL);
		await expect(grades(page)).toHaveCount(0);
		expect((await stored(page)).decks[0].cards[0].results).toMatchObject([{ self: 'again' }]);
	});

	test('is not given by an Enter held down since the check', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await page.getByRole('textbox').fill('gatvių');
		for (let i = 0; i < 3; i++) await page.keyboard.down('Enter');
		await expect(grades(page)).toBeVisible();
		await page.keyboard.up('Enter');
		await expect(grades(page)).toBeVisible();
		expect(await prompt(page)).toBe(lineOf(GEN_PL.params));
		expect((await stored(page)).decks[0].cards[0].results).toEqual([]);
		await page.keyboard.press('Enter');
		await shows(page, ACC_PL);
	});

	test('is not given by Enter on a hint word or on the menu', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await write(page, 'gatvių');
		await page.getByRole('button', { name: 'be', exact: true }).focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('group', { name: 'Pasirinkite žodį' })).toBeVisible();
		await page.keyboard.press('Escape');
		await page.getByRole('button', { name: 'Kortelės veiksmai ir nustatymai' }).focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('.action-list')).toBeVisible();
		await expect(grades(page)).toBeVisible();
		expect((await stored(page)).decks[0].cards[0].results).toEqual([]);
	});
});

test.describe('a session by the clock', () => {
	test('brings a card back as the next one once its minute has passed, and not before', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL, DAT_SG, gatve('singular', 0));
		await write(page, 'x');
		await automatic(page).click();
		await at(page, '12:00:20');
		await write(page, 'gatves');
		await pass(page);
		await shows(page, DAT_SG);
		await at(page, '12:01:10');
		await write(page, 'gatvei');
		await pass(page);
		await shows(page, GEN_PL);
	});

	test('left halfway has already given its cards their days', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL, DAT_SG);
		await write(page, 'gatvių');
		await pass(page);
		await write(page, 'gatves');
		await automatic(page).click();
		await page.reload();
		await expect(page.locator('.cards tbody td:nth-child(3)')).toHaveText(['po 4 d.', 'šiandien', '']);
		expect((await stored(page)).decks[0].updatedAt).toBe(TODAY);
	});

	test('counts a card the same in both modes', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await write(page, 'gatvių');
		await automatic(page).click();
		await at(page, '12:10:00');
		await page.reload();
		await start(page, { mode: 'Kortelės', order: 'Kaip kaladėje' });
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await grade(page, 'Gerai').click();
		expect(await scheduleOf(page, GEN_PL)).toMatchObject({ interval: 1, dueAt: '2026-12-30' });
	});

	test('kept from before the schedule records its first answers once it is resumed', async ({ page }) => {
		await openDeck(page, oneCard(GEN_PL, ACC_PL, DAT_SG), 'g1');
		const keys = [GEN_PL, ACC_PL, DAT_SG].map(({ key }) => key);
		const first = { [keys[0]]: { right: true, revealed: 0, answeredAt: '2026-12-28' } };
		await page.evaluate((session) => localStorage.setItem('practice-decks-session:g1', session), JSON.stringify({ deck: 'g1', mode: 'own', order: 'deck', cards: keys, queue: keys.slice(1), attempts: { [keys[0]]: 1, [keys[1]]: 0, [keys[2]]: 0 }, first, deckCards: keys }));
		await page.reload();
		expect((await stored(page)).decks[0].cards[0].results).toEqual([]);
		await page.getByRole('button', { name: 'Tęsti' }).click();
		await shows(page, ACC_PL);
		expect((await stored(page)).decks[0].cards[0].results).toEqual([first[keys[0]]]);
	});

	test('goes on where an answer cannot be stored, and says so', async ({ page }) => {
		await begin(page, GEN_PL, ACC_PL);
		await page.evaluate((key) => {
			const set = Storage.prototype.setItem;
			Storage.prototype.setItem = function (name, value) {
				if (name === key) throw new DOMException('full', 'QuotaExceededError');
				set.call(this, name, value);
			};
		}, KEY);
		await write(page, 'gatvių');
		await pass(page);
		await expect(page.locator('#message')).toHaveText('Kaladžių išsaugoti nepavyko.');
		await shows(page, ACC_PL);
		await expect(left(page)).toHaveText('Liko atsakyti: 1 iš 2');
	});
});

test('reading decks from before the schedule stores nothing', async ({ page }) => {
	const decks = oneCard(gatve('plural', 1, [true, true, true]), gatve('plural', 3, [false]));
	await openDeck(page, decks, 'g1');
	await expect(today(page)).toHaveText('Šiandien: kartoti 2, naujos 0');
	expect(await stored(page)).toEqual(decks);
});

test.describe('how long the browser keeps the decks', () => {
	const SAFARI = 'Naršyklė „Safari“ ištrina svetainės duomenis, jei per 7 naudojimosi ja dienas svetainėje nieko nepaspaudžiate.';
	const OPEN = 'Trūkstant vietos naršyklė gali kalades ištrinti.';
	const KEPT = 'Trūkstant vietos naršyklė kaladžių neištrins.';
	const note = (page: Page) => page.locator('.keeping p');
	const ask = (page: Page) => page.getByRole('button', { name: 'Prašyti neištrinti' });
	/** Replaces what the browser says: `null` for one without the interface. */
	const browserSays = (page: Page, says: { kept: boolean; agrees?: boolean; after?: number } | null) =>
		page.addInitScript((says) => {
			const manager = says && {
				persisted: () => new Promise((resolve) => setTimeout(() => resolve(says.kept), says.after ?? 0)),
				persist: () => {
					(window as unknown as { asked: number }).asked = 1;
					return Promise.resolve(says.agrees);
				}
			};
			Object.defineProperty(navigator, 'storage', { configurable: true, value: manager ?? {} });
		}, says);
	const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked?: number }).asked ?? 0);

	test('kept: says so with no button', async ({ page }) => {
		await browserSays(page, { kept: true });
		await openWith(page, oneCard(GEN_PL));
		await expect(note(page)).toHaveText(`${KEPT} ${SAFARI}`);
		await expect(ask(page)).toHaveCount(0);
	});

	test('a browser that cannot tell: the sentence about Safari alone', async ({ page }) => {
		await browserSays(page, null);
		await openWith(page, oneCard(GEN_PL));
		await expect(note(page)).toHaveText(SAFARI);
		await expect(ask(page)).toHaveCount(0);
	});

	test('not kept: asks only when the button is pressed, and says that the browser agreed', async ({ page }) => {
		await browserSays(page, { kept: false, agrees: true });
		await openWith(page, oneCard(GEN_PL));
		await expect(note(page)).toHaveText(`${OPEN} ${SAFARI}`);
		expect(await asked(page)).toBe(0);
		await ask(page).click();
		await expect(note(page)).toHaveText(`${KEPT} ${SAFARI}`);
		await expect(ask(page)).toHaveCount(0);
		await expect(page.getByRole('status').filter({ hasText: KEPT })).toHaveCount(1);
	});

	test('refused: says so and leaves the button', async ({ page }) => {
		await browserSays(page, { kept: false, agrees: false });
		await openWith(page, oneCard(GEN_PL));
		await ask(page).click();
		await expect(page.getByRole('status').filter({ hasText: 'Naršyklė kol kas nesutiko. Vėliau ji gali sutikti.' })).toHaveCount(1);
		await expect(ask(page)).toBeVisible();
	});

	for (const [name, after] of [['late', 80], ['too late', 1000]] as const)
		test(`an answer that comes ${name} moves nothing already shown`, async ({ page }) => {
			await browserSays(page, { kept: false, after });
			await page.addInitScript(() => {
				const moved: number[] = [];
				(window as unknown as { moved: number[] }).moved = moved;
				new PerformanceObserver((list) => moved.push(...list.getEntries().map((entry) => (entry as unknown as { value: number }).value))).observe({ type: 'layout-shift', buffered: true });
			});
			await openWith(page, oneCard(GEN_PL));
			await expect(note(page)).toBeVisible();
			const place = await page.locator('article.deck-item').boundingBox();
			await page.waitForTimeout(1200);
			expect(await page.locator('article.deck-item').boundingBox()).toEqual(place);
			expect(await page.evaluate(() => (window as unknown as { moved: number[] }).moved.reduce((sum, value) => sum + value, 0))).toBeLessThan(0.01);
		});
});

for (const scheme of ['light', 'dark'] as const) {
	test(`in the ${scheme} scheme, axe finds no WCAG 2.2 AA violation on the pages with the schedule`, async ({ page }) => {
		const violations = async () =>
			(await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
		await page.emulateMedia({ colorScheme: scheme });
		await openWith(page, oneCard(GEN_PL, ACC_PL));
		await expect(page.locator('.keeping')).toBeVisible();
		expect(await violations()).toEqual([]);
		for (const given of ['gatvių', 'x']) {
			await begin(page, GEN_PL);
			await write(page, given);
			expect(await violations()).toEqual([]);
		}
		await begin(page, GEN_PL);
		await openLetters(page, 1);
		await page.keyboard.type('atvių');
		await page.keyboard.press('Enter');
		await expect(automatic(page)).toHaveText(/^Sunku/);
		expect(await violations()).toEqual([]);
		await pass(page);
		await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
		expect(await violations()).toEqual([]);
		await page.reload();
		await expect(today(page)).toHaveText('Šiandien viskas pakartota.');
		await allNew(page).uncheck();
		expect(await violations()).toEqual([]);
	});
}

test('at 320 pixels neither page of a deck nor a graded card scrolls sideways, and there is one main action', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const fits = async () => expect(await overflow(page)).toBeLessThanOrEqual(0);
	await openWith(page, oneCard(waiting(GEN_PL, TODAY, 3000), waiting(ACC_PL, '2028-01-06')));
	await fits();
	await openDeck(page, oneCard(waiting(GEN_PL, TODAY, 3000), waiting(ACC_PL, '2028-01-06')), 'g1');
	await fits();
	await expect(mainAction(page)).toHaveCount(1);
	await start(page);
	await write(page, 'gatvių');
	await chooseWord(page, 'be', 'nėra');
	for (const button of await grades(page).getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 1 });
	await fits();
	await expect(mainAction(page)).toHaveCount(1);
	await pass(page);
	await expect(page.locator('.score')).toBeVisible();
	await fits();
});
