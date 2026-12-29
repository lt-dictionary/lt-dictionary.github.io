import { expect, type Page, test } from '@playwright/test';

import type { StoredCard } from '../../shared/decks/cards';
import { ABATIJA, ACC_PL, answerField, automatic, BOXED_GEN_PL, boxes, CHOSEN_GEN_PL, DAT_SG, deck, deckAction, DERGEK, drawn, gatve, GEN_PL, iconOf, KEY, oneCard, openDeck, openLetters, openWith, overflow, pass, plain, prompt, start, state, stored, STRESS_GEN_PL, syllable, typed, write } from './deck-steps';

const SETTINGS = 'practice-settings';
const FIVE = [GEN_PL, ACC_PL, DAT_SG, gatve('singular', 0), gatve('singular', 3)];
const RIGHT = { right: true, revealed: 0 };

const toggle = (page: Page) => page.getByRole('button', { name: 'Kortelės veiksmai ir nustatymai' });
const stress = (page: Page) => page.getByRole('checkbox', { name: 'Rodyti kirčius kortelėse' });
const question = (page: Page) => page.getByRole('checkbox', { name: 'Rodyti linksnio klausimą' });
const letterKeys = (page: Page) => page.getByRole('checkbox', { name: 'Rodyti lietuviškas raides' });
const letters = (page: Page) => page.getByRole('group', { name: 'Lietuviškos raidės' });
const count = (page: Page) => page.locator('.decks h2');
const next = (page: Page) => automatic(page).click();

const act = async (page: Page, action: string) => {
	await toggle(page).click();
	await page.getByRole('button', { name: action, exact: true }).click();
};
const begin = async (page: Page, cards: StoredCard[], mode?: string) => {
	await openDeck(page, oneCard(...cards), 'g1');
	await start(page, { mode, order: 'Kaip kaladėje' });
};
const uncheck = async (page: Page, ...boxesOf: ((page: Page) => ReturnType<typeof stress>)[]) => {
	await toggle(page).click();
	for (const box of boxesOf) await box(page).uncheck();
	await page.keyboard.press('Escape');
};
const keys = async (page: Page) => (await stored(page)).decks[0].cards.map(({ key }) => key);
const cardOf = async (page: Page, { key }: StoredCard) => (await stored(page)).decks[0].cards.find((card) => card.key === key)!;
const trailToDeck = async (page: Page) => {
	await page.reload();
	await expect(page.getByRole('heading', { name: /^Kortelės \(/ })).toBeVisible();
};

test.describe('the menu', () => {
	for (const mode of ['Pratimai', 'Kortelės']) {
		test(`in ${mode} holds three checked switches and three actions with icons, before and after the answer`, async ({ page }) => {
			await begin(page, [GEN_PL], mode);
			const holds = async () => {
				await toggle(page).click();
				await expect(page.getByRole('checkbox')).toHaveCount(3);
				for (const box of [stress, question, letterKeys]) await expect(box(page)).toBeChecked();
				await expect(page.locator('.action')).toHaveText(['Pažymėti kaip išmoktą', 'Ištrinti pažangą', 'Pašalinti iš kaladės']);
				expect(await iconOf(page.locator('.action').nth(0))).toBe(drawn('check-mark'));
				expect(await iconOf(page.locator('.action').nth(1))).toBe(drawn('turn-back'));
				expect(await iconOf(page.locator('.action').nth(2))).toBe(drawn('trash'));
				await page.keyboard.press('Escape');
			};
			await holds();
			if (mode === 'Pratimai') await write(page, 'x');
			else await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
			await holds();
		});
	}

	test('is not on the summary, and the menu of the deck has no switch', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await write(page, 'gatvių');
		await pass(page);
		await expect(page.locator('.score')).toBeVisible();
		await expect(toggle(page)).toHaveCount(0);
		await trailToDeck(page);
		await page.getByRole('button', { name: /^Kaladės .* veiksmai$/ }).click();
		await expect(page.locator('ul.action-list > li')).not.toHaveCount(0);
		await expect(page.locator('.action-menu').getByRole('checkbox')).toHaveCount(0);
	});

	test('is whole on a screen 320 pixels wide', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await begin(page, [GEN_PL]);
		await toggle(page).click();
		await expect(page.locator('.action-list')).toBeInViewport({ ratio: 1 });
		expect(await overflow(page)).toBeLessThanOrEqual(0);
	});

	test('stays open while switches change, keeps what was typed, and Escape returns the focus to its button', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await answerField(page).fill('gatv');
		await toggle(page).click();
		await stress(page).uncheck();
		await question(page).uncheck();
		await page.keyboard.press('Escape');
		await expect(page.locator('.action-list')).toHaveCount(0);
		await expect(toggle(page)).toBeFocused();
		await expect(answerField(page)).toHaveValue('gatv');
	});

	test('keeps the letters opened, and closes on a click outside and when the focus leaves it', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await openLetters(page, 2);
		await uncheck(page, stress);
		expect(await boxes(page)).toBe('g*a*____');
		await toggle(page).click();
		await page.locator('p.exercise').click({ position: { x: 2, y: 2 } });
		await expect(page.locator('.action-list')).toHaveCount(0);
		await toggle(page).click();
		await answerField(page).focus();
		await expect(page.locator('.action-list')).toHaveCount(0);
	});
});

