import { expect, type Locator, type Page, test } from '@playwright/test';

import { contrast } from '../contrast';
import type { StoredCard } from '../../shared/decks/cards';
import { ACC_PL, answerField, automatic, BOXED_GEN_PL, boxes, CHOSEN_GEN_PL, DAT_SG, drawn, gatve, GATVE_DECK, GEN_PL, grade, iconOf, LONG_PHRASE, oneCard, openButton, openDeck, openLetters, overflow, pass, PHRASE, plain, start, STRESS_GEN_PL, VAZIUOJA, waiting, write } from './deck-steps';

const FIVE = [GEN_PL, ACC_PL, DAT_SG, gatve('singular', 0), gatve('singular', 3)];
const letters = (page: Page) => page.getByRole('group', { name: 'Lietuviškos raidės' });
const letter = (page: Page, name: string) => letters(page).getByRole('button', { name, exact: true });
const checkButton = (page: Page) => page.getByRole('button', { name: 'Tikrinti' });
const next = (page: Page) => automatic(page).click();
const begin = async (page: Page, cards: StoredCard[], mode?: string) => {
	await openDeck(page, oneCard(...cards), 'g1');
	await start(page, { mode, order: 'Kaip kaladėje' });
};
const middle = async (part: Locator) => {
	const box = (await part.boundingBox())!;
	return box.x + box.width / 2;
};

test.describe('the progress of a session', () => {
	const counts = (page: Page) => page.locator('.progress-counts');
	const share = (page: Page, part: string) => page.locator(`.progress-bar .${part}`).evaluate((bar) => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width);

	test('starts blue, and counts the right and the wrong ones with the next card', async ({ page }) => {
		await openDeck(page, GATVE_DECK, 'g1');
		await start(page, { order: 'Kaip kaladėje' });
		await expect(counts(page)).toHaveText('Teisingai: 0Kartoti: 0Neatsakyta: 14');
		expect(await share(page, 'open')).toBeCloseTo(1);
		for (const part of ['right', 'repeat']) expect(await share(page, part)).toBe(0);
		await write(page, 'x');
		await expect(counts(page)).toHaveText('Teisingai: 0Kartoti: 0Neatsakyta: 14');
		await next(page);
		await write(page, 'x');
		await next(page);
		await write(page, 'gatves');
		await pass(page);
		await expect(counts(page)).toHaveText('Teisingai: 1Kartoti: 2Neatsakyta: 11');
		expect(await share(page, 'right')).toBeCloseTo(1 / 14, 2);
		expect(await share(page, 'repeat')).toBeCloseTo(2 / 14, 2);
	});

	test('a slip in a due card graded Gerai counts as right, and a new card leaves Kartoti once the session is done with it', async ({ page }) => {
		await begin(page, [waiting(GEN_PL, '2026-12-01'), ACC_PL]);
		await write(page, 'gatviu');
		await grade(page, 'Gerai').click();
		await expect(counts(page)).toHaveText('Teisingai: 1Kartoti: 0Neatsakyta: 1');
		await begin(page, [GEN_PL, ACC_PL]);
		await write(page, 'x');
		await next(page);
		await expect(counts(page)).toHaveText('Teisingai: 0Kartoti: 1Neatsakyta: 1');
		await write(page, 'gatves');
		await next(page);
		await expect(counts(page)).toHaveText('Teisingai: 0Kartoti: 2Neatsakyta: 0');
		await write(page, 'gatvių');
		await pass(page);
		await expect(counts(page)).toHaveText('Teisingai: 1Kartoti: 1Neatsakyta: 0');
	});

	test.describe('when motion is not reduced', () => {
		test.use({ reducedMotion: 'no-preference' });

		for (const [name, go] of [
			['the next card', pass],
			['an action on the card', async (page: Page) => {
				await page.getByRole('button', { name: 'Kortelės veiksmai ir nustatymai' }).click();
				await page.getByRole('button', { name: 'Pažymėti kaip išmoktą' }).click();
			}]
		] as const) {
			test(`its parts grow from their lengths before with ${name}`, async ({ page }) => {
				await begin(page, FIVE);
				await write(page, 'gatvių');
				await pass(page);
				await expect.poll(() => share(page, 'right')).toBeCloseTo(1 / 5, 2);
				await page.locator('.progress-bar .right').evaluate((part) => {
					const seen: number[] = [];
					(window as unknown as { seen: number[] }).seen = seen;
					const look = () => {
						seen.push(part.getBoundingClientRect().width / part.parentElement!.getBoundingClientRect().width);
						requestAnimationFrame(look);
					};
					look();
				});
				if (name === 'the next card') await write(page, 'gatves');
				await go(page);
				const end = name === 'the next card' ? 2 / 5 : 1 / 4;
				await expect.poll(() => share(page, 'right')).toBeCloseTo(end, 2);
				const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
				expect(seen.some((width) => width > 1 / 5 + 0.005 && width < end - 0.005)).toBe(true);
			});
		}
	});

	test('with reduced motion changes at once', async ({ page }) => {
		await begin(page, FIVE);
		expect(await page.locator('.progress-bar .right').evaluate((part) => getComputedStyle(part).transitionProperty)).toBe('none');
	});

	test('is read as a heading that is not seen, and the bar is hidden from screen readers', async ({ page }) => {
		await begin(page, FIVE);
		await write(page, 'gatvių');
		await pass(page);
		const heading = page.getByRole('heading', { name: 'Liko atsakyti: 4 iš 5' });
		await expect(heading).toHaveCount(1);
		expect((await heading.boundingBox())!.width).toBeLessThanOrEqual(1);
		await expect(page.locator('.progress-bar')).toHaveAttribute('aria-hidden', 'true');
	});
});

