import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { automaticGrade } from '../../app/practice/result';
import { after, isDue, scheduleOf, studyDay, waitOf } from '../../app/practice/schedule';
import type { AnswerResult, Grade, Schedule } from '../../shared/decks/cards';

const GRADES: Grade[] = ['again', 'hard', 'good', 'easy'];
const at = (text: string) => new Date(text);
const NOW = at('2026-12-29T12:00:00');
const TODAY = '2026-12-29';
const days = (interval: number, dueAt = TODAY, ease = 2.5): Schedule => ({ interval, ease, dueAt });
/** What each grade gives: `10 min` or `4 d`. */
const waits = (schedule: Schedule | undefined, now = NOW) =>
	GRADES.map((grade) => {
		const wait = waitOf(after(schedule, grade, now), now);
		return 'minutes' in wait ? `${wait.minutes} min` : `${wait.days} d`;
	});
/** The intervals of a card graded again and again on the days it is due. */
function intervals(schedule: Schedule, ...grades: Grade[]): number[] {
	return grades.map((grade) => {
		schedule = after(schedule, grade, schedule.step ? NOW : at(`${schedule.dueAt}T12:00:00`));
		return schedule.interval;
	});
}

describe('steps of a new card', () => {
	test('a new card, and one in each step', () => {
		expect(waits(undefined)).toEqual(['1 min', '6 min', '10 min', '4 d']);
		const second = after(undefined, 'good', NOW);
		expect(waits(second)).toEqual(['1 min', '10 min', '1 d', '4 d']);
		expect(waits(after(second, 'hard', NOW))).toEqual(waits(second));
		expect(waits(after(second, 'again', NOW))).toEqual(waits(undefined));
		expect(waits(after(undefined, 'hard', NOW))).toEqual(waits(undefined));
	});

	test('Lengva at once makes the card due 4 days later', () => {
		expect(after(undefined, 'easy', NOW)).toEqual(days(4, '2027-01-02'));
	});

	test('a step holds a time in UTC', () => {
		expect(after(undefined, 'good', NOW).dueAt).toBe(new Date(NOW.getTime() + 600_000).toISOString());
	});
});

describe('growing intervals', () => {
	test.each<[number, string[]]>([
		[1, ['10 min', '2 d', '3 d', '4 d']],
		[3, ['10 min', '4 d', '8 d', '10 d']],
		[8, ['10 min', '10 d', '20 d', '26 d']]
	])('after %d days', (interval, expected) => {
		expect(waits(days(interval))).toEqual(expected);
	});

	test('always Gerai', () => {
		expect(intervals(days(1), 'good', 'good', 'good', 'good')).toEqual([3, 8, 20, 50]);
	});

	test('Sunku lowers the ease, and the next interval grows less', () => {
		expect(intervals(days(8), 'hard', 'good')).toEqual([10, 24]);
	});

	test('the ease follows the grade and stays above 1.3; the steps leave it alone', () => {
		expect(GRADES.map((grade) => after(days(8), grade, NOW).ease)).toEqual([2.3, 2.35, 2.5, 2.65]);
		expect(after(days(8, TODAY, 1.35), 'again', NOW).ease).toBe(1.3);
		const lapsed = after(days(8), 'again', NOW);
		expect(GRADES.map((grade) => after(lapsed, grade, NOW).ease)).toEqual([2.3, 2.3, 2.3, 2.3]);
	});

	test('an interval never grows past 36,500 days', () => {
		expect(after(days(30_000), 'easy', NOW).interval).toBe(36_500);
	});
});

describe('a forgotten card', () => {
	test('waits minutes, then starts again from one day', () => {
		const lapsed = after(days(20), 'again', NOW);
		expect(waits(lapsed)).toEqual(['10 min', '15 min', '1 d', '2 d']);
		expect(intervals(days(20), 'again', 'good', 'good', 'good', 'good')).toEqual([0, 1, 3, 7, 16]);
	});

	test('forgotten before it was due, it loses its interval as well', () => {
		const lapsed = after(days(20, '2027-01-12'), 'again', NOW);
		expect(lapsed).toMatchObject({ step: 'again', interval: 0 });
		expect(after(lapsed, 'good', NOW)).toMatchObject({ interval: 1, dueAt: '2026-12-30' });
	});
});