test.describe('the switch for stress marks', () => {
	test('changes the card at once, before the answer and after it', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await uncheck(page, stress);
		expect(await prompt(page)).toBe('gatvė — be (ko?) ___ [2-9]');
		await write(page, 'gatve');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gatvių');
		await expect(page.locator('.comparison')).not.toContainText('ã');
		await toggle(page).click();
		await stress(page).check();
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		await expect(answerField(page)).toHaveValue('gatve');
	});

	test('keeps the letters of the word', async ({ page }) => {
		await begin(page, [typed({ ...GEN_PL.params, entry: 'noun/aikste', baseForm: 'aikštė̃', forms: ['aikščių̃'] })]);
		await uncheck(page, stress);
		expect(await prompt(page)).toMatch(/^aikštė — /);
	});

	test('shows forms that differ in stress alone once, and two spellings both', async ({ page }) => {
		await begin(page, [ABATIJA, typed(DERGEK)]);
		await uncheck(page, stress);
		await write(page, 'abatije');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: abatija');
		await next(page);
		await write(page, 'x');
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: dergėk, dergėki');
	});

	test('changes the options, a flashcard, the summary and the deck page', async ({ page }) => {
		await begin(page, [CHOSEN_GEN_PL]);
		await uncheck(page, stress);
		const options = page.getByRole('group', { name: 'Pasirinkite formą' }).getByRole('button');
		expect((await options.allTextContents()).sort()).toEqual(['gatvių', 'gatvėms', 'gatvės', 'gatvėse']);
		await options.filter({ hasText: 'gatvėms' }).click();
		await next(page);
		await options.filter({ hasText: 'gatvių' }).click();
		await pass(page);
		await expect(page.locator('.score')).toBeVisible();
		expect(await page.locator('.decks').textContent()).not.toMatch(/[ãà]/);
		await expect(page.locator('.decks')).toContainText('gatvių');
		await openDeckAgain(page);
		await expect(page.getByRole('heading', { level: 3 })).toHaveText('gatvė');
		await expect(page.locator('td.forms')).toHaveText('gatvių');
		await expect(page.getByRole('button', { name: /^Pašalinti: gatvių \(/ })).toBeVisible();
		await page.getByRole('radio', { name: 'Kortelės' }).check();
		await page.getByRole('button', { name: 'Visa kaladė' }).click();
		await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
		await expect(page.locator('.result')).toHaveText('gatvių');
	});

	test('leaves the answer of a stress card, its row and the export as they are', async ({ page }) => {
		await begin(page, [STRESS_GEN_PL, GEN_PL]);
		await uncheck(page, stress);
		await syllable(page, 'tvių').click();
		await expect(page.locator('.result')).toHaveText('Neteisingai. Teisingas atsakymas: gãtvių');
		await expect(page.locator('.option').first()).toContainText('gã');
		await openDeckAgain(page);
		await expect(page.locator('td.forms')).toHaveText(['gãtvių', 'gatvių']);
		const download = page.waitForEvent('download');
		await deckAction(page.locator('#decks'), 'Eksportuoti į CSV');
		const chunks: Buffer[] = [];
		for await (const chunk of (await (await download).createReadStream())!) chunks.push(chunk as Buffer);
		const text = Buffer.concat(chunks).toString('utf8');
		expect(text).toContain('gãtvė;');
		expect(text).toContain(';be ___ [2-9];gãtvių;');
	});

	test('is apart from the switch of the dictionary', async ({ page }) => {
		await begin(page, [GEN_PL]);
		expect(await prompt(page)).toContain('gãtvė');
		await page.goto('../zodynas/noun/gatve.html');
		await expect(page.locator('h1')).toContainText('gatvė');
	});
});

