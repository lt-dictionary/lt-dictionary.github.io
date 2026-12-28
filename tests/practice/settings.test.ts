import { describe, expect, test } from 'vitest';

import { displayOf, SETTINGS_KEY, settingsStore } from '../../app/decks/settings';

function storeWith(text?: string) {
	const items = new Map<string, string>(text === undefined ? [] : [[SETTINGS_KEY, text]]);
	return { items, store: settingsStore(() => ({ getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) })) };
}

describe('the settings of the cards', () => {
	test.each([
		['nothing kept', undefined, { stressMarks: true, caseQuestion: true, letterKeys: true }],
		['all off', '{"stressMarks":false,"caseQuestion":false,"letterKeys":false}', { stressMarks: false, caseQuestion: false, letterKeys: false }],
		['one field only', '{"stressMarks":false}', { stressMarks: false, caseQuestion: true, letterKeys: true }],
		['a field of another type', '{"stressMarks":"off","caseQuestion":false}', { stressMarks: true, caseQuestion: false, letterKeys: true }],
		['text that is not JSON', 'off', { stressMarks: true, caseQuestion: true, letterKeys: true }],
		['another value', '5', { stressMarks: true, caseQuestion: true, letterKeys: true }]
	])('%s', (_, text, settings) => {
		expect(storeWith(text).store.load()).toEqual(settings);
	});

	test('are kept under one key and read back', () => {
		const { items, store } = storeWith();
		store.save({ stressMarks: false, caseQuestion: true, letterKeys: true });
		expect([...items.keys()]).toEqual(['practice-settings']);
		expect(store.load()).toEqual({ stressMarks: false, caseQuestion: true, letterKeys: true });
	});

	test('storage that throws or is missing gives the defaults and refuses quietly', () => {
		for (const storage of [() => { throw new Error('SecurityError'); }, () => null]) {
			const store = settingsStore(storage);
			expect(store.load()).toEqual({ stressMarks: true, caseQuestion: true, letterKeys: true });
			expect(() => store.save({ stressMarks: false, caseQuestion: false, letterKeys: true })).not.toThrow();
		}
	});

	test('say how a card is shown', () => {
		expect(displayOf({ stressMarks: true, caseQuestion: false }).spell('gãtvių')).toBe('gãtvių');
		expect(displayOf({ stressMarks: false, caseQuestion: true })).toMatchObject({ questions: true });
		expect(displayOf({ stressMarks: false, caseQuestion: true }).spell('aikštė̃')).toBe('aikštė');
	});
});
