/**
 * The folder comes from the browser's own storage, since a check cannot press in the window that chooses a real
 * one: it can be written and kept in IndexedDB like a real one, but asks for no permission, so that is acted.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import type { StoredCard } from '../../shared/decks/cards';
import { ABATIJA, ACC_PL, automatic, DAT_SG, deck, deckAction, deckItem, GEN_PL, grade, KEY, openWith, overflow, pass, start, state, stored, type Stored, VAZIUOJA, WCAG_22_AA, write } from './deck-steps';

const NOON = new Date('2026-12-30T12:00:00Z');
const NEXT_NOON = new Date('2026-12-31T12:00:00Z');
const TODAY = 'kalades-2026-12-30.json';
const TWO = state('g1', [deck('g1', 'Gatvė ir kt.', '2026-12-01', [GEN_PL, ACC_PL]), deck('v1', 'Veiksmažodžiai', '2026-12-02', [VAZIUOJA])]);
const OFFER = 'Kaladžių kopijas naršyklė gali pati rašyti į jūsų kompiuterio aplanką. Sukurkite joms atskirą aplanką.';
const WRITING = 'Kaladžių kopijos rašomos į aplanką „kalades“. Paskutinė kopija: 2026-12-30.';
const BLOCKED = 'Naršyklė neleidžia rašyti į aplanką „kalades“. Paskutinė kopija: 2026-12-30.';
const FAILED = 'Kopijos įrašyti į aplanką „kalades“ nepavyko. Paskutinė kopija: 2026-12-30.';

type Acted = Window & { folderName?: string; refusals?: string[]; pressed?: string[] };
/** Kept over reloads: what the browser says of the permission, and what the learner answers when it asks. */
const PERMISSION = 'check-permission';
const ANSWER = 'check-answer';

test.beforeEach(async ({ context }) => {
	await context.clock.install({ time: NOON });
	await context.addInitScript(
		([permission, answer]) => {
			const acted = window as Acted;
			acted.pressed = [];
			window.showDirectoryPicker = async (options) => {
				acted.pressed!.push(JSON.stringify(options));
				if (acted.folderName === '') throw new DOMException('The user aborted a request.', 'AbortError');
				return (await navigator.storage.getDirectory()).getDirectoryHandle(acted.folderName ?? 'kalades', { create: true });
			};
			FileSystemDirectoryHandle.prototype.queryPermission = async () => (localStorage.getItem(permission) ?? 'granted') as PermissionState;
			FileSystemDirectoryHandle.prototype.requestPermission = async () => {
				acted.pressed!.push('permission');
				localStorage.setItem(permission, localStorage.getItem(answer) ?? 'granted');
				return localStorage.getItem(permission) as PermissionState;
			};
		},
		[PERMISSION, ANSWER]
	);
});

const block = (page: Page) => page.locator('.deck-copies');
const text = (page: Page) => block(page).locator('p').first();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choose = (page: Page) => button(page, 'Rinktis aplanką').click();
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Įkelti kalades iš aplanko?' });
const inDialog = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true });
const said = (page: Page, words: string) => expect(page.locator('#message')).toContainText(words);
const pressed = (page: Page) => page.evaluate(() => (window as Acted).pressed!);

/** Every file of the folder, name to text. Under the lock of the copies: while the browser puts a new file in the place of the old one, there is none. */
const files = (page: Page, folder = 'kalades') =>
	page.evaluate(
		(name) =>
			navigator.locks.request('practice-copies', async () => {
				const handle = await (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true });
				const found: Record<string, string> = {};
				for await (const entry of (handle as unknown as { values: () => AsyncIterable<FileSystemFileHandle> }).values()) found[entry.name] = await (await entry.getFile()).text();
				return found;
			}),
		folder
	);
const put = (page: Page, all: Record<string, string>) =>
	page.evaluate(async (given) => {
		const handle = await (await navigator.storage.getDirectory()).getDirectoryHandle('kalades', { create: true });
		for (const [name, content] of Object.entries(given)) {
			const stream = await (await handle.getFileHandle(name, { create: true })).createWritable();
			await stream.write(content);
			await stream.close();
		}
	}, all);