test('a right answer before the card is due changes nothing', () => {
	const later = days(20, '2027-01-12');
	for (const grade of ['hard', 'good', 'easy'] as const) expect(after(later, grade, NOW)).toEqual(later);
	expect(waits(later)).toEqual(['10 min', '14 d', '14 d', '14 d']);
});

test('the days a card was late count half for Gerai and whole for Lengva', () => {
	expect(waits(days(8, '2026-12-19'))).toEqual(['10 min', '10 d', '33 d', '59 d']);
});

describe.each(['UTC', 'Europe/Vilnius', 'America/New_York', 'Pacific/Auckland'])('a day of study in %s', (zone) => {
	const before = process.env.TZ;
	beforeAll(() => void (process.env.TZ = zone));
	afterAll(() => void (before === undefined ? delete process.env.TZ : (process.env.TZ = before)));

	test('starts at 4:00 by the clock', () => {
		expect(studyDay(at('2026-12-30T03:59:00'))).toBe('2026-12-29');
		expect(studyDay(at('2026-12-30T04:00:00'))).toBe('2026-12-30');
		expect(studyDay(at('2027-01-01T01:00:00'))).toBe('2026-12-31');
	});

	test('a card graded past midnight is due the same morning', () => {
		const second = after(undefined, 'good', at('2026-12-30T00:45:00'));
		const next = after(second, 'good', at('2026-12-30T01:00:00'));
		expect(next.dueAt).toBe('2026-12-30');
		expect(isDue(next, at('2026-12-30T03:00:00'))).toBe(false);
		expect(isDue(next, at('2026-12-30T04:00:00'))).toBe(true);
	});

	test('a card left in a step is due at once and days later', () => {
		const second = after(undefined, 'good', NOW);
		expect(isDue(second, NOW)).toBe(true);
		expect(isDue(second, at('2026-12-31T12:00:00'))).toBe(true);
		expect(after(second, 'good', at('2026-12-31T12:00:00'))).toEqual(days(1, '2027-01-01'));
	});

	test('old results keep their day', () => {
		const results: AnswerResult[] = ['2026-12-20', '2026-12-27', '2026-12-28'].map((answeredAt) => ({ right: true, revealed: 0, answeredAt }));
		expect(scheduleOf({ results }, NOW)).toEqual(days(3, '2026-12-31'));
	});
});

describe('the automatic grade', () => {
	test.each<[string, boolean, number, Grade]>([
		['right', true, 0, 'good'],
		['right with 2 of 6 letters opened', true, 2 / 6, 'hard'],
		['right with every letter opened', true, 1, 'again'],
		['wrong', false, 0, 'again'],
		['wrong with letters opened', false, 2 / 6, 'again']
	])('%s', (_, right, revealed, grade) => {
		expect(automaticGrade({ right, revealed })).toBe(grade);
	});
});

describe('a card answered before cards had a schedule', () => {
	const right: AnswerResult = { right: true, revealed: 0, answeredAt: '2026-12-28' };
	const undated: AnswerResult = { right: true, revealed: 0 };

	test('never answered, it is new', () => {
		expect(scheduleOf({ results: [] }, NOW)).toBeUndefined();
	});

	test.each<[string, AnswerResult[], Schedule]>([
		['right 3 times', [right, right, right], days(3, '2026-12-31')],
		['right twice', [right, right], days(1, '2026-12-29')],
		['Lengva once', [{ ...right, self: 'easy' }], days(4, '2027-01-01')],
		['3 times without a date', [undated, undated, undated], days(3, TODAY)]
	])('%s', (_, results, schedule) => {
		expect(scheduleOf({ results }, NOW)).toEqual(schedule);
	});

	test.each<[string, AnswerResult[], Schedule['step']]>([
		['right once', [right], 'second'],
		['right once, without a date', [undated], 'second'],
		['wrong once', [{ ...right, right: false }], 'first'],
		['right twice, then wrong', [right, right, { ...right, right: false }], 'again']
	])('%s: due at once', (_, results, step) => {
		const schedule = scheduleOf({ results }, NOW)!;
		expect(schedule.step).toBe(step);
		expect(isDue(schedule, NOW)).toBe(true);
	});

	test('a stored schedule is used as it is', () => {
		expect(scheduleOf({ results: [right], schedule: days(8) }, NOW)).toEqual(days(8));
	});
});
