import { type Browser, expect, type Page, test } from '@playwright/test';

const SESSION = 'v1.1.3-7-10.xhul4y';
const SHORT = 'v1.1.3-7-5.k9z2';

/** A session over važiuoti alone. The site published from the repository and a local build list different verbs in release 1. */
async function vaziuotiOnly(page: Page): Promise<string> {
	const { verbs } = (await (await page.request.get('data/1/index.json')).json()) as { verbs: { slug: string }[] };
	return `v1.1.3-${(1 << verbs.findIndex((verb) => verb.slug === 'vaziuoti')).toString(16)}-5.1`;
}

const exerciseText = (page: Page) => page.locator('p.exercise').innerText();

/** Checks the open exercise with `answer` and returns the right answer the page shows. */
async function answer(page: Page, given: string): Promise<string> {
	await page.getByRole('textbox').fill(given);
	await page.getByRole('button', { name: 'Tikrinti' }).click();
	return page.locator('.result .answer').innerText();
}

const next = (page: Page) => page.locator('button.next').click();

async function freshPage(browser: Browser, id: string): Promise<Page> {
	const context = await browser.newContext();
	const page = await context.newPage();
	await page.goto(`#/sentences/${id}`);
	await expect(page.locator('p.exercise')).toBeVisible();
	return page;
}

test.describe('the breadcrumb trail', () => {
	const trail = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Naršymo kelias' });

	test('reads Pradžia / Pratybos on the form and during a session, and Pradžia opens the home page', async ({ page, baseURL }) => {
		await page.goto('./');
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Pratybos']);
		await expect(trail(page).locator('[aria-current="page"]')).toHaveText('Pratybos');
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page.locator('.session h2')).toHaveText('1 iš 10');
		await expect(trail(page).getByRole('listitem')).toHaveText(['Pradžia', 'Pratybos']);
		await trail(page).getByRole('link', { name: 'Pradžia' }).click();
		await expect(page).toHaveURL(new URL('/', baseURL).href);
	});

	test('the foot links to Kaladės and neither to Pradžia nor to the former index of the dictionary', async ({ page }) => {
		await page.goto('./');
		const links = page.locator('main p.links:visible a');
		await expect(links).toHaveText(['Kaladės']);
	});
});

test.describe('the setup form', () => {
	test('submitted unchanged, it opens a session of 10 exercises over all verbs and both types', async ({ page }) => {
		await page.goto('./');
		await expect(page.getByRole('checkbox')).toHaveCount(7);
		for (const box of await page.getByRole('checkbox').all()) await expect(box).toBeChecked();
		await expect(page.getByRole('radio', { name: '10' })).toBeChecked();
		await expect(page.getByText('važiúoti', { exact: true })).toBeVisible();
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page).toHaveURL(/#\/sentences\/v1\.[1-9][0-9]*\.3-1f-10\.[0-9a-z]{1,7}$/);
		await expect(page.locator('.session h2')).toHaveText('1 iš 10');
		expect(new URL(page.url()).hash.length - '#/sentences/'.length).toBeLessThanOrEqual(30);
	});

	test('with no verb checked it says so and opens nothing', async ({ page }) => {
		await page.goto('./');
		for (const box of await page.locator('input[name="veiksmazodis"]').all()) await box.uncheck();
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page.getByRole('alert')).toHaveText('Pasirinkite bent vieną veiksmažodį.');
		expect(new URL(page.url()).hash).toBe('');
	});

	test('with no type checked it says so', async ({ page }) => {
		await page.goto('./');
		for (const box of await page.locator('input[name="tipas"]').all()) await box.uncheck();
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page.getByRole('alert')).toHaveText('Pasirinkite bent vieną pratimo tipą.');
	});

	const checkedOf = (page: Page, name: string) => page.locator(`input[name="${name}"]`).evaluateAll((boxes) => boxes.map((box) => (box as HTMLInputElement).checked));

	test('a Shift-click unchecks every verb from eĩti to važiúoti', async ({ page }) => {
		await page.goto('./');
		const verbs = page.locator('input[name="veiksmazodis"]');
		await verbs.nth(0).click();
		await verbs.last().click({ modifiers: ['Shift'] });
		expect(await checkedOf(page, 'veiksmazodis')).toEqual([false, false, false, false, false]);
		await page.getByRole('button', { name: 'Pradėti' }).click();
		await expect(page.getByRole('alert')).toHaveText('Pasirinkite bent vieną veiksmažodį.');
	});

	test('a Shift-click among the verbs does not reach the exercise types', async ({ page }) => {
		await page.goto('./');
		await page.locator('input[name="tipas"]').nth(1).click();
		await page.locator('input[name="veiksmazodis"]').last().click({ modifiers: ['Shift'] });
		expect(await checkedOf(page, 'veiksmazodis')).toEqual([true, true, true, true, false]);
		expect(await checkedOf(page, 'tipas')).toEqual([true, false]);
	});
});