const copyOf = (decks: Stored, savedAt: string) => JSON.stringify({ version: decks.version, savedAt, current: decks.current, decks: decks.decks });
const copied = async (page: Page, name = TODAY) => JSON.parse((await files(page))[name] ?? 'null') as Stored | null;
/** Three seconds pass, and the copy is waited for. */
async function wait(page: Page): Promise<void> {
	await page.clock.fastForward(3000);
}
async function chosenFolder(page: Page, decks = TWO): Promise<void> {
	await openWith(page, decks);
	await choose(page);
	await expect(button(page, 'Neberašyti')).toBeVisible();
}
async function remove(page: Page, name: string): Promise<void> {
	await deckAction(deckItem(page, name), 'Ištrinti');
	await page.getByRole('group', { name: `Ištrinti kaladę „${name}“` }).getByRole('button', { name: 'Ištrinti', exact: true }).click();
	await expect(deckItem(page, name)).toHaveCount(0);
}
const hide = (page: Page) =>
	page.evaluate(() => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
		document.dispatchEvent(new Event('visibilitychange'));
	});

test.describe('choosing a folder', () => {
	test('the first copy holds every deck; the page names the folder and the day, and nothing is sent', async ({ page }) => {
		await openWith(page, TWO);
		await expect(text(page)).toHaveText(OFFER);
		await expect(page.locator('.deck-files > p')).toHaveText('Į failą dar nesaugota.');
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		await choose(page);
		await expect(text(page)).toHaveText(WRITING);
		await expect(button(page, 'Neberašyti')).toBeFocused();
		await expect(button(page, 'Rinktis aplanką')).toHaveCount(0);
		await expect(page.locator('.deck-files > p')).toHaveCount(0);
		expect(await files(page)).toEqual({ [TODAY]: copyOf(TWO, '2026-12-30') });
		expect((await pressed(page)).map((options) => JSON.parse(options))).toEqual([{ id: 'practice-decks', mode: 'readwrite', startIn: 'documents' }]);
		expect(requests).toEqual([]);
	});

	test('after a reload the folder is found again, and a change is written without a press', async ({ page }) => {
		await chosenFolder(page);
		await page.reload();
		await expect(text(page)).toHaveText(WRITING);
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await expect.poll(async () => (await copied(page))!.decks.length).toBe(3);
		expect(await pressed(page)).toEqual([]);
	});

	test('cancelled: the page is as before', async ({ page }) => {
		await openWith(page, TWO);
		await page.evaluate(() => void ((window as Acted).folderName = ''));
		await choose(page);
		await expect(text(page)).toHaveText(OFFER);
		await expect(button(page, 'Rinktis aplanką')).toBeFocused();
		await expect(page.locator('#message')).toBeEmpty();
	});

	test('a browser window that fails otherwise is not passed over in silence', async ({ page }) => {
		await openWith(page, TWO);
		await page.evaluate(() => void (window.showDirectoryPicker = () => Promise.reject(new DOMException('', 'SecurityError'))));
		await choose(page);
		await said(page, 'Šio aplanko naudoti nepavyko.');
	});

	test('no deck yet: nothing about copies until the first deck', async ({ page }) => {
		await openWith(page, null);
		await expect(button(page, 'Nauja kaladė')).toBeVisible();
		await expect(block(page)).toHaveCount(0);
		await button(page, 'Nauja kaladė').click();
		await expect(text(page)).toHaveText(OFFER);
		await choose(page);
		await expect(text(page)).toHaveText(WRITING);
		expect((await copied(page))!.decks).toHaveLength(1);
	});

	test('the only deck deleted: the folder is still named, the next deck is copied, and ending without a deck leaves the focus on the heading', async ({ page }) => {
		await chosenFolder(page, state('g1', [TWO.decks[0]]));
		await remove(page, 'Gatvė ir kt.');
		await expect(text(page)).toHaveText(WRITING);
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await expect.poll(async () => (await copied(page))!.decks[0].id).not.toBe('g1');
		await page.locator('article.deck-item').getByRole('button', { name: /veiksmai$/ }).click();
		await button(page, 'Ištrinti').click();
		await expect(page.locator('article.deck-item')).toHaveCount(0);
		await button(page, 'Neberašyti').click();
		await expect(block(page)).toHaveCount(0);
		await expect(page.locator('h1')).toBeFocused();
	});
});

