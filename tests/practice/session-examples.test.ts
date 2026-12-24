import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { SESSION_KEY, sessionStore } from '../../app/practice/session';
import { parseDecks, STORAGE_KEY } from '../../shared/decks/store';

type Listed = { deck: string; name: string; mode: string; answered: number; total: number };
type SessionExample = { name: string; decks: unknown; sessions: Record<string, unknown>; listed: Listed[] };

/** Read by the portal's tests as well (tests/portal/sessions.test.ts). */
const SESSION_EXAMPLES: SessionExample[] = JSON.parse(readFileSync(resolve(__dirname, '../../checks/practice/session-examples.json'), 'utf8')).examples;

/** The local storage an example describes: a string session is stored as that text, anything else as its JSON. */
function storageOf(example: SessionExample): Map<string, string> {
	const items = new Map<string, string>();
	if (example.decks !== null) items.set(STORAGE_KEY, JSON.stringify(example.decks));
	for (const [deck, session] of Object.entries(example.sessions)) items.set(SESSION_KEY + deck, typeof session === 'string' ? session : JSON.stringify(session));
	return items;
}

function resumable(example: SessionExample): Listed[] {
	const items = storageOf(example);
	const store = sessionStore(() => ({ getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value), removeItem: (key) => void items.delete(key) }));
	const decks = parseDecks(items.get(STORAGE_KEY) ?? null);
	if (typeof decks === 'string') return [];
	const listed: Listed[] = [];
	for (const deck of decks.decks) {
		const session = store.load(
			deck.id,
			deck.cards.map((card) => card.key)
		);
		if (session) listed.push({ deck: deck.id, name: deck.name, mode: session.mode, answered: session.cards.length - session.queue.length, total: session.cards.length });
	}
	return listed;
}

describe('stored session examples, as the practice app resumes them', () => {
	for (const example of SESSION_EXAMPLES)
		test(example.name, () => {
			expect(resumable(example)).toEqual(example.listed);
		});
});