test.describe('a session', () => {
	test('a wrong answer is said to be wrong, with the right answer and the next exercise', async ({ page }) => {
		await page.goto(`#/sentences/${SESSION}`);
		await expect(page.locator('.session h2')).toHaveText('1 iš 10');
		const right = await answer(page, 'x');
		await expect(page.locator('.result')).toContainText('Neteisingai.');
		expect(right.length).toBeGreaterThan(1);
		await next(page);
		await expect(page.locator('.session h2')).toHaveText('2 iš 10');
	});

	test('the right answer typed without stress marks is said to be right', async ({ browser }) => {
		const first = await freshPage(browser, SESSION);
		const right = await answer(first, 'x');
		const second = await freshPage(browser, SESSION);
		await answer(second, right.normalize('NFD').replace(/[̀́̃]/g, '').normalize('NFC'));
		await expect(second.locator('.result')).toContainText('Teisingai!');
	});

	test('the words of the right answer link to their dictionary pages', async ({ page }) => {
		await page.goto(`#/sentences/${SESSION}`);
		await answer(page, 'x');
		const link = page.locator('.result .answer a').first();
		await expect(link).toHaveAttribute('href', /^\.\.\/zodynas\/[a-z]+\/[a-z-]+\.html$/);
		const href = (await link.getAttribute('href'))!;
		const target = new URL(href, page.url()).href;
		await link.click();
		await expect(page).toHaveURL(target);
		await expect(page.locator('section[data-word]')).toHaveAttribute('data-word', href.replace(/^\.\.\/zodynas\/|\.html$/g, ''));
	});

	test('two browser profiles show the same exercises in the same order', async ({ browser }) => {
		const one = await freshPage(browser, SESSION);
		const two = await freshPage(browser, SESSION);
		for (let k = 0; k < 3; k++) {
			expect(await exerciseText(two)).toBe(await exerciseText(one));
			for (const page of [one, two]) {
				await answer(page, 'x');
				await next(page);
			}
		}
	});

	test('the score counts the right answers, and starting again clears the progress', async ({ page }) => {
		await page.goto(`#/sentences/${SHORT}`);
		const rights: string[] = [];
		for (let k = 0; k < 5; k++) {
			rights.push(await answer(page, 'x'));
			await next(page);
		}
		await expect(page.locator('.score')).toHaveText('Teisingai atsakyta: 0 iš 5');
		await expect(page.getByRole('link', { name: 'Kitos pratybos' })).toHaveAttribute('href', './');
		await page.getByRole('link', { name: 'Pradėti iš naujo' }).click();
		await expect(page.locator('.session h2')).toHaveText('1 iš 5');
		for (let k = 0; k < 5; k++) {
			await answer(page, k < 3 ? rights[k] : 'x');
			await next(page);
		}
		await expect(page.locator('.score')).toHaveText('Teisingai atsakyta: 3 iš 5');
	});

	test('reopening the link resumes at the first exercise not yet checked', async ({ page }) => {
		await page.goto(`#/sentences/${SESSION}`);
		for (let k = 0; k < 4; k++) {
			await answer(page, 'x');
			await next(page);
		}
		await page.reload();
		await expect(page.locator('.session h2')).toHaveText('5 iš 10');
	});

	test('without local storage the session runs, and reopening it starts from the first exercise', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(window, 'localStorage', {
				get() {
					throw new Error('blocked');
				}
			});
		});
		await page.goto(`#/sentences/${SESSION}`);
		await answer(page, 'x');
		await next(page);
		await expect(page.locator('.session h2')).toHaveText('2 iš 10');
		await page.reload();
		await expect(page.locator('.session h2')).toHaveText('1 iš 10');
	});

	test('a session over one verb fetches its release index, its sentence file and the links file only', async ({ page }) => {
		const session = await vaziuotiOnly(page);
		const data: string[] = [];
		page.on('request', (request) => {
			const path = new URL(request.url()).pathname;
			if (path.includes('/data/')) data.push(path.slice(path.indexOf('/data/') + 1));
		});
		await page.goto(`#/sentences/${session}`);
		await expect(page.locator('p.exercise')).toBeVisible();
		await answer(page, 'x');
		await next(page);
		await expect(page.locator('.session h2')).toHaveText('2 iš 5');
		expect(data.sort()).toEqual(['data/1/index.json', 'data/1/verb/vaziuoti.json', 'data/links.json']);
	});

	test('the form fetches no data file', async ({ page }) => {
		const data: string[] = [];
		page.on('request', (request) => {
			if (new URL(request.url()).pathname.includes('/data/')) data.push(request.url());
		});
		await page.goto('./');
		await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
		expect(data).toEqual([]);
	});
});

