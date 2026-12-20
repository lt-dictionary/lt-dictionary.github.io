import { describe, expect, test } from 'vitest';

import { deckHref, deckIdOf, sessionHref, sessionIdOf, viewOf } from '../../app/routes';

describe('the fragment names the view', () => {
	test('no fragment, an empty one and #/ name the sentence form', () => {
		for (const hash of ['', '#', '#/']) expect(viewOf(hash), hash).toBe('sentences');
	});

	test('#/sentences/<id> names a session', () => {
		expect(viewOf('#/sentences/1.vt.0-2.10.abc')).toBe('sentences');
		expect(sessionIdOf('#/sentences/1.vt.0-2.10.abc')).toBe('1.vt.0-2.10.abc');
		expect(sessionIdOf('#/')).toBe('');
	});

	test('#/decks names the deck list and #/decks/<id> a deck', () => {
		expect(viewOf('#/decks')).toBe('decks');
		expect(deckIdOf('#/decks')).toBe('');
		expect(viewOf('#/decks/g1')).toBe('decks');
		expect(deckIdOf('#/decks/g1')).toBe('g1');
	});

	test('any other fragment, such as a former session address or #/nera, names no view, and start.js shows the form', () => {
		for (const hash of ['#v1.1.3-7-10.a1b2c3', '#/nera', '#g1', '#/decksx']) expect(viewOf(hash), hash).toBeNull();
	});

	test('the links make the fragments the routes read back', () => {
		expect(sessionIdOf(sessionHref('abc'))).toBe('abc');
		expect(deckIdOf(deckHref('g1'))).toBe('g1');
	});
});
