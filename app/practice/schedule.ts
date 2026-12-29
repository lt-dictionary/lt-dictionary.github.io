/** When a card is shown again after a grade, by the rules of Anki's SM-2: steps of minutes, then growing intervals of days. */
import type { AnswerResult, Grade, Schedule, StoredCard } from '../../shared/decks/cards';
import { gradeOf } from './result';

type Step = NonNullable<Schedule['step']>;

const START_EASE = 2.5;
export const LEAST_EASE = 1.3;
export const LONGEST_INTERVAL = 36_500;
const EASE_CHANGE: Record<Grade, number> = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 };
const DAY_STARTS_AT = 4;

type Wait = { minutes: number; step: Step } | { days: number };
const LAPSE: Wait = { minutes: 10, step: 'again' };
const STEPS: Record<Step, Record<Grade, Wait>> = {
	first: { again: { minutes: 1, step: 'first' }, hard: { minutes: 6, step: 'first' }, good: { minutes: 10, step: 'second' }, easy: { days: 4 } },
	second: { again: { minutes: 1, step: 'first' }, hard: { minutes: 10, step: 'second' }, good: { days: 1 }, easy: { days: 4 } },
	again: { again: LAPSE, hard: { minutes: 15, step: 'again' }, good: { days: 1 }, easy: { days: 2 } }
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** The calendar date by the device's clock on which a day of study began: past midnight it is still the evening's. */
export function studyDay(now: Date): string {
	const date = now.getDate() - (now.getHours() < DAY_STARTS_AT ? 1 : 0);
	return new Date(Date.UTC(now.getFullYear(), now.getMonth(), date)).toISOString().slice(0, 10);
}

export const addDays = (day: string, count: number) => new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** Rounded first to what the factors can give, since 0.1 has no exact binary form and a half must go up. */
const whole = (days: number) => Math.round(Number(days.toFixed(6)));

function nextInterval({ interval, ease }: Schedule, grade: Exclude<Grade, 'again'>, late: number): number {
	const hard = Math.max(whole(interval * 1.2), interval + 1);
	if (grade === 'hard') return hard;
	const good = Math.max(whole((interval + late / 2) * ease), hard + 1);
	if (grade === 'good') return good;
	return Math.max(whole((interval + late) * ease * 1.3), good + 1);
}

/** The schedule of a card after a grade; `schedule` is undefined for a card never answered. */
export function after(schedule: Schedule | undefined, grade: Grade, now: Date): Schedule {
	const today = studyDay(now);
	const waiting = (wait: Wait, ease: number): Schedule =>
		'days' in wait ? { interval: wait.days, ease, dueAt: addDays(today, wait.days) } : { step: wait.step, interval: 0, ease, dueAt: new Date(now.getTime() + wait.minutes * MINUTE).toISOString() };
	if (!schedule || schedule.step) return waiting(STEPS[schedule?.step ?? 'first'][grade], schedule?.ease ?? START_EASE);
	const late = daysBetween(schedule.dueAt, today);
	const ease = Math.max(LEAST_EASE, Number((schedule.ease + EASE_CHANGE[grade]).toFixed(2)));
	if (grade === 'again') return waiting(LAPSE, ease);
	if (late < 0) return schedule;
	return waiting({ days: Math.min(nextInterval(schedule, grade, late), LONGEST_INTERVAL) }, ease);
}

/** A card in a step is for today however long it still has to wait, and stays so until it is answered. */
export const isDue = (schedule: Schedule, now: Date) => schedule.step !== undefined || schedule.dueAt <= studyDay(now);

/** Midday of a day kept without its time, so that it is that day of study in every time zone. */
export const middayOf = (day: string) => new Date(`${day}T12:00:00`);

/** A schedule for a card answered before cards had one: its results given one after another, each on the day it was due. */
function replayed(results: AnswerResult[], now: Date): Schedule | undefined {
	let schedule: Schedule | undefined;
	for (const result of results) {
		const at = result.answeredAt === undefined ? now : middayOf(result.answeredAt);
		schedule = after(schedule && !schedule.step ? { ...schedule, dueAt: studyDay(at) } : schedule, gradeOf(result), at);
	}
	const dated = !results.length || results[results.length - 1].answeredAt !== undefined;
	return schedule && !schedule.step && !dated ? { ...schedule, dueAt: studyDay(now) } : schedule;
}

/** Undefined for a card never answered. */
export const scheduleOf = ({ schedule, results }: Pick<StoredCard, 'schedule' | 'results'>, now: Date): Schedule | undefined => schedule ?? replayed(results, now);

/** How long until a card is shown again, as its grades say it. */
export function waitOf({ step, dueAt }: Schedule, now: Date): { minutes: number } | { days: number } {
	return step ? { minutes: Math.max(0, Math.round((Date.parse(dueAt) - now.getTime()) / MINUTE)) } : { days: Math.max(0, daysBetween(studyDay(now), dueAt)) };
}
