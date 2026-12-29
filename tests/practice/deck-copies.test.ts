import { describe, expect, test } from 'vitest';

import { type CopyFolder, latestCopy, writeCopy } from '../../app/decks/copies';
import { deckFileName, readDeckFile, writeDeckFile } from '../../app/decks/file';
import { bringsAnything, joining } from '../../app/decks/join';
import { deleteDeck } from '../../app/decks/store';
import type { StoredCard } from '../../shared/decks/cards';
import type { Deck, Decks } from '../../shared/decks/store';
import { typedCard } from '../../shared/decks/word-form';

const card: StoredCard = {
	...typedCard({ entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'] }),
	addedAt: '2026-12-01',
	results: [{ right: true, revealed: 0, self: 'good', answeredAt: '2026-12-29' }],
	schedule: { interval: 1, ease: 2.5, dueAt: '2026-12-30' }
};
const gatve: Deck = { id: 'g1', name: 'Gatvė ir kt.', updatedAt: '2026-12-29', cards: [card] };
const verbs: Deck = { id: 'v1', name: 'Veiksmažodžiai', updatedAt: '2026-12-28', cards: [card] };
const decksOf = (...decks: Deck[]): Decks => ({ version: 2, current: decks.length ? decks[0].id : null, decks });
const both = decksOf(gatve, verbs);
const renamed = decksOf({ ...gatve, name: 'Kita' }, verbs);

function memory(files: Record<string, string> = {}): { files: Record<string, string>; calls: string[]; folder: CopyFolder } {
	const calls: string[] = [];
	return {
		files,
		calls,
		folder: {
			list: async () => Object.keys(files),
			read: async (name) => files[name],
			write: async (name, text) => {
				calls.push(`write ${name}`);
				files[name] = text;
			},
			remove: async (name) => {
				calls.push(`remove ${name}`);
				delete files[name];
			}
		}
	};
}
const dayAfter = (start: string, days: number) => new Date(Date.parse(start) + days * 86_400_000).toISOString().slice(0, 10);
/** Copies of 30 days in a row, in no order a folder promises. */
const thirty = (first: string) => Object.fromEntries(Array.from({ length: 30 }, (_, i) => dayAfter(first, (i * 7) % 30)).map((day) => [deckFileName(day), writeDeckFile(both, day)]));

describe('one copy for each day', () => {
	test('the first copy holds every deck, as the file saved by hand', async () => {
		const { files, folder } = memory();
		expect(await writeCopy(folder, both, '2026-12-30')).toBe('2026-12-30');
		expect(files).toEqual({ 'kalades-2026-12-30.json': writeDeckFile(both, '2026-12-30') });
	});

	test('a later change of the day replaces its copy', async () => {
		const { files, folder } = memory();
		await writeCopy(folder, both, '2026-12-30');
		await writeCopy(folder, renamed, '2026-12-30');
		expect(files).toEqual({ 'kalades-2026-12-30.json': writeDeckFile(renamed, '2026-12-30') });
	});

	test('a second run without a change writes nothing', async () => {
		const { calls, folder } = memory();
		await writeCopy(folder, both, '2026-12-30');
		await writeCopy(folder, both, '2026-12-30');
		expect(calls).toEqual(['write kalades-2026-12-30.json']);
	});

	test('a day without a change makes no copy, and the day before stays the last one', async () => {
		const { files, folder } = memory();
		await writeCopy(folder, both, '2026-12-30');
		expect(await writeCopy(folder, both, '2026-12-31')).toBe('2026-12-30');
		expect(Object.keys(files)).toEqual(['kalades-2026-12-30.json']);
	});

	test('a deck deleted by mistake is back from the copy of the day before', async () => {
		const { files, folder } = memory();
		await writeCopy(folder, both, '2026-12-29');
		const without = deleteDeck(both, 'v1');
		await writeCopy(folder, without, '2026-12-30');
		expect(Object.keys(files)).toHaveLength(2);
		const file = readDeckFile(files['kalades-2026-12-29.json']);
		if (typeof file === 'string') throw new Error(file);
		expect(joining(without, file.decks, new Date('2026-12-30T12:00:00Z')).state.decks).toEqual([gatve, verbs]);
	});
});

describe('latest 30 copies', () => {
	test('copy 31: the earliest goes after the new one is written', async () => {
		const { files, calls, folder } = memory(thirty('2026-11-28'));
		await writeCopy(folder, renamed, '2026-12-28');
		expect(calls).toEqual(['write kalades-2026-12-28.json', 'remove kalades-2026-11-28.json']);
		expect(Object.keys(files)).toHaveLength(30);
	});

	test('the copy of the day replaced: none is deleted', async () => {
		const { files, calls, folder } = memory(thirty('2026-11-28'));
		await writeCopy(folder, renamed, '2026-12-27');
		expect(calls).toEqual(['write kalades-2026-12-27.json']);
		expect(Object.keys(files)).toHaveLength(30);
	});

	test('the copy just written stays when the clock went back', async () => {
		const { files, folder } = memory(thirty('2026-11-28'));
		await writeCopy(folder, renamed, '2026-01-01');
		expect(files['kalades-2026-01-01.json']).toBe(writeDeckFile(renamed, '2026-01-01'));
		expect(Object.keys(files)).toHaveLength(30);
	});

	test('other files stay as they are', async () => {
		const own = { 'kalades-senos.json': 'a', 'kalades-2026-13-45.json': 'b', 'nuotrauka.jpg': 'c', 'kalades-2026-01-01 (1).json': 'd', 'Kalades-2026-01-01.json': 'e', 'senos-2026-01-01.json': 'f' };
		const { files, folder } = memory({ ...own, ...thirty('2026-11-28') });
		await writeCopy(folder, renamed, '2026-12-28');
		expect(files).toMatchObject(own);
		expect(Object.keys(files)).toHaveLength(36);
	});

	test('writing fails: all 30 stay, and the caller learns of it', async () => {
		const { files, folder } = memory(thirty('2026-11-28'));
		const full = { ...folder, write: () => Promise.reject(new Error('disk full')) };
		await expect(writeCopy(full, renamed, '2026-12-28')).rejects.toThrow('disk full');
		expect(Object.keys(files)).toHaveLength(30);
	});

	test('an old copy that cannot be deleted does not undo the new one', async () => {
		const { files, folder } = memory(thirty('2026-11-28'));
		const locked = { ...folder, remove: () => Promise.reject(new Error('locked')) };
		expect(await writeCopy(locked, renamed, '2026-12-28')).toBe('2026-12-28');
		expect(Object.keys(files)).toHaveLength(31);
	});
});

test('the last deck deleted: the copy stays as it was', async () => {
	const { files, calls, folder } = memory({ 'kalades-2026-12-30.json': writeDeckFile(both, '2026-12-30') });
	expect(await writeCopy(folder, decksOf(), '2026-12-30')).toBe('2026-12-30');
	expect(await writeCopy(memory().folder, decksOf(), '2026-12-30')).toBeNull();
	expect(calls).toEqual([]);
	expect(files['kalades-2026-12-30.json']).toBe(writeDeckFile(both, '2026-12-30'));
});

describe('the latest copy that can be read', () => {
	const good = { 'kalades-2026-12-28.json': writeDeckFile(both, '2026-12-28') };

	test('none in an empty folder or among other files', async () => {
		expect(await latestCopy(memory().folder)).toBeNull();
		expect(await latestCopy(memory({ 'nuotrauka.jpg': 'c' }).folder)).toBeNull();
	});
	test('an unreadable one gives way to the one before it', async () => {
		const found = await latestCopy(memory({ ...good, 'kalades-2026-12-30.json': '', 'kalades-2026-12-29.json': '{"version":' }).folder);
		expect(found).toEqual({ day: '2026-12-28', file: { decks: both, savedAt: '2026-12-28' } });
	});
	test('one of a newer version does not', async () => {
		expect(await latestCopy(memory({ ...good, 'kalades-2026-12-30.json': '{"version":3}' }).folder)).toBe('newer');
	});
	test('a copy just written brings nothing', async () => {
		const { folder } = memory();
		await writeCopy(folder, both, '2026-12-30');
		const found = await latestCopy(folder);
		if (!found || found === 'newer') throw new Error('no copy');
		expect(bringsAnything(joining(both, found.file.decks, new Date('2026-12-30T12:00:00Z')))).toBe(false);
	});
});