test.describe('a browser that cannot keep or write a folder', () => {
	const works = async (page: Page) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		await openWith(page, TWO);
		await expect(button(page, 'Išsaugoti į failą')).toBeVisible();
		await expect(button(page, 'Įkelti iš failo')).toBeVisible();
		await expect(block(page)).toHaveCount(0);
		await button(page, 'Nauja kaladė').click();
		await expect(page.locator('article.deck-item')).toHaveCount(3);
		await wait(page);
		await page.goto('#/decks/g1');
		await expect(page.getByRole('heading', { name: 'Gatvė ir kt.' })).toBeVisible();
		expect(errors).toEqual([]);
	};

	test('no window that chooses a folder, as in Firefox and Safari', async ({ page }) => {
		await page.addInitScript(() => {
			delete window.showDirectoryPicker;
			delete (Window.prototype as Window).showDirectoryPicker;
		});
		await works(page);
	});

	const refuse = () => {
		IDBFactory.prototype.open = () => {
			throw new DOMException('', 'SecurityError');
		};
	};

	test('no folder chosen: IndexedDB is not opened, since the list would wait for it', async ({ page }) => {
		await page.addInitScript(() => {
			const open = IDBFactory.prototype.open;
			IDBFactory.prototype.open = function (...given) {
				(window as Acted).pressed!.push('opened');
				return open.apply(this, given);
			};
		});
		await openWith(page, TWO);
		await expect(text(page)).toHaveText(OFFER);
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await page.waitForTimeout(300);
		expect(await pressed(page)).toEqual([]);
	});

	test('IndexedDB refuses to open: a folder cannot be taken, and the page says so', async ({ page }) => {
		await page.addInitScript(refuse);
		await openWith(page, TWO);
		await choose(page);
		await said(page, 'Šio aplanko naudoti nepavyko.');
		await expect(text(page)).toHaveText(OFFER);
		expect(await files(page)).toEqual({});
	});

	test('IndexedDB refuses to open a folder chosen before: the list works without the block', async ({ page }) => {
		await chosenFolder(page);
		await page.addInitScript(refuse);
		await page.reload();
		await expect(button(page, 'Įkelti iš failo')).toBeVisible();
		await expect(block(page)).toHaveCount(0);
		await button(page, 'Nauja kaladė').click();
		await expect(page.locator('article.deck-item')).toHaveCount(3);
	});

	test('IndexedDB does not answer in time: the list is drawn without the block, and nothing is pushed in later', async ({ page }) => {
		await chosenFolder(page);
		await page.addInitScript(() => {
			const open = IDBFactory.prototype.open;
			IDBFactory.prototype.open = function (...given) {
				const late = new EventTarget() as unknown as IDBOpenDBRequest;
				window.setTimeout(() => {
					const request = open.apply(this, given);
					request.addEventListener('success', (event) => {
						Object.defineProperty(late, 'result', { value: request.result });
						late.onsuccess?.(event);
					});
				}, 1000);
				return late;
			};
		});
		await page.reload();
		await expect(button(page, 'Įkelti iš failo')).toBeVisible();
		await page.clock.fastForward(2500);
		await page.waitForTimeout(300);
		await expect(block(page)).toHaveCount(0);
		await page.goto('#/decks/g1');
		await expect(page.getByRole('heading', { name: 'Gatvė ir kt.' })).toBeVisible();
		await page.goto('#/decks');
		await expect(text(page)).toHaveText(WRITING);
	});
});