/** The page of the deck, from a card or a summary, without the settings being cleared. */
const openDeckAgain = async (page: Page) => {
	await page.reload();
	await expect(page.locator('td.forms').first()).toBeVisible();
};

test.describe('the switch for the case question', () => {
	test('leaves the field, the letters opened in it and the number of the case as they are', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await openLetters(page, 1);
		await page.keyboard.type('at');
		await uncheck(page, question);
		expect(await boxes(page)).toBe('g*at___');
		await expect(page.getByRole('button', { name: '[2-9]' })).toBeVisible();
	});

	test('takes the question out of the hint and leaves the rest', async ({ page }) => {
		await begin(page, [GEN_PL]);
		expect(await prompt(page)).toBe('gãtvė — be (ko?) ___ [2-9]');
		await uncheck(page, question);
		expect(await prompt(page)).toBe('gãtvė — be ___ [2-9]');
	});
});

test.describe('the switch for the letters', () => {
	test('hides and shows them at once, keeping what was typed, and is kept for the next card and after a reload', async ({ page }) => {
		await begin(page, [GEN_PL, BOXED_GEN_PL]);
		await expect(letters(page)).toBeVisible();
		await answerField(page).fill('gatv');
		await uncheck(page, letterKeys);
		await expect(letters(page)).toHaveCount(0);
		await expect(answerField(page)).toHaveValue('gatv');
		await toggle(page).click();
		await letterKeys(page).check();
		await expect(letters(page).getByRole('button')).toHaveCount(9);
		await letterKeys(page).uncheck();
		await page.keyboard.press('Escape');
		await write(page, 'gatvių');
		await next(page);
		await expect(page.locator('.letter-box')).toHaveCount(6);
		await expect(letters(page)).toHaveCount(0);
		await page.reload();
		await page.getByRole('button', { name: 'Tęsti' }).click();
		await expect(page.locator('.letter-box')).toHaveCount(6);
		await expect(letters(page)).toHaveCount(0);
	});
});

test.describe('the switches are kept', () => {
	test('for every deck, after a reload', async ({ page }) => {
		await openWith(page, state('a1', [deck('a1', 'A', '2026-12-01', [GEN_PL]), deck('b2', 'B', '2026-12-01', [ACC_PL])]), '#a1');
		await start(page);
		await uncheck(page, stress);
		await page.goto('#/decks/b2');
		await page.reload();
		await start(page);
		expect(await prompt(page)).toBe('gatvė — į (ką?) ___ [2-9]');
		await toggle(page).click();
		await expect(stress(page)).not.toBeChecked();
		await expect(question(page)).toBeChecked();
	});

	test('for the open page where storage refuses them', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await page.addInitScript((key) => {
			const set = Storage.prototype.setItem;
			Storage.prototype.setItem = function (name, value) {
				if (name === key) throw new DOMException('full', 'QuotaExceededError');
				set.call(this, name, value);
			};
		}, SETTINGS);
		await begin(page, [GEN_PL, ACC_PL]);
		await uncheck(page, stress);
		await write(page, 'gatvių');
		await next(page);
		expect(await prompt(page)).toBe('gatvė — į (ką?) ___ [2-9]');
		expect(errors).toEqual([]);
	});
});

