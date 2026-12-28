/**
 * How an exercise is written. An exercise asks through one or more ways of answering: `input.ask`
 * ties the parameters of a card to the task that input needs, so that a pair of exercise and input
 * that does not exist cannot be written. The rest of the app sees every exercise as `AnyExercise`.
 */
import { type ComponentChildren, type ComponentType, h } from 'preact';

import type { AnswerResult, NewCard, StoredCard } from '../../shared/decks/cards';
import type { NonEmpty, ShowContext, Task } from './task';

export interface AnswerEvents {
	/** A whole number from 0 to `below - 1`. */
	random(below: number): number;
	/** Whether an answer that is typed gets its letters as buttons too. */
	letterKeys: boolean;
	onChooseWord(set: string, word: string): void;
	/** Called once, with the learner's answer. The session shows the button to the next card and moves the focus to it. */
	onAnswer(result: AnswerResult): void;
}

/** Shows the prompt, takes the answer and says whether it was right. The task is built again when a word of the prompt changes. */
export type AnswerView<T extends Task> = ComponentType<AnswerEvents & { task: T }>;

/** A card's place on the deck page: under the `heading` of its `group`, with its `label` and `answer`. */
export type CardRow = { group: string; heading: string; label: string; answer: NonEmpty<string> };

export type CardRules<P> = {
	/** What the card asks for, the same for each way of answering it. */
	subject: (params: P) => string;
	/** Ends the card's key after its subject; `~<exercise>~<input>` when absent. */
	keySuffix?: string;
	/** The parameters a stored card holds, or null for ones this version cannot show. */
	read: (stored: unknown) => P | null;
	describe: (params: P) => CardRow;
};

export interface ShownTask {
	task: Task;
	render(events: AnswerEvents): ComponentChildren;
}

export type Binding<P> = CardRules<P> & { inputId: string; inputTitle: string; show: (params: P, context: ShowContext) => ShownTask };

export interface AnswerInput<T extends Task> {
	id: string;
	title: string;
	// A method and not a free function of an input and rules, which would infer T from `build` and accept any task.
	ask<P>(rules: CardRules<P> & { build: (params: P, context: ShowContext) => T }): Binding<P>;
}

export interface OpenCard {
	input: { id: string; title: string };
	subject: string;
	row: CardRow;
	show(context: ShowContext): ShownTask;
}

export interface AnyExercise {
	id: string;
	title: string;
	/** Null for a card of another exercise, of an input this one lacks, or with parameters it cannot read. */
	open(card: StoredCard): OpenCard | null;
}

export interface ExerciseInput<P> {
	id: string;
	title: string;
	card(params: P): NewCard;
}

export interface Exercise<Ps> extends AnyExercise {
	inputs: { [K in keyof Ps]: ExerciseInput<Ps[K]> };
}

export function defineInput<T extends Task>({ id, title, View }: { id: string; title: string; View: AnswerView<T> }): AnswerInput<T> {
	return {
		id,
		title,
		ask: (rules) => ({
			...rules,
			inputId: id,
			inputTitle: title,
			show(params, context) {
				const task = rules.build(params, context);
				return { task, render: (events) => h(View, { ...events, task }) };
			}
		})
	};
}

export function defineExercise<Ps extends Record<string, unknown>>({ id, title, inputs }: { id: string; title: string; inputs: { [K in keyof Ps]: Binding<Ps[K]> } }): Exercise<Ps> {
	const byInput = new Map<string, Binding<unknown>>();
	const makers = {} as Exercise<Ps>['inputs'];
	for (const name of Object.keys(inputs) as (keyof Ps)[]) {
		const binding = inputs[name];
		const { inputId, inputTitle, keySuffix = `~${id}~${inputId}` } = binding;
		if (byInput.has(inputId)) throw new Error(`exercise ${id} asks through ${inputId} twice`);
		byInput.set(inputId, binding as Binding<unknown>);
		makers[name] = {
			id: inputId,
			title: inputTitle,
			card: (params) => ({ key: binding.subject(params) + keySuffix, exercise: id, input: inputId, params })
		};
	}
	return {
		id,
		title,
		inputs: makers,
		open(card) {
			const binding = card.exercise === id ? byInput.get(card.input) : undefined;
			const params = binding ? binding.read(card.params) : null;
			if (!binding || params === null) return null;
			return {
				input: { id: binding.inputId, title: binding.inputTitle },
				subject: binding.subject(params),
				row: binding.describe(params),
				show: (context) => binding.show(params, context)
			};
		}
	};
}