test.describe('a copy after a change', () => {
	test('an answer in a session is in the copy within 10 seconds', async ({ page }) => {
		await chosenFolder(page);
		await page.goto('#/decks/g1');
		await start(page, { order: 'Kaip kaladėje' });
		await write(page, 'gatvių');
		await grade(page, 'Gerai').click();
		await expect(page.locator('p.exercise')).toBeVisible();
		expect((await copied(page))!.decks[0].cards[0].results).toEqual([]);
		await wait(page);
		await expect.poll(async () => (await copied(page))!.decks[0].cards[0]).toMatchObject({ results: [{ right: true, answeredAt: '2026-12-30' }], schedule: { step: 'second' } });
		expect(await copied(page)).toMatchObject(await stored(page));
	});

	test('answers every 2 seconds do not put the copy off', async ({ page }) => {
		const cards = Array.from({ length: 11 }, (_, i): StoredCard => ({ ...GEN_PL, key: `noun/gatve${i}#declension.plural.genitive` }));
		await chosenFolder(page, state('g1', [deck('g1', 'G', '2026-12-01', cards)]));
		await page.goto('#/decks/g1');
		await start(page, { order: 'Kaip kaladėje' });
		const answered = async () => (await copied(page))!.decks[0].cards.filter(({ results }) => results.length).length;
		for (let i = 0; i < 10; i++) {
			await write(page, 'gatvių');
			await pass(page);
			await page.clock.fastForward(2000);
			// Fewer than 10 seconds behind.
			await expect.poll(answered).toBeGreaterThanOrEqual(Math.max(0, i - 3));
		}
	});

	test('hiding the page writes at once', async ({ page }) => {
		await chosenFolder(page);
		await button(page, 'Nauja kaladė').click();
		await hide(page);
		await expect.poll(async () => (await copied(page))!.decks.length).toBe(3);
	});

	test('leaving the decks for the sentences writes at once', async ({ page }) => {
		await chosenFolder(page);
		await button(page, 'Nauja kaladė').click();
		await page.goto('#/sentences');
		await expect.poll(async () => (await copied(page))!.decks.length).toBe(3);
	});

	test('a card added on an entry page is copied when the deck list opens', async ({ page }) => {
		await chosenFolder(page, state('g1', [deck('g1', 'G', '2026-12-01', [])]));
		await page.goto('../zodynas/noun/gatve.html');
		await page.locator('.word-menu-button').click();
		await button(page, 'Pridėti į pratybas').click();
		await expect.poll(async () => (await stored(page)).decks[0].cards.length).toBeGreaterThan(0);
		expect((await copied(page))!.decks[0].cards).toEqual([]);
		await page.goto('#/decks');
		await expect.poll(async () => copied(page)).toMatchObject(await stored(page));
	});

	test('two tabs: the copy holds the answers given in the other one', async ({ page, context }) => {
		await chosenFolder(page);
		const tab = await context.newPage();
		await tab.goto('#/decks/g1');
		await start(tab, { order: 'Kaip kaladėje' });
		await write(tab, 'gatvių');
		await automatic(tab).click();
		await wait(page);
		const answers = async () => (await copied(page))!.decks[0].cards[0].results.length;
		await expect.poll(answers).toBe(1);
		await wait(tab);
		await tab.waitForTimeout(300);
		expect(await answers()).toBe(1);
		expect(Object.keys(await files(page))).toEqual([TODAY]);
	});

	test('a writing cut short leaves the whole copy, and the next opening writes the change', async ({ page }) => {
		await chosenFolder(page);
		await page.evaluate(() => {
			FileSystemWritableFileStream.prototype.close = () => {
				(window as unknown as { cut: boolean }).cut = true;
				return new Promise(() => undefined);
			};
		});
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await page.waitForFunction(() => (window as unknown as { cut?: boolean }).cut);
		const held = await page.evaluate(async (name) => (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('kalades')).getFileHandle(name)).getFile()).text(), TODAY);
		expect(held).toBe(copyOf(TWO, '2026-12-30'));
		await page.reload();
		await expect.poll(async () => (await copied(page))!.decks.length).toBe(3);
	});
});

