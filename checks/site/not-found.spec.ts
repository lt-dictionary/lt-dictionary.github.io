import { expect, test } from '@playwright/test';

// GitHub Pages serves the root 404.html for every missing address, in every part of the site.
for (const path of ['zodynas/adjective/aiskuss.html', 'practice/decks.html', 'nera/']) {
	test(`${path} gets the not-found page, with links to the home page and the dictionary and no indexing`, async ({ page }) => {
		const response = await page.goto(path);
		expect(response?.status()).toBe(404);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
		// Absolute when the site is built with its address, root-relative without it.
		await expect(page.locator('main').getByRole('link', { name: 'Pradžia' })).toHaveAttribute('href', /^(https:\/\/[^/]+)?\/$/);
		await expect(page.locator('main').getByRole('link', { name: 'Žodynas' })).toHaveAttribute('href', /^(https:\/\/[^/]+)?\/zodynas\/$/);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
	});
}
