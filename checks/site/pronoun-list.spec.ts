import { expect, test } from '@playwright/test';

// The list Įvardis of the deck page in Chromium, Firefox and WebKit (playwright.config.ts).

test('the list of pronouns has the look its styles give, with one arrow, and adds the chosen pronoun', async ({ page }) => {
	await page.goto('zodynas/noun/gatve.html');
	await page.getByRole('button', { name: 'Kirčiai ir pratybos' }).click();
	await page.getByRole('button', { name: 'Pridėti į pratybas' }).click();
	const id = await page.evaluate(() => (JSON.parse(localStorage.getItem('practice-decks')!) as { current: string }).current);
	await page.goto(`practice/#/decks/${id}`);
	const list = page.getByRole('combobox', { name: 'Įvardis' }).first();
	await expect(list).toBeVisible();

	const look = await list.evaluate((select) => {
		const style = getComputedStyle(select);
		const arrow = getComputedStyle(select.parentElement!, '::after');
		return {
			appearance: style.appearance,
			height: select.getBoundingClientRect().height,
			samePaper: style.backgroundColor === getComputedStyle(document.body).backgroundColor,
			picture: style.backgroundImage,
			margin: style.margin,
			sameFont: style.fontFamily === getComputedStyle(document.body).fontFamily,
			arrowColor: arrow.borderRightColor === style.color,
			arrowClicks: arrow.pointerEvents,
			arrowFits: parseFloat(arrow.right) + parseFloat(arrow.width) < parseFloat(style.paddingRight)
		};
	});
	expect(look).toEqual({
		appearance: 'none',
		height: 40,
		samePaper: true,
		picture: 'none',
		margin: '0px',
		sameFont: true,
		arrowColor: true,
		arrowClicks: 'none',
		arrowFits: true
	});

	await list.selectOption({ label: 'šìs' });
	await expect(page.locator('.cards')).toContainText('šì');
});