test('the name of the deck is not seen while a card is shown, and is on the summary', async ({ page }) => {
	await begin(page, [GEN_PL]);
	const heading = page.getByRole('heading', { level: 1, name: 'G', exact: true });
	await expect(heading).toHaveCount(1);
	expect((await heading.boundingBox())!.width).toBeLessThanOrEqual(1);
	await write(page, 'gatvių');
	await pass(page);
	await expect(page.locator('.score')).toBeVisible();
	expect((await heading.boundingBox())!.width).toBeGreaterThan(10);
});

test.describe('the place of a card', () => {
	test('is the middle of the column', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await begin(page, [GEN_PL]);
		const column = await middle(page.locator('main'));
		for (const part of [page.locator('p.exercise'), letters(page), checkButton(page), page.locator('.progress-bar')]) expect(Math.abs((await middle(part)) - column)).toBeLessThanOrEqual(1);
		const keys = [(await letter(page, 'ą').boundingBox())!, (await letter(page, 'ž').boundingBox())!];
		expect(Math.abs((keys[0].x + keys[1].x + keys[1].width) / 2 - column)).toBeLessThanOrEqual(1);
		await write(page, 'gatve');
		expect(Math.abs((await middle(page.locator('.result'))) - column)).toBeLessThanOrEqual(1);
		const gradesOf = [(await grade(page, 'Dar kartą').boundingBox())!, (await grade(page, 'Lengva').boundingBox())!];
		expect(Math.abs((gradesOf[0].x + gradesOf[1].x + gradesOf[1].width) / 2 - column)).toBeLessThanOrEqual(1);
		const lines = await page.locator('.comparison [lang]').evaluateAll((all) => all.map((line) => line.getBoundingClientRect().x));
		expect(lines[0]).toBeCloseTo(lines[1], 0);
		const [from, to] = await page.locator('.comparison').evaluate((comparison) => {
			const range = document.createRange();
			range.selectNodeContents(comparison);
			const parts = [...range.getClientRects()];
			return [Math.min(...parts.map(({ left }) => left)), Math.max(...parts.map(({ right }) => right))];
		});
		expect(Math.abs((from + to) / 2 - column)).toBeLessThanOrEqual(1);
	});

	for (const [name, card] of [['typed', GEN_PL], ['phrase', LONG_PHRASE], ['boxed', BOXED_GEN_PL], ['choice', CHOSEN_GEN_PL], ['stress', STRESS_GEN_PL]] as const) {
		test(`at 320 pixels keeps a ${name} card on the screen before and after a wrong answer`, async ({ page }) => {
			await page.setViewportSize({ width: 320, height: 640 });
			await begin(page, [card]);
			const inside = async () => {
				expect(await overflow(page)).toBeLessThanOrEqual(0);
				const out = await page.locator('.study-card *:not(.visually-hidden)').evaluateAll((all) =>
					all.filter((part) => part.getClientRects().length && (part.getBoundingClientRect().left < 0 || part.getBoundingClientRect().right > 320)).map((part) => part.outerHTML.slice(0, 80))
				);
				expect(out).toEqual([]);
			};
			await inside();
			if (name === 'choice' || name === 'stress') await page.locator('.option').last().click();
			else {
				if (name !== 'boxed') await openLetters(page, 1);
				await inside();
				await page.keyboard.type('x');
				await checkButton(page).click();
			}
			await expect(automatic(page)).toBeVisible();
			await inside();
		});
	}
});