test.describe('links the app cannot open', () => {
	for (const [name, id] of [
		['an unknown release', 'v1.999.3-7-10.a1b2c3'],
		['a later version', 'v2.1.3-7-10.xhul4y'],
		['a verb the release lacks', 'v1.1.3-f0-10.xhul4y'],
		['text that is no id', 'labas']
	]) {
		test(`${name} shows the form with a message`, async ({ page }) => {
			await page.goto(`#/sentences/${id}`);
			await expect(page.locator('#pranesimas')).toHaveText('Šios pratybų nuorodos atidaryti negalima. Pasirinkite naujas pratybas.');
			await expect(page.getByRole('button', { name: 'Pradėti' })).toBeVisible();
		});
	}
});

test.describe('with the keyboard', () => {
	test('Enter checks the answer, the result is announced and focus moves to the next exercise', async ({ page }) => {
		await page.goto(`#/sentences/${SESSION}`);
		await expect(page.getByRole('textbox')).toBeFocused();
		await page.keyboard.type('x');
		await page.keyboard.press('Enter');
		await expect(page.getByRole('status').filter({ hasText: 'Neteisingai.' })).toBeVisible();
		await expect(page.locator('button.next')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.locator('.session h2')).toHaveText('2 iš 10');
	});
});

test.describe('with JavaScript turned off', () => {
	test.use({ javaScriptEnabled: false });

	test('the page says that the exercises and decks need JavaScript and links to the builder pages, with no form', async ({ page }) => {
		await page.goto('./');
		await expect(page.locator('h1')).toHaveText('Pratybos');
		await expect(page.getByText('Pratyboms ir kaladėms reikia JavaScript.')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Sakinių konstruktorius' })).toHaveAttribute('href', '../zodynas/sakiniai/');
		await expect(page.getByRole('button')).toHaveCount(0);
		await expect(page.getByRole('checkbox')).toHaveCount(0);
	});
});

test.describe('at a viewport 320 CSS pixels wide', () => {
	test.use({ viewport: { width: 320, height: 568 } });

	for (const [name, path] of [
		['the form', './'],
		['an exercise', `#/sentences/${SESSION}`]
	]) {
		test(`${name} does not scroll sideways`, async ({ page }) => {
			await page.goto(path);
			await expect(page.locator('h1')).toBeVisible();
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}
});