test.describe('the days of the copies', () => {
	test('a day without a change makes no copy; a change makes one and leaves the day before', async ({ page }) => {
		await chosenFolder(page);
		await page.clock.setSystemTime(NEXT_NOON);
		await page.reload();
		await expect(text(page)).toHaveText(WRITING);
		await page.waitForTimeout(300);
		expect(Object.keys(await files(page))).toEqual([TODAY]);
		await page.clock.setSystemTime(NEXT_NOON);
		await remove(page, 'Veiksmažodžiai');
		await wait(page);
		await expect(text(page)).toHaveText('Kaladžių kopijos rašomos į aplanką „kalades“. Paskutinė kopija: 2026-12-31.');
		expect((await copied(page, 'kalades-2026-12-31.json'))!.decks).toHaveLength(1);
		const before = (await files(page))[TODAY];
		expect(before).toBe(copyOf(TWO, '2026-12-30'));

		const chooser = page.waitForEvent('filechooser');
		await button(page, 'Įkelti iš failo').click();
		await (await chooser).setFiles({ name: TODAY, mimeType: 'application/json', buffer: Buffer.from(before) });
		await page.getByRole('dialog').getByRole('button', { name: 'Įkelti', exact: true }).click();
		await expect(deckItem(page, 'Veiksmažodžiai')).toHaveCount(1);
		expect((await stored(page)).decks[1]).toEqual(TWO.decks[1]);
	});

	test('the last deck deleted: the copy stays', async ({ page }) => {
		await chosenFolder(page, state('g1', [TWO.decks[0]]));
		await remove(page, 'Gatvė ir kt.');
		await wait(page);
		await page.waitForTimeout(300);
		expect((await copied(page))!.decks).toHaveLength(1);
	});

	for (const [name, content] of [
		['unreadable', '{"version":'],
		['of a newer version', '{"version":3,"decks":[]}']
	] as const)
		test(`decks ${name}: the copy stays`, async ({ page }) => {
			await chosenFolder(page);
			await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, content] as const);
			await page.reload();
			await expect(page.locator('#message')).not.toBeEmpty();
			await page.waitForTimeout(300);
			expect(await files(page)).toEqual({ [TODAY]: copyOf(TWO, '2026-12-30') });
		});
});