test.describe('the button that opens a letter', () => {
	test('is a light bulb right after the field, the boxes and the boxes of a phrase', async ({ page }) => {
		for (const card of [GEN_PL, BOXED_GEN_PL, PHRASE]) {
			await begin(page, [card]);
			expect(await iconOf(openButton(page))).toBe(drawn('hint'));
			await expect(openButton(page)).toHaveText('');
			await expect(openButton(page)).toHaveAttribute('title', 'Rodyti raidę');
			await answerField(page).focus();
			await page.keyboard.press('Tab');
			await expect(openButton(page)).toBeFocused();
			await page.keyboard.press('Enter');
			await expect(openButton(page)).toHaveAttribute('title', 'Rodyti dar vieną raidę');
		}
	});

	test('stands between the field and the number of the case', async ({ page }) => {
		await begin(page, [GEN_PL]);
		const [field, button, number] = [(await answerField(page).boundingBox())!, (await openButton(page).boundingBox())!, (await page.getByRole('button', { name: '[2-9]' }).boundingBox())!];
		expect(button.x).toBeGreaterThanOrEqual(field.x + field.width - 1);
		expect(number.y > button.y + button.height / 2 || number.x >= button.x + button.width - 1).toBe(true);
	});
});

test.describe('the Lithuanian letters', () => {
	test('are nine, on typed cards and boxes only, and are disabled after the check', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await expect(letters(page).getByRole('button')).toHaveText(['ą', 'č', 'ę', 'ė', 'į', 'š', 'ų', 'ū', 'ž']);
		await write(page, 'gatvių');
		for (const key of await letters(page).getByRole('button').all()) await expect(key).toBeDisabled();
		await begin(page, [BOXED_GEN_PL]);
		await expect(letters(page)).toBeVisible();
		for (const card of [CHOSEN_GEN_PL, STRESS_GEN_PL]) {
			await begin(page, [card]);
			await expect(page.locator('.option').first()).toBeVisible();
			await expect(letters(page)).toHaveCount(0);
		}
		await begin(page, [GEN_PL], 'Kortelės');
		await expect(page.getByRole('button', { name: 'Rodyti atsakymą' })).toBeVisible();
		await expect(letters(page)).toHaveCount(0);
	});

	test('go in at the caret and in place of a selection, and Enter then checks', async ({ page }) => {
		await begin(page, [GEN_PL]);
		const caret = (from: number, to = from) => answerField(page).evaluate((field: HTMLInputElement, [from, to]) => field.setSelectionRange(from, to), [from, to] as const);
		const at = () => answerField(page).evaluate((field: HTMLInputElement) => [field.selectionStart, field.selectionEnd]);
		await answerField(page).fill('kokbės');
		await caret(3);
		await letter(page, 'ė').click();
		await expect(answerField(page)).toHaveValue('kokėbės');
		expect(await at()).toEqual([4, 4]);
		await answerField(page).fill('gaaatvi');
		await caret(1, 4);
		await letter(page, 'ą').click();
		await expect(answerField(page)).toHaveValue('gątvi');
		expect(await at()).toEqual([2, 2]);
		await answerField(page).fill('gatvi');
		await letter(page, 'ų').click();
		await expect(answerField(page)).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.locator('.result')).toHaveText('Teisingai!');
	});

	test('go into the next box, never past the last one nor over an opened letter', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await openLetters(page, 1);
		await page.keyboard.type('atvi');
		await letter(page, 'ų').click();
		expect(await boxes(page)).toBe('g*atvių');
		await letter(page, 'š').click();
		expect(await boxes(page)).toBe('g*atvių');
		await answerField(page).evaluate((field: HTMLInputElement) => field.setSelectionRange(0, 0));
		await letter(page, 'š').click();
		expect(await boxes(page)).toMatch(/^g\*/);
	});

	test('never take the focus from the field on a press of the mouse', async ({ page }) => {
		await begin(page, [GEN_PL]);
		await answerField(page).evaluate((field) => {
			field.dataset.left = '0';
			field.addEventListener('blur', () => (field.dataset.left = String(Number(field.dataset.left) + 1)));
		});
		for (const name of ['ą', 'ž', 'ū']) await letter(page, name).click();
		await expect(answerField(page)).toHaveValue('ąžū');
		await expect(answerField(page)).toHaveAttribute('data-left', '0');
	});

	test('are one stop of the Tab key, with the arrow keys between them', async ({ page }) => {
		await begin(page, [VAZIUOJA]);
		await openButton(page).focus();
		await page.keyboard.press('Tab');
		await expect(letter(page, 'ą')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(checkButton(page)).toBeFocused();
		await page.keyboard.press('Shift+Tab');
		await page.keyboard.press('ArrowRight');
		await expect(letter(page, 'č')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(answerField(page)).toHaveValue('č');
		await expect(answerField(page)).toBeFocused();
		await letter(page, 'ž').focus();
		await page.keyboard.press(' ');
		await expect(answerField(page)).toHaveValue('čž');
	});

	test('are all on a screen 320 pixels wide, each at least 24 by 24', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await begin(page, [GEN_PL]);
		for (const key of await letters(page).getByRole('button').all()) {
			const { x, width, height } = (await key.boundingBox())!;
			expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x + width).toBeLessThanOrEqual(320);
		}
	});
});