for (const [action, said, kept] of [
	['Pažymėti kaip išmoktą', 'Kortelė pažymėta kaip išmokta.', 5],
	['Pašalinti iš kaladės', 'Kortelė pašalinta iš kaladės.', 4]
] as const) {
	test.describe(action, () => {
		for (const checked of [false, true]) {
			test(`${checked ? 'after' : 'before'} the check takes the card out of the session`, async ({ page }) => {
				await begin(page, FIVE);
				if (checked) await write(page, 'x');
				await act(page, action);
				await expect(page.getByRole('status').filter({ hasText: said })).toHaveCount(1);
				await expect(count(page)).toHaveText('Liko atsakyti: 4 iš 4');
				expect(await prompt(page)).toBe('gãtvė — į (ką?) ___ [2-9]');
				await expect(answerField(page)).toBeFocused();
				expect(await keys(page)).toHaveLength(kept);
				for (const card of FIVE.slice(1)) {
					await write(page, plain(card.params.forms[0]));
					await pass(page);
				}
				await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 4 iš 4');
				if (kept === 5) expect(await cardOf(page, GEN_PL)).toMatchObject({ results: [], retiredAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
				else expect(await keys(page)).not.toContain(GEN_PL.key);
				expect((await cardOf(page, ACC_PL)).results).toMatchObject([RIGHT]);
			});
		}

		test('on the last card left shows the summary of the others', async ({ page }) => {
			await begin(page, FIVE);
			for (const card of FIVE.slice(0, 4)) {
				await write(page, plain(card.params.forms[0]));
				await pass(page);
			}
			await act(page, action);
			await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 4 iš 4');
			await expect(page.getByRole('status').filter({ hasText: said })).toHaveCount(1);
			for (const card of FIVE.slice(0, 4)) expect((await cardOf(page, card)).results).toMatchObject([RIGHT]);
			await page.getByRole('button', { name: 'Visa kaladė' }).click();
			await expect(count(page)).toHaveText('Liko atsakyti: 4 iš 4');
			await page.reload();
			await expect(page.getByRole('button', { name: 'Tęsti' })).toBeVisible();
		});

		test('on the only card shows the deck page with nothing to resume', async ({ page }) => {
			await begin(page, [GEN_PL]);
			await act(page, action);
			await expect(page.getByRole('heading', { name: `Kortelės (${kept - 4})` })).toBeVisible();
			await expect(page.getByRole('status').filter({ hasText: said })).toHaveCount(1);
			await expect(page.getByRole('button', { name: 'Tęsti' })).toHaveCount(0);
		});

		test('leaves the rest of the session to be resumed', async ({ page }) => {
			await begin(page, FIVE);
			for (const card of FIVE.slice(0, 2)) {
				await write(page, plain(card.params.forms[0]));
				await pass(page);
			}
			await act(page, action);
			await expect(count(page)).toHaveText('Liko atsakyti: 2 iš 4');
			const shown = await prompt(page);
			await page.reload();
			await page.getByRole('button', { name: 'Tęsti' }).click();
			expect(await prompt(page)).toBe(shown);
			await expect(count(page)).toHaveText('Liko atsakyti: 2 iš 4');
		});
	});
}

test('removing the card leaves the same card of another deck', async ({ page }) => {
	await openWith(page, state('a1', [deck('a1', 'A', '2026-12-01', [GEN_PL, ACC_PL]), deck('b2', 'B', '2026-12-01', [GEN_PL])]), '#a1');
	await start(page, { order: 'Kaip kaladėje' });
	await act(page, 'Pašalinti iš kaladės');
	await expect(count(page)).toHaveText('Liko atsakyti: 1 iš 1');
	expect((await stored(page)).decks.map(({ cards }) => cards.length)).toEqual([1, 1]);
});

test.describe('Ištrinti pažangą', () => {
	test('shows the same card anew, its results gone', async ({ page }) => {
		const difficult = gatve('plural', 3, [false, false, true]);
		await begin(page, [difficult, GEN_PL]);
		await openLetters(page, 2);
		await act(page, 'Ištrinti pažangą');
		await expect(page.getByRole('status').filter({ hasText: 'Kortelės pažanga ištrinta.' })).toHaveCount(1);
		await expect(answerField(page)).toHaveValue('');
		await expect(page.locator('.letter-box')).toHaveCount(0);
		await expect(count(page)).toHaveText('Liko atsakyti: 2 iš 2');
		expect((await cardOf(page, difficult)).results).toEqual([]);
		await trailToDeck(page);
		await expect(page.locator('.mark')).toHaveCount(0);
	});

	test('after a wrong answer lets the card be right first time', async ({ page }) => {
		await begin(page, [GEN_PL, ACC_PL]);
		await write(page, 'x');
		await act(page, 'Ištrinti pažangą');
		await write(page, 'gatvių');
		await pass(page);
		await write(page, 'gatves');
		await pass(page);
		await expect(page.locator('.score')).toHaveText('Iš pirmo karto: 2 iš 2');
	});

	test('empties the boxes of a card answered in boxes', async ({ page }) => {
		await begin(page, [BOXED_GEN_PL]);
		await answerField(page).fill('gat');
		await act(page, 'Ištrinti pažangą');
		expect(await boxes(page)).toBe('______');
	});
});

test('an action that cannot be stored is said, and the card stays with what was typed', async ({ page }) => {
	await begin(page, FIVE);
	await answerField(page).fill('gatv');
	await page.evaluate((key) => {
		const set = Storage.prototype.setItem;
		Storage.prototype.setItem = function (name, value) {
			if (name === key) throw new DOMException('full', 'QuotaExceededError');
			set.call(this, name, value);
		};
	}, KEY);
	await act(page, 'Pažymėti kaip išmoktą');
	await expect(page.locator('#message')).toHaveText('Kaladžių išsaugoti nepavyko.');
	await expect(answerField(page)).toHaveValue('gatv');
	await expect(count(page)).toHaveText('Liko atsakyti: 5 iš 5');
});

test.describe('a card marked as learned', () => {
	const retired = (card: StoredCard): StoredCard => ({ ...card, retiredAt: '2026-12-20' });
	const DIFFICULT = gatve('plural', 3, [false, false, true]);
	const back = (page: Page) => page.getByRole('button', { name: /^Grąžinti į kartojimą: / });

	test('is left out of a new session, and one always answered right is not', async ({ page }) => {
		await openDeck(page, oneCard(retired(DIFFICULT), gatve('plural', 1, [true, true, true]), DAT_SG), 'g1');
		await expect(page.locator('.cards .mark')).toHaveText(['Išmokta, nebekartojama']);
		await start(page);
		await expect(count(page)).toHaveText('Liko atsakyti: 2 iš 2');
	});

	test('is returned by the button beside its mark, with the focus on Pašalinti', async ({ page }) => {
		await openDeck(page, oneCard(GEN_PL, retired(DIFFICULT)), 'g1');
		await expect(back(page)).toHaveAccessibleName('Grąžinti į kartojimą: gatvès (Linksniavimas: Galininkas, Daugiskaita)');
		await back(page).click();
		await expect(page.locator('.cards .mark')).toHaveText(['Sunki']);
		await expect(back(page)).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Pašalinti: gatvès (Linksniavimas: Galininkas, Daugiskaita)' })).toBeFocused();
		await start(page);
		await expect(count(page)).toHaveText('Liko atsakyti: 2 iš 2');
	});

	test('in every row leaves nothing to start until one is returned', async ({ page }) => {
		await openDeck(page, oneCard(retired(GEN_PL), retired(ACC_PL)), 'g1');
		await expect(page.getByText('Visos kortelės pažymėtos kaip išmoktos.')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Kortelės (2)' })).toBeVisible();
		await expect(page.getByRole('radio')).toHaveCount(0);
		await expect(page.getByRole('button', { name: /^Pradėti/ })).toHaveCount(0);
		await back(page).first().click();
		await start(page);
		await expect(count(page)).toHaveText('Liko atsakyti: 1 iš 1');
	});

	test('keeps Pašalinti whole on a screen 320 pixels wide, and its own button can be reached', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await openDeck(page, oneCard(retired(GEN_PL)), 'g1');
		expect(await overflow(page)).toBeLessThanOrEqual(0);
		const remove = page.getByRole('button', { name: /^Pašalinti: / });
		await remove.scrollIntoViewIfNeeded();
		await expect(remove).toBeInViewport({ ratio: 1 });
		await back(page).click();
		await expect(back(page)).toHaveCount(0);
	});
});
