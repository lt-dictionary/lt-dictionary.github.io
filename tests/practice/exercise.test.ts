import { describe, expect, test } from 'vitest';

import { defineExercise, defineInput } from '../../app/practice/exercise';
import { enterAnswer, selectOption } from '../../app/exercises/support/inputs';
import { wordForm } from '../../app/exercises/word-form';
import { FIRST_WORDS, promptText, type Prompt, type SelectOptionTask, type Task } from '../../app/practice/task';
import type { NewCard, StoredCard } from '../../shared/decks/cards';

const stored = (card: NewCard): StoredCard => ({ ...card, addedAt: '2026-12-24', results: [] });
const prompt: Prompt = { subject: 'mamà', segments: [], label: 'Kirtis' };

type Word = { word: string };
const speak = defineInput<Task>({ id: 'speak', title: 'Pasakyti', View: () => null });
const press = defineInput<Task>({ id: 'press', title: 'Paspausti', View: () => null });
const rules = {
	subject: ({ word }: Word) => word,
	read: (value: unknown) => (typeof (value as Word | null)?.word === 'string' ? (value as Word) : null),
	describe: ({ word }: Word) => ({ group: word, heading: word, label: 'Kirtis', answer: [word] as const }),
	build: ({ word }: Word) => ({ prompt, right: [word] as const })
};
const stress = defineExercise({ id: 'stress', title: 'Kirtis', inputs: { say: speak.ask(rules), tap: press.ask({ ...rules, keySuffix: '' }) } });

describe('an exercise', () => {
	test('gives a card a key of its subject, exercise and input, or with the ending it names', () => {
		expect(stress.inputs.say.card({ word: 'mamà' })).toEqual({ key: 'mamà~stress~speak', exercise: 'stress', input: 'speak', params: { word: 'mamà' } });
		expect(stress.inputs.tap.card({ word: 'mamà' }).key).toBe('mamà');
	});

	test('opens its own cards with their place on the deck page and their task', () => {
		const open = stress.open(stored(stress.inputs.say.card({ word: 'mamà' })))!;
		expect(open).toMatchObject({ input: { id: 'speak', title: 'Pasakyti' }, subject: 'mamà', row: { group: 'mamà' } });
		expect(open.show(FIRST_WORDS).task.right).toEqual(['mamà']);
	});

	test('does not open a card of another exercise, of an input it lacks or with other parameters', () => {
		const card = stored(stress.inputs.say.card({ word: 'mamà' }));
		expect(stress.open({ ...card, exercise: 'word-form' })).toBeNull();
		expect(stress.open({ ...card, input: 'select-option' })).toBeNull();
		expect(stress.open({ ...card, params: { word: 1 } })).toBeNull();
		expect(stress.open({ ...card, params: undefined })).toBeNull();
	});

	test('may ask through an input once only, since the cards of both would have one key', () => {
		expect(() => defineExercise({ id: 'stress', title: 'Kirtis', inputs: { a: speak.ask(rules), b: speak.ask(rules) } })).toThrow('stress asks through speak twice');
	});
});

describe('a prompt as text', () => {
	const segments = [{ kind: 'text', text: 'be ' }, { kind: 'blank' }] as const;

	test('has the given word in its blank, or before the label when it has no segments', () => {
		expect(promptText({ subject: 'mama', segments, label: 'Kirtis' })).toBe('be ___');
		expect(promptText({ subject: 'mama', segments, label: 'Kirtis', given: 'mamos' })).toBe('be mamos');
		expect(promptText({ subject: 'mama', segments: [], label: 'Kirtis' })).toBe('Kirtis');
		expect(promptText({ subject: 'mama', segments: [], label: 'Kirtis', given: 'mamos' })).toBe('mamos (Kirtis)');
	});
});

/** Never called: `tsc -p site/tsconfig.json` reports an error that is expected here and does not come. */
export function doesNotCompile(form: Parameters<typeof wordForm.inputs.write.card>[0]): void {
	// @ts-expect-error: the exercise has no such input
	wordForm.inputs.listen.card(form);
	// @ts-expect-error: a card answered by choosing needs wrong options
	wordForm.inputs.choose.card(form);
	// @ts-expect-error: and at least one of them
	wordForm.inputs.choose.card({ ...form, wrong: [] });
	// @ts-expect-error: an input that offers options needs a task with options
	selectOption.ask(rules);
	const withOptions = (): SelectOptionTask => ({ prompt, right: ['a'], options: [{ text: 'a', right: true }, { text: 'b', right: false }], layout: 'inline' });
	selectOption.ask({ ...rules, build: withOptions });
	enterAnswer.ask({ ...rules, build: withOptions });
}
