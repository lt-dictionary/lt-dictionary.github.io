import { expect, test } from '@playwright/test';

// GitHub Pages serves the root 404.html for every missing address, in every part of the site.
for (const path of ['zodynas/', 'zodynas/index.html', 'zodynas/categories/topic.html', 'zodynas/adjective/aiskuss.html', 'practice/decks.html', 'nera/']) {
	test(`${path} gets the not-found page, with a link to the home page alone and no indexing`, async ({ page }) => {
		const response = await page.goto(path);
		expect(response?.status()).toBe(404);
		await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
		// Absolute when the site is built with its address, root-relative without it.
		await expect(page.locator('main').getByRole('link', { name: 'Pradžia' })).toHaveAttribute('href', /^(https:\/\/[^/]+)?\/$/);
		await expect(page.locator('main').getByRole('link')).toHaveCount(1);
		await expect(page).toHaveURL(new RegExp(`/${path}$`));
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
	});
}

test('a former address of a word opens the word under zodynas/, and a former address of the topics ends at the not-found page', async ({ page }) => {
	await page.goto('noun/gatve.html');
	await expect(page).toHaveURL(/\/zodynas\/noun\/gatve\.html$/);
	await expect(page.locator('h1')).toContainText('gãtvė');
	await page.goto('categories/topic.html');
	await expect(page).toHaveURL(/\/zodynas\/categories\/topic\.html$/);
	await expect(page.locator('h1')).toHaveText('Puslapis nerastas');
});