test.describe('a folder that already holds copies', () => {
	const older = { 'kalades-2026-12-20.json': copyOf(state('v1', [TWO.decks[1]]), '2026-12-20') };
	const holding = async (page: Page, held: Record<string, string>, decks: Stored) => {
		await openWith(page, decks);
		await put(page, held);
		await choose(page);
	};

	const EMPTY = deck('e1', 'Tuščia', '2026-12-30', []);

	test('decks the browser lost come back, and the copies go on', async ({ page }) => {
		await holding(page, { ...older, 'kalades-2026-12-29.json': copyOf(TWO, '2026-12-29') }, state('e1', [EMPTY]));
		await expect(dialog(page)).toContainText('Kopija išsaugota 2026-12-29.');
		expect(await dialog(page).getByRole('listitem').allTextContents()).toEqual(['Gatvė ir kt.: nauja kaladė, 2 kortelės', 'Veiksmažodžiai: nauja kaladė, 1 kortelė']);
		await expect(dialog(page).getByRole('button')).toHaveText(['Įkelti', 'Neįkelti', 'Atšaukti']);
		await expect(dialog(page).locator('.btn-primary')).toHaveCount(1);
		await inDialog(page, 'Įkelti').click();
		await said(page, 'Kaladės įkeltos iš aplanko.');
		await expect(button(page, 'Neberašyti')).toBeFocused();
		expect((await stored(page)).decks).toEqual([EMPTY, ...TWO.decks]);
		await expect(text(page)).toHaveText(WRITING);
		expect((await copied(page))!.decks).toHaveLength(3);
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await expect.poll(async () => (await copied(page))!.decks.length).toBe(4);
	});

	test('not loading: the decks stay, and the copy of the day is replaced, as the window says', async ({ page }) => {
		const mine = state('a', [deck('a', 'Mano', '2026-12-30', [DAT_SG])]);
		await holding(page, { ...older, [TODAY]: copyOf(TWO, '2026-12-30') }, mine);
		await expect(dialog(page)).toContainText('Paspaudus „Neįkelti“, šios dienos kopija aplanke bus pakeista.');
		await inDialog(page, 'Neįkelti').click();
		await expect(text(page)).toHaveText(WRITING);
		await expect(button(page, 'Neberašyti')).toBeFocused();
		expect(await stored(page)).toEqual(mine);
		expect(await files(page)).toEqual({ ...older, [TODAY]: copyOf(mine, '2026-12-30') });
	});

	test('the window does not speak of replacing where nothing is replaced', async ({ page }) => {
		await holding(page, older, state('a', [deck('a', 'Mano', '2026-12-30', [DAT_SG])]));
		await expect(dialog(page)).toBeVisible();
		await expect(dialog(page)).not.toContainText('bus pakeista');
	});

	for (const [name, cancel] of [
		['Atšaukti', (page: Page) => inDialog(page, 'Atšaukti').click()],
		['Escape', (page: Page) => page.keyboard.press('Escape')],
		['a press outside', (page: Page) => page.mouse.click(5, 5)]
	] as const)
		test(`${name} leaves everything as it was`, async ({ page }) => {
			const mine = state('a', [deck('a', 'Mano', '2026-12-30', [DAT_SG])]);
			await holding(page, older, mine);
			await expect(dialog(page)).toBeVisible();
			await cancel(page);
			await expect(dialog(page)).toHaveCount(0);
			await expect(button(page, 'Rinktis aplanką')).toBeFocused();
			await button(page, 'Nauja kaladė').click();
			await wait(page);
			await page.waitForTimeout(300);
			expect(await files(page)).toEqual(older);
			await expect(text(page)).toHaveText(OFFER);
		});

	test('nothing new in it: no window, and the copies start', async ({ page }) => {
		await holding(page, older, TWO);
		await expect(text(page)).toHaveText(WRITING);
		await expect(dialog(page)).toHaveCount(0);
		expect(Object.keys(await files(page)).sort()).toEqual(['kalades-2026-12-20.json', TODAY]);
	});

	test('an unreadable latest copy gives way to the one before it', async ({ page }) => {
		await holding(page, { ...older, 'kalades-2026-12-29.json': '{"version":' }, state('e1', [EMPTY]));
		await expect(dialog(page)).toContainText('Kopija išsaugota 2026-12-20.');
	});

	test('a copy of a newer version: says so, and takes nothing', async ({ page }) => {
		const held = { ...older, 'kalades-2026-12-29.json': '{"version":3,"decks":[]}' };
		await holding(page, held, TWO);
		await said(page, 'Kopija aplanke išsaugota naujesne pratybų versija. Atnaujinkite puslapį.');
		await expect(text(page)).toHaveText(OFFER);
		expect(await files(page)).toEqual(held);
	});

	test('storage too full to load: the folder is not taken, so its copy is not replaced', async ({ page }) => {
		const held = { [TODAY]: copyOf(TWO, '2026-12-30') };
		await holding(page, held, state('a', [deck('a', 'Mano', '2026-12-30', [DAT_SG])]));
		await page.evaluate((key) => {
			const set = Storage.prototype.setItem;
			Storage.prototype.setItem = function (name: string, value: string) {
				if (name === key) throw new DOMException('full', 'QuotaExceededError');
				set.call(this, name, value);
			};
		}, KEY);
		await inDialog(page, 'Įkelti').click();
		await said(page, 'Kaladžių išsaugoti nepavyko.');
		await expect(text(page)).toHaveText(OFFER);
		expect(await files(page)).toEqual(held);
	});

	test('no place for its decks: the window offers to go on without them', async ({ page }) => {
		const ten = state('m0', Array.from({ length: 10 }, (_, i) => deck(`m${i}`, `Kaladė m${i}`, '2026-12-01', [])));
		await holding(page, older, ten);
		await expect(dialog(page).getByRole('button')).toHaveText(['Neįkelti', 'Atšaukti']);
	});
});