test('Tikrinti shows a check mark, and the grades are the only buttons that go on, for the last card too', async ({ page }) => {
	await begin(page, [GEN_PL, ACC_PL]);
	expect(await iconOf(checkButton(page))).toBe(drawn('check-mark'));
	for (const card of [GEN_PL, ACC_PL]) {
		await write(page, plain(card.params.forms[0]));
		await expect(page.locator('.grades button')).toHaveCount(4);
		await expect(page.getByRole('button', { name: /^(Kita kortelė|Rezultatas)$/ })).toHaveCount(0);
		await pass(page);
	}
});

for (const scheme of ['light', 'dark'] as const) {
	test.describe(`the colours in the ${scheme} scheme`, () => {
		test.beforeEach(async ({ page }) => page.emulateMedia({ colorScheme: scheme }));
		const color = (part: Locator) => part.evaluate((element) => getComputedStyle(element).color);
		const token = (page: Page, name: string) =>
			page.evaluate((name) => {
				const probe = document.body.appendChild(document.createElement('i'));
				probe.style.color = `var(${name})`;
				const color = getComputedStyle(probe).color;
				probe.remove();
				return color;
			}, name);

		test('the result is green or red, its answer in the colour of the text, and the repeat red', async ({ page }) => {
			await begin(page, [GEN_PL]);
			await openLetters(page, 2);
			await page.keyboard.type('tvių');
			await page.keyboard.press('Enter');
			const [green, red, text] = [await token(page, '--mastered'), await token(page, '--difficult'), await token(page, '--text')];
			expect(await color(page.locator('.result'))).toBe(green);
			expect(await color(page.locator('.result-note'))).toBe(green);
			await begin(page, [GEN_PL]);
			await openLetters(page, 6);
			await checkButton(page).click();
			await expect(page.locator('.result')).toHaveText('Teisingai! Parodyta raidžių: 6 iš 6. Kortelė bus pakartota.');
			expect(await color(page.locator('.result-note'))).toBe(green);
			expect(await color(page.locator('.result-warning'))).toBe(red);
			await begin(page, [GEN_PL]);
			await openLetters(page, 1);
			await checkButton(page).click();
			expect(await color(page.locator('.result'))).toBe(red);
			expect(await color(page.locator('.result-note'))).toBe(red);
			expect(await color(page.locator('.result .answer'))).toBe(text);
			for (const shown of [green, red, text]) expect(contrast(shown, await token(page, '--background'))).toBeGreaterThanOrEqual(4.5);
		});

		test('the four grades differ and are readable at rest, pointed at and pressed, in both modes', async ({ page }) => {
			for (const mode of ['Pratimai', 'Kortelės']) {
				await begin(page, [GEN_PL], mode);
				if (mode === 'Pratimai') await write(page, 'gatvių');
				else await page.getByRole('button', { name: 'Rodyti atsakymą' }).click();
				const background = await token(page, '--background');
				const seen = new Set<string>();
				for (const name of ['Dar kartą', 'Sunku', 'Gerai', 'Lengva']) {
					const colors = () =>
						grade(page, name).evaluate((button) => {
							const { color, backgroundColor, borderTopColor } = getComputedStyle(button);
							return { color, backgroundColor, borderTopColor };
						});
					const behind = ({ backgroundColor }: { backgroundColor: string }) => (backgroundColor === 'rgba(0, 0, 0, 0)' ? background : backgroundColor);
					await page.mouse.move(0, 0);
					const rest = await colors();
					seen.add(rest.borderTopColor);
					expect(rest.borderTopColor).toBe(name === 'Gerai' ? rest.backgroundColor : rest.color);
					if (name === 'Gerai') expect(rest.color).toBe(background);
					expect(contrast(rest.color, behind(rest))).toBeGreaterThanOrEqual(4.5);
					await grade(page, name).hover();
					const pointed = await colors();
					expect(contrast(pointed.color, behind(pointed))).toBeGreaterThanOrEqual(4.5);
					await page.mouse.down();
					const pressed = await colors();
					expect(contrast(pressed.color, behind(pressed))).toBeGreaterThanOrEqual(4.5);
					// Released elsewhere, or the press would go on to the next card.
					await page.mouse.move(0, 0);
					await page.mouse.up();
				}
				expect(seen.size).toBe(4);
			}
		});
	});
}
