import { expect, test } from '@playwright/test';

import { contrastsWithPage } from '../contrast';

const NOUNS = [
	{ path: 'noun/vyras.html', gender: 'masculine', text: 'vyr. g.' },
	{ path: 'noun/aikste.html', gender: 'feminine', text: 'mot. g.' }
];

for (const { path, gender, text } of NOUNS) {
	for (const colorScheme of ['light', 'dark'] as const)
		test(`the ${gender} sign of ${path} is drawn at 3:1 or more in the ${colorScheme} scheme, in a colour other than the text's`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			await page.goto(path);
			const contrasts = await contrastsWithPage(page, '.facts .icon', 'stroke');
			expect(contrasts).toHaveLength(1);
			expect(contrasts[0]).toBeGreaterThanOrEqual(3);
			const colors = await page.locator('.gender').evaluate((fact) => [getComputedStyle(fact).color, getComputedStyle(fact.querySelector('.icon')!).stroke]);
			expect(colors[1]).not.toBe(colors[0]);
		});

	test(`at 320 px the ${gender} sign of ${path} is on one line with its text, also where the line of facts breaks`, async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await page.goto(path);
		const fact = page.locator('.gender');
		await expect(fact).toHaveText(text);
		const lines = () => fact.evaluate((el) => el.getClientRects().length);
		expect(await lines()).toBe(1);
		const top = (await fact.boundingBox())!.y;
		// Too narrow for the sign with its text beside the part of speech, or for the two words of the text.
		await page.locator('.facts').evaluate((facts) => (facts.style.width = '1px'));
		expect((await fact.boundingBox())!.y).toBeGreaterThan(top);
		expect(await lines()).toBe(1);
	});
}
