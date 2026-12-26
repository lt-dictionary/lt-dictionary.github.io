import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const KEY = 'practice-decks';
const DECKS = {
	version: 2,
	current: 'g1',
	decks: [
		{
			id: 'g1',
			name: 'Gatvė ir kt.',
			updatedAt: '2026-12-01',
			cards: [
				{
					key: 'noun/gatve#declension.plural.genitive',
					exercise: 'word-form',
					input: 'enter-answer',
					params: { entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'] },
					addedAt: '2026-12-01',
					results: []
				}
			]
		}
	]
};
const SESSION = '#/sentences/v1.1.3-7-10.xhul4y';
const HELD = 1000;

const heading = (page: Page) => page.locator('h1');
const form = (page: Page) => page.locator('#nustatymai');
const bar = (page: Page) => page.locator('#loading-bar');
const status = (page: Page) => page.locator('#loading-status');
const trail = (page: Page) => page.getByRole('navigation', { name: 'Naršymo kelias' }).getByRole('listitem');
const failure = (page: Page) => page.getByText('Puslapio įkelti nepavyko.');
const menuLink = async (page: Page, name: string) => {
	const menu = page.getByRole('navigation', { name: 'Svetainės meniu' });
	await menu.getByText('Pratybos', { exact: true }).click();
	await menu.getByRole('link', { name }).click();
};

/** Holds every request for `file` until the returned function is called. */
async function hold(page: Page, file: string): Promise<() => void> {
	let release = () => {};
	const released = new Promise<void>((resolve) => (release = resolve));
	await page.route(
		(url) => url.pathname.endsWith(file),
		async (route) => {
			await released;
			await route.continue();
		}
	);
	return release;
}

const storeDecks = (page: Page) => page.addInitScript(([key, value]) => localStorage.getItem(key) ?? localStorage.setItem(key, value), [KEY, JSON.stringify(DECKS)] as const);

/** Keeps, for every frame the page draws, the visible heading and whether the text about JavaScript shows. */
async function recordFrames(page: Page): Promise<() => Promise<{ headings: string[]; noScript: boolean }>> {
	await page.addInitScript(() => {
		const seen = { headings: [] as string[], noScript: false };
		Object.assign(window, { seen });
		const visible = (node: Element | null) => !!node && node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
		const look = () => {
			const h1 = document.querySelector('h1');
			if (h1 && visible(h1) && seen.headings[seen.headings.length - 1] !== h1.textContent) seen.headings.push(h1.textContent ?? '');
			if (visible(document.getElementById('no-script'))) seen.noScript = true;
			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	});
	return () => page.evaluate(() => (window as unknown as { seen: { headings: string[]; noScript: boolean } }).seen);
}

/** The page as a browser that cannot delay its first paint takes it. */
const withoutBlocking = (page: Page) =>
	page.route(
		(url) => url.pathname.endsWith('/practice/'),
		async (route) => {
			const response = await route.fetch();
			await route.fulfill({ response, body: (await response.text()).replace(/blocking="render"/g, '').replace("script.setAttribute('blocking','render');", '') });
		}
	);

test.describe('the first opening', () => {
	for (const browser of ['that delays its first paint', 'that cannot delay it']) {
		for (const [address, name] of [
			['#/decks', 'Kaladės'],
			['#/decks/g1', 'Gatvė ir kt.'],
			['./', 'Pratybos']
		]) {
			test(`in a browser ${browser}, ${address} shows no text about JavaScript and no other heading than ${name}`, async ({ page }) => {
				await storeDecks(page);
				if (browser === 'that cannot delay it') await withoutBlocking(page);
				const frames = await recordFrames(page);
				for (const file of ['decks.js', 'sentences.js']) {
					await page.route(
						(url) => url.pathname.endsWith(`/practice/${file}`),
						async (route) => {
							await new Promise((resolve) => setTimeout(resolve, HELD));
							await route.continue();
						}
					);
				}
				await page.goto(address);
				await expect(heading(page)).toHaveText(name);
				await expect(page.locator(name === 'Pratybos' ? '#nustatymai' : '#decks')).toBeVisible();
				expect(await frames()).toEqual({ headings: [name], noScript: false });
			});
		}
	}

	test('nothing is painted before the view has its script, where the browser can delay it', async ({ page }) => {
		const release = await hold(page, '/practice/decks.js');
		await page.goto('#/decks', { waitUntil: 'commit' });
		await expect(page.locator('main')).toBeAttached();
		await page.waitForTimeout(400);
		const paints = () => page.evaluate(() => performance.getEntriesByType('paint').length);
		expect(await paints()).toBe(0);
		release();
		await expect(page.locator('#decks')).toBeVisible();
		await expect.poll(paints).toBeGreaterThan(0);
	});

	test('elsewhere the menu and the bar show meanwhile', async ({ page }) => {
		await withoutBlocking(page);
		const release = await hold(page, '/practice/decks.js');
		await page.goto('#/decks', { waitUntil: 'commit' });
		await expect(bar(page)).toBeVisible();
		await expect(page.getByRole('navigation', { name: 'Svetainės meniu' })).toBeVisible();
		await expect(heading(page)).toBeHidden();
		await expect(page.locator('main p.links:visible')).toHaveCount(0);
		release();
		await expect(heading(page)).toHaveText('Kaladės');
		await expect(heading(page)).toBeVisible();
		await expect(bar(page)).toBeHidden();
	});

	test('a session shows its heading, its trail and the bar until its data has come', async ({ page }) => {
		const release = await hold(page, '/data/links.json');
		await page.goto(SESSION);
		await expect(bar(page)).toBeVisible();
		await expect(heading(page)).toBeVisible();
		await expect(trail(page)).toHaveText(['Pradžia', 'Pratybos']);
		await expect(form(page)).toBeHidden();
		release();
		await expect(page.getByRole('textbox')).toBeFocused();
		await expect(bar(page)).toBeHidden();
	});
});

test.describe('moving between the views', () => {
	/** Fails the check when the page is loaded anew. */
	const watchReloads = (page: Page) => {
		const documents: string[] = [];
		page.on('request', (request) => {
			if (request.resourceType() === 'document') documents.push(request.url());
		});
		return documents;
	};

	test('the form stays until the decks are ready, and going back shows it again', async ({ page }) => {
		await storeDecks(page);
		const release = await hold(page, '/practice/decks.js');
		await page.goto('./');
		await expect(form(page)).toBeVisible();
		const title = await page.title();
		const documents = watchReloads(page);
		await page.locator('#sentences').getByRole('link', { name: 'Kaladės' }).click();
		await expect(bar(page)).toBeVisible();
		await expect(form(page)).toBeVisible();
		await expect(heading(page)).toHaveText('Pratybos');
		await expect(trail(page)).toHaveText(['Pradžia', 'Pratybos']);
		release();
		await expect(page.locator('article.deck-item')).toHaveCount(1);
		await expect(form(page)).toBeHidden();
		await expect(heading(page)).toHaveText('Kaladės');
		await expect(heading(page)).toBeFocused();
		await expect(trail(page)).toHaveText(['Pradžia', 'Kaladės']);
		await expect(page).toHaveTitle('Kaladės – lt-dictionary');
		expect(await page.evaluate(() => scrollY)).toBe(0);

		await page.goBack();
		await expect(form(page)).toBeVisible();
		await expect(page.locator('#deck-view')).toBeHidden();
		await expect(heading(page)).toHaveText('Pratybos');
		await expect(trail(page)).toHaveText(['Pradžia', 'Pratybos']);
		await expect(page).toHaveTitle(title);
		expect(documents).toEqual([]);
	});

	test('a card left through the menu can be continued', async ({ page }) => {
		await storeDecks(page);
		await page.goto('#/decks/g1');
		await page.getByRole('button', { name: /^Pradėti/ }).click();
		await expect(page.locator('p.exercise')).toBeVisible();
		const documents = watchReloads(page);
		await menuLink(page, 'Sakinių pratybos');
		await expect(form(page)).toBeVisible();
		await expect(page).toHaveURL(/\/practice\/$/);
		await expect(heading(page)).toBeFocused();
		await page.goBack();
		await expect(heading(page)).toHaveText('Gatvė ir kt.');
		await expect(page.getByRole('button', { name: 'Tęsti' })).toBeVisible();
		expect(documents).toEqual([]);
	});

	test('going back before the decks came leaves the form', async ({ page }) => {
		const release = await hold(page, '/practice/decks.js');
		await page.goto('./');
		await page.locator('#sentences').getByRole('link', { name: 'Kaladės' }).click();
		await expect(bar(page)).toBeVisible();
		await page.goBack();
		await expect(bar(page)).toBeHidden();
		const arrived = page.waitForEvent('requestfinished', (request) => request.url().includes('/practice/decks.js'));
		release();
		await arrived;
		await page.waitForFunction(() => 'decks' in ((window as unknown as { practiceViews: object }).practiceViews ?? {}));
		await expect(form(page)).toBeVisible();
		await expect(page.locator('#deck-view')).toBeHidden();
		await expect(heading(page)).toHaveText('Pratybos');
	});

	test('an address changed the moment the deck list is drawn is followed', async ({ page }) => {
		await storeDecks(page);
		await page.goto('./');
		await page.evaluate(() => {
			// Runs after the list is in the page and before it is painted.
			new MutationObserver((_, observer) => {
				observer.disconnect();
				location.hash = '#/decks/g1';
			}).observe(document.getElementById('deck-page')!, { childList: true });
			location.hash = '#/decks';
		});
		await expect(heading(page)).toHaveText('Gatvė ir kt.');
		await expect(page.locator('.cards')).toBeVisible();
	});

	test('the form returns as it is built after the decks', async ({ page }) => {
		await page.goto('./');
		await page.getByRole('radio', { name: '20' }).check();
		await page.locator('#sentences').getByRole('link', { name: 'Kaladės' }).click();
		await expect(heading(page)).toHaveText('Kaladės');
		await page.goBack();
		await expect(page.getByRole('radio', { name: '10' })).toBeChecked();
	});
});

test.describe('a session', () => {
	test('replaces the form once its data has come', async ({ page }) => {
		const release = await hold(page, '/data/links.json');
		await page.goto('./');
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(bar(page)).toBeVisible();
		await expect(form(page)).toBeVisible();
		release();
		await expect(page.locator('.session h2')).toHaveText('1 iš 10');
		await expect(form(page)).toBeHidden();
		await expect(page.getByRole('textbox')).toBeFocused();
	});

	test('whose data cannot be fetched leaves the form with a message', async ({ page }) => {
		await page.route('**/data/links.json', (route) => route.abort());
		await page.goto('./');
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page.getByText('Pratybų duomenų įkelti nepavyko. Bandykite vėliau.')).toBeVisible();
		await expect(form(page)).toBeVisible();
		await expect(bar(page)).toBeHidden();
	});
});

test.describe('the loading bar', () => {
	/** Opens the form and leaves for the decks, whose script is held. */
	async function leaveForDecks(page: Page): Promise<() => void> {
		const release = await hold(page, '/practice/decks.js');
		await page.goto('./');
		await expect(form(page)).toBeVisible();
		await page.locator('#sentences').getByRole('link', { name: 'Kaladės' }).click();
		return release;
	}

	test('runs along the top edge and moves neither the menu nor the heading, and is announced', async ({ page }) => {
		await page.goto('./');
		await expect(form(page)).toBeVisible();
		await expect(status(page)).toBeEmpty();
		const places = async () => [await page.locator('.site-header').boundingBox(), await heading(page).boundingBox()];
		const before = await places();
		const release = await hold(page, '/practice/decks.js');
		await page.evaluate(() => (location.hash = '#/decks'));
		await expect(status(page)).toHaveText('Įkeliama…');
		const box = (await bar(page).boundingBox())!;
		expect(box).toMatchObject({ x: 0, y: 0, height: 3 });
		expect(box.width).toBeGreaterThan(0);
		expect(await places()).toEqual(before);
		release();
		await expect(heading(page)).toHaveText('Kaladės');
		await expect(bar(page)).toBeHidden();
		await expect(status(page)).toBeEmpty();
	});

	test('has no width in its first 150 ms, so a fast load shows none', async ({ page }) => {
		const release = await leaveForDecks(page);
		await expect(bar(page)).toBeVisible();
		const widthAt = (time: number) =>
			bar(page).evaluate((node, at) => {
				const [animation] = node.getAnimations();
				animation.pause();
				animation.currentTime = at;
				return node.getBoundingClientRect().width;
			}, time);
		expect(await widthAt(149)).toBe(0);
		expect(await widthAt(400)).toBeGreaterThan(0);
		release();
	});

	test('grows, and with reduced motion is still and as wide as the window', async ({ page }) => {
		const width = () => bar(page).evaluate((node) => node.getBoundingClientRect().width / innerWidth);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		const release = await leaveForDecks(page);
		await expect(status(page)).toHaveText('Įkeliama…');
		const first = await width();
		await expect.poll(width).toBeGreaterThan(first);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await expect.poll(width).toBe(1);
		release();
	});

	for (const colorScheme of ['light', 'dark'] as const) {
		test(`leaves the page without WCAG 2.2 AA violations in the ${colorScheme} scheme`, async ({ page }) => {
			await page.emulateMedia({ colorScheme });
			const release = await leaveForDecks(page);
			await expect(status(page)).toHaveText('Įkeliama…');
			const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
			expect(violations.map((v) => v.id)).toEqual([]);
			release();
		});
	}
});

test.describe('a script that cannot be loaded', () => {
	const failing = (page: Page, file: string) => page.route((url) => url.pathname.endsWith(`/practice/${file}`), (route) => route.abort());

	for (const [file, address, shown] of [
		['start.js', './', '#nustatymai'],
		['start.js', '#/decks', '#decks'],
		['sentences.js', './', '#nustatymai'],
		['decks.js', '#/decks', '#decks']
	]) {
		test(`${file} at ${address}: the page says so, and trying again opens the same address`, async ({ page }) => {
			await failing(page, file);
			await page.goto(address);
			const url = page.url();
			await expect(failure(page)).toBeVisible();
			await expect(page.getByRole('alert').filter({ hasText: 'Puslapio įkelti nepavyko.' })).toBeVisible();
			await expect(bar(page)).toBeHidden();
			await expect(page.getByText('Pratyboms ir kaladėms reikia JavaScript.')).toBeHidden();
			await page.unrouteAll();
			await page.getByRole('button', { name: 'Bandyti dar kartą' }).click();
			await expect(page.locator(shown)).toBeVisible();
			await expect(failure(page)).toBeHidden();
			expect(page.url()).toBe(url);
		});
	}

	test('decks.js when coming from the form: the text takes its place, and the form comes back', async ({ page }) => {
		await failing(page, 'decks.js');
		await page.goto('./');
		await page.locator('#sentences').getByRole('link', { name: 'Kaladės' }).click();
		await expect(failure(page)).toBeVisible();
		await expect(form(page)).toBeHidden();
		await expect(bar(page)).toBeHidden();
		await page.goBack();
		await expect(form(page)).toBeVisible();
		await expect(failure(page)).toBeHidden();
		await page.goForward();
		await expect(failure(page)).toBeVisible();
		await page.unrouteAll();
		await page.getByRole('button', { name: 'Bandyti dar kartą' }).click();
		await expect(heading(page)).toHaveText('Kaladės');
		await expect(page).toHaveURL(/\/practice\/#\/decks$/);
	});

	test('start.js: the menu still leads to the other view', async ({ page }) => {
		await failing(page, 'start.js');
		await page.goto('./');
		await expect(failure(page)).toBeVisible();
		await page.unrouteAll();
		await menuLink(page, 'Kaladės');
		await expect(heading(page)).toHaveText('Kaladės');
		await expect(heading(page)).toBeVisible();
	});
});
