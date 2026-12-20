import { expect, type Page, test } from '@playwright/test';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Svetainės meniu' });
const choiceButton = (page: Page) => menu(page).locator('.menu-theme > summary');

async function choose(page: Page, name: 'Šviesi' | 'Tamsi' | 'Automatinė'): Promise<void> {
	await choiceButton(page).click();
	await menu(page).getByRole('button', { name }).click();
}

/** Whether the page's background is dark, read from the body's computed colour. */
const isDark = (page: Page) =>
	page.evaluate(() => {
		const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number);
		return r + g + b < 3 * 128;
	});

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('theme'));

test('on a first visit the choice reads Automatinė and the page follows the system', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('');
	await expect(choiceButton(page)).toHaveAttribute('aria-label', 'Tema: Automatinė');
	expect(await isDark(page)).toBe(true);
	await choiceButton(page).click();
	await expect(menu(page).getByRole('button', { name: 'Automatinė' })).toHaveAttribute('aria-pressed', 'true');
});

test('Tamsi turns the page dark, saves theme=dark, shows the moon and closes the list', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('zodynas/adjective/aiskus.html');
	expect(await isDark(page)).toBe(false);
	await choose(page, 'Tamsi');
	expect(await isDark(page)).toBe(true);
	expect(await saved(page)).toBe('dark');
	await expect(choiceButton(page)).toHaveAttribute('aria-label', 'Tema: Tamsi');
	await expect(choiceButton(page).locator('path[d^="M20 14.5"]')).toHaveCount(1);
	await expect(menu(page).locator('.menu-theme')).not.toHaveAttribute('open');
	await expect(choiceButton(page)).toBeFocused();
});

test('the choice carries from an entry page to the deck view of the practice app', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('zodynas/adjective/aiskus.html');
	await choose(page, 'Tamsi');
	await page.goto('practice/#/decks');
	expect(await isDark(page)).toBe(true);
	await expect(choiceButton(page)).toHaveAttribute('aria-label', 'Tema: Tamsi');
});

test('Automatinė removes the key and follows a change of the system without a reload', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('');
	await choose(page, 'Tamsi');
	await choose(page, 'Automatinė');
	expect(await saved(page)).toBeNull();
	expect(await isDark(page)).toBe(false);
	await page.emulateMedia({ colorScheme: 'dark' });
	expect(await isDark(page)).toBe(true);
});

test('Šviesi under a dark system stays light', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('practice/');
	await choose(page, 'Šviesi');
	expect(await isDark(page)).toBe(false);
	await page.reload();
	expect(await isDark(page)).toBe(false);
	await expect(choiceButton(page)).toHaveAttribute('aria-label', 'Tema: Šviesi');
});

test('with local storage refused, a choice applies to the page and raises no error', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('Refused', 'SecurityError');
			}
		});
	});
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('zodynas/noun/gatve.html');
	await choose(page, 'Tamsi');
	expect(await isDark(page)).toBe(true);
	expect(errors).toEqual([]);
});

test('with theme=dark saved, the first frame is dark', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.goto('');
	await page.evaluate(() => localStorage.setItem('theme', 'dark'));
	await page.addInitScript(() => {
		document.addEventListener('DOMContentLoaded', () => {
			(window as unknown as { firstFrame: string }).firstFrame = getComputedStyle(document.body).backgroundColor;
		});
	});
	for (const path of ['', 'zodynas/verb/ryskinti.html', 'practice/']) {
		await page.goto(path);
		const first = await page.evaluate(() => (window as unknown as { firstFrame: string }).firstFrame);
		const [r, g, b] = first.match(/\d+/g)!.map(Number);
		expect(r + g + b, `${path}: ${first}`).toBeLessThan(3 * 128);
	}
});
