import { describe, expect, test } from 'vitest';

import { progressStore, today } from '../../app/sentences/progress';

function memory() {
	const items = new Map<string, string>();
	return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key), items };
}

const ID = 'v1.1.3-7-10.xhul4y';
const DAY = new Date('2026-12-07T10:00:00Z');

describe('progress kept in the browser', () => {
	test('a new session starts today with no answers', () => {
		expect(progressStore(() => memory()).load(ID, DAY)).toEqual({ startedAt: '2026-12-07', answers: [] });
	});

	test('saved progress is loaded back under its session id only', () => {
		const storage = memory();
		const store = progressStore(() => storage);
		store.save(ID, { startedAt: '2026-12-06', answers: [{ given: 'mišką', right: true, answeredAt: '2026-12-07' }] });
		expect(store.load(ID, DAY).answers).toHaveLength(1);
		expect([...storage.items.keys()]).toEqual([`pratybos:${ID}`]);
		expect(store.load('v1.1.3-7-10.1', DAY).answers).toEqual([]);
	});

	test('clearing starts the session over', () => {
		const store = progressStore(() => memory());
		store.save(ID, { startedAt: '2026-12-06', answers: [{ given: 'x', right: false, answeredAt: '2026-12-06' }] });
		store.clear(ID);
		expect(store.load(ID, DAY)).toEqual({ startedAt: '2026-12-07', answers: [] });
	});

	test('storage that throws, or none at all, lets the session run without keeping it', () => {
		const throwing = progressStore(() => {
			throw new Error('SecurityError');
		});
		throwing.save(ID, { startedAt: '2026-12-06', answers: [] });
		throwing.clear(ID);
		expect(throwing.load(ID, DAY)).toEqual({ startedAt: '2026-12-07', answers: [] });
		const full = progressStore(() => ({ ...memory(), setItem: () => { throw new Error('QuotaExceededError'); } }));
		expect(() => full.save(ID, { startedAt: '2026-12-06', answers: [] })).not.toThrow();
		expect(progressStore(() => null).load(ID, DAY).answers).toEqual([]);
	});

	test('kept text that is not progress is ignored', () => {
		const storage = memory();
		storage.setItem(`pratybos:${ID}`, '{"answers": 3}');
		expect(progressStore(() => storage).load(ID, DAY)).toEqual({ startedAt: '2026-12-07', answers: [] });
		storage.setItem(`pratybos:${ID}`, 'not json');
		expect(progressStore(() => storage).load(ID, DAY).answers).toEqual([]);
	});

	test('dates are ISO 8601 calendar dates', () => {
		expect(today(DAY)).toBe('2026-12-07');
	});
});
