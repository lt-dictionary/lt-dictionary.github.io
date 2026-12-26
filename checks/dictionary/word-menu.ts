import type { Page } from '@playwright/test';

export const menuButton = (page: Page) => page.getByRole('button', { name: 'Kirčiai ir pratybos' });
export const panel = (page: Page) => page.locator('.word-menu-panel');
export const stressSwitch = (page: Page) => panel(page).getByRole('checkbox', { name: 'Rodyti kirčius' });

export async function openMenu(page: Page): Promise<void> {
	if ((await menuButton(page).getAttribute('aria-expanded')) !== 'true') await menuButton(page).click();
}

/** Opens the menu of a word and presses one of its actions. */
export async function act(page: Page, name: string): Promise<void> {
	await openMenu(page);
	await panel(page).getByRole('button', { name, exact: true }).click();
}

/** Has every page opened from now on start with its stress marks shown, as for a reader who switched them on. */
export const showStress = (page: Page) =>
	page.addInitScript(() => {
		try {
			localStorage.setItem('stress-marks', 'on');
		} catch {
			// The check blocks the storage.
		}
	});
