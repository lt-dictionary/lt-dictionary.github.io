import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { readUnfinished, SESSION_KEY } from '../../html/portal/unfinished';
import { STORAGE_KEY } from '../../shared/decks/store';

type SessionExample = { name: string; decks: unknown; sessions: Record<string, unknown>; listed: unknown[] };

/** The practice app's stored session examples, which its own tests read as well. */
const SESSION_EXAMPLES: SessionExample[] = JSON.parse(readFileSync(resolve(__dirname, '../../checks/practice/session-examples.json'), 'utf8')).examples;

/** The local storage an example describes: a string session is stored as that text, anything else as its JSON. */
function storageOf(example: SessionExample): Map<string, string> {
	const items = new Map<string, string>();
	if (example.decks !== null) items.set(STORAGE_KEY, JSON.stringify(example.decks));
	for (const [deck, session] of Object.entries(example.sessions)) items.set(SESSION_KEY + deck, typeof session === 'string' ? session : JSON.stringify(session));
	return items;
}

describe('stored session examples, as the home page lists them', () => {
	for (const example of SESSION_EXAMPLES)
		test(example.name, () => {
			const items = storageOf(example);
			expect(readUnfinished(() => ({ getItem: (key: string) => items.get(key) ?? null }))).toEqual(example.listed);
		});
});

describe('reading the practice app storage', () => {
	test('never writes, changes or deletes a stored item', () => {
		for (const example of SESSION_EXAMPLES) {
			const items = storageOf(example);
			const writes: string[] = [];
			const store = {
				getItem: (key: string) => items.get(key) ?? null,
				setItem: (key: string) => void writes.push(`set ${key}`),
				removeItem: (key: string) => void writes.push(`remove ${key}`)
			};
			readUnfinished(() => store);
			expect(writes, example.name).toEqual([]);
		}
	});

	test('storage that throws lists nothing', () => {
		expect(
			readUnfinished(() => {
				throw new Error('SecurityError');
			})
		).toEqual([]);
		expect(readUnfinished(() => null)).toEqual([]);
	});
});