test.describe('the state of the copies', () => {
	const permission = (page: Page, value: string, answer = 'granted') =>
		page.evaluate(([keys, given]) => keys.forEach((key, i) => localStorage.setItem(key, given[i])), [
			[PERMISSION, ANSWER],
			[value, answer]
		] as const);
	const refuseWriting = (page: Page) =>
		page.evaluate(() => {
			FileSystemFileHandle.prototype.createWritable = () => Promise.reject(new DOMException('full', 'QuotaExceededError'));
		});

	test('permission wanted again: one press, and the copy is written', async ({ page }) => {
		await chosenFolder(page);
		await permission(page, 'prompt');
		await page.reload();
		await expect(text(page)).toHaveText(BLOCKED);
		await expect(page.locator('.deck-files > p')).toHaveText('Į failą dar nesaugota.');
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await page.waitForTimeout(300);
		expect((await copied(page))!.decks).toHaveLength(2);
		// The browser is never asked without a press.
		expect(await pressed(page)).toEqual([]);
		await button(page, 'Leisti rašyti').click();
		await expect(text(page)).toHaveText(WRITING);
		await expect(button(page, 'Neberašyti')).toBeFocused();
		expect((await copied(page))!.decks).toHaveLength(3);
	});

	test('permission refused: the page says so, still offers the button, and the decks work', async ({ page }) => {
		await chosenFolder(page);
		await permission(page, 'prompt', 'denied');
		await page.reload();
		await button(page, 'Leisti rašyti').click();
		await said(page, 'Naršyklė neleido rašyti į aplanką.');
		await expect(text(page)).toHaveText(BLOCKED);
		await expect(button(page, 'Leisti rašyti')).toBeFocused();
		await button(page, 'Nauja kaladė').click();
		await expect(page.locator('article.deck-item')).toHaveCount(3);
	});

	test('the folder deleted: the session goes on, and the list says so and takes another folder', async ({ page }) => {
		await chosenFolder(page);
		await page.goto('#/decks/g1');
		await start(page, { order: 'Kaip kaladėje' });
		await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('kalades', { recursive: true }));
		await write(page, 'gatvių');
		await automatic(page).click();
		await wait(page);
		await page.waitForTimeout(300);
		await expect(page.locator('p.exercise')).toBeVisible();
		await page.goto('#/decks');
		await expect(text(page)).toHaveText(FAILED);
		await page.evaluate(() => void ((window as Acted).folderName = 'kitas'));
		await button(page, 'Rinktis kitą aplanką').click();
		await expect(text(page)).toHaveText('Kaladžių kopijos rašomos į aplanką „kitas“. Paskutinė kopija: 2026-12-30.');
		await expect(button(page, 'Neberašyti')).toBeFocused();
		expect(await files(page, 'kitas')).toEqual({ [TODAY]: copyOf(await stored(page), '2026-12-30') });
	});

	test('a failure is announced in place, and the next change tries again', async ({ page }) => {
		await chosenFolder(page);
		const status = block(page).getByRole('status');
		await expect(status).toBeEmpty();
		await refuseWriting(page);
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await expect(status).toHaveText('Kopijos įrašyti į aplanką „kalades“ nepavyko.');
		await expect(page.locator('#message')).toBeEmpty();
		await page.reload();
		await expect(text(page)).toHaveText(WRITING);
		await expect.poll(async () => (await copied(page))!.decks.length).toBe(3);
	});

	test('a failure is still said after the list is opened anew', async ({ page }) => {
		await chosenFolder(page);
		await page.addInitScript(() => {
			FileSystemFileHandle.prototype.createWritable = () => Promise.reject(new DOMException('full', 'QuotaExceededError'));
		});
		await refuseWriting(page);
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		await expect(text(page)).toHaveText(FAILED);
		await page.reload();
		await expect(text(page)).toHaveText(FAILED);
	});

	test('ended: the files stay as they are', async ({ page, context }) => {
		await chosenFolder(page);
		const tab = await context.newPage();
		await tab.goto('#/decks');
		await expect(text(tab)).toHaveText(WRITING);
		await button(page, 'Neberašyti').click();
		await expect(text(page)).toHaveText(OFFER);
		await expect(button(page, 'Rinktis aplanką')).toBeFocused();
		await button(page, 'Nauja kaladė').click();
		await wait(page);
		// The other tab learns of the change and must not write it either.
		await wait(tab);
		await expect(text(tab)).toHaveText(OFFER);
		expect(await files(page)).toEqual({ [TODAY]: copyOf(TWO, '2026-12-30') });
		await page.reload();
		await expect(text(page)).toHaveText(OFFER);
	});

	const settings = {
		'no folder': async (page: Page) => openWith(page, TWO),
		writing: (page: Page) => chosenFolder(page),
		blocked: async (page: Page) => {
			await chosenFolder(page);
			await permission(page, 'prompt');
			await page.reload();
			await expect(text(page)).toHaveText(BLOCKED);
		},
		failed: async (page: Page) => {
			await chosenFolder(page);
			await refuseWriting(page);
			await remove(page, 'Veiksmažodžiai');
			await wait(page);
			await expect(text(page)).toHaveText(FAILED);
		}
	};

	test('nothing moves after the list is drawn', async ({ page }) => {
		await page.addInitScript(() => {
			const moved: number[] = [];
			(window as unknown as { moved: number[] }).moved = moved;
			new PerformanceObserver((list) => moved.push(...list.getEntries().map((entry) => (entry as unknown as { value: number }).value))).observe({ type: 'layout-shift', buffered: true });
		});
		await chosenFolder(page);
		for (const value of ['granted', 'prompt']) {
			await permission(page, value);
			await page.reload();
			await expect(text(page)).toHaveText(value === 'granted' ? WRITING : BLOCKED);
			await page.waitForTimeout(500);
			expect(await page.evaluate(() => (window as unknown as { moved: number[] }).moved.reduce((sum, one) => sum + one, 0)), value).toBeLessThan(0.01);
		}
	});

	const violations = async (page: Page) => (await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
	for (const scheme of ['light', 'dark'] as const) {
		for (const [name, set] of Object.entries(settings))
			test(`${name}: axe finds no violation in the ${scheme} scheme, and nothing scrolls sideways at 320 px`, async ({ page }) => {
				await page.emulateMedia({ colorScheme: scheme });
				await page.setViewportSize({ width: 320, height: 568 });
				await set(page);
				await expect(block(page).locator('.btn-primary')).toHaveCount(0);
				expect(await violations(page)).toEqual([]);
				expect(await overflow(page)).toBe(0);
			});

		test(`the window with three buttons: axe finds no violation in the ${scheme} scheme, and it fits 320 px`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme });
			await page.setViewportSize({ width: 320, height: 568 });
			await openWith(page, state('a', [deck('a', 'Mano', '2026-12-30', [ABATIJA])]));
			await put(page, { [TODAY]: copyOf(TWO, '2026-12-30') });
			await choose(page);
			for (const name of ['Įkelti', 'Neįkelti', 'Atšaukti']) await expect(inDialog(page, name)).toBeInViewport({ ratio: 1 });
			expect(await violations(page)).toEqual([]);
			expect(await overflow(page)).toBe(0);
		});
	}
});
