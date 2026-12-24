import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { type AnswerEvents, type AnswerInput, defineInput } from '../exercise';
import { PromptLine, type PromptTexts } from '../prompt-line';
import { ResultLine, type ResultTexts } from '../result-line';
import type { NonEmpty, Task } from '../task';

type Letter = { text: string; mark: 'same' | 'wrong' };
type Right = NonEmpty<string>;

export type EnterAnswerOptions = {
	texts: PromptTexts & ResultTexts & { title: string; prompt: string; check: string; typed: string; expected: string };
	isRight: (right: Right, given: string) => boolean;
	/** The typed answer and the closest right one, letter by letter. */
	compare: (right: Right, given: string) => { typed: Letter[]; right: Letter[] };
};

/** The learner types the answer into the blank of the prompt. */
export function createEnterAnswer({ texts, isRight, compare }: EnterAnswerOptions): AnswerInput<Task> {
	function EnterAnswer({ task, onChooseWord, onAnswer }: AnswerEvents & { task: Task }) {
		const [answered, setAnswered] = useState<{ given: string; right: boolean } | null>(null);
		const input = useRef<HTMLInputElement>(null);
		useLayoutEffect(() => input.current?.focus(), []);
		const { label } = task.prompt;
		// The label is the field's placeholder; a screen reader gets it as the field's description.
		const field = (
			<input
				id="answer"
				type="text"
				autocomplete="off"
				autocapitalize="none"
				spellcheck={false}
				lang={texts.lang}
				aria-label={texts.prompt}
				aria-describedby="card-label"
				placeholder={label}
				size={label.length + 2}
				readOnly={answered !== null}
				ref={input}
			/>
		);
		return (
			<>
				<form
					class="answer-form"
					onSubmit={(event) => {
						event.preventDefault();
						if (answered) return;
						const given = input.current!.value;
						const right = isRight(task.right, given);
						setAnswered({ given, right });
						onAnswer({ right, revealed: 0 });
					}}
				>
					<PromptLine prompt={task.prompt} texts={texts} onChooseWord={onChooseWord} field={field} />
					<span id="card-label" class="visually-hidden">
						{label}
					</span>
					<button type="submit" disabled={answered !== null}>
						{texts.check}
					</button>
				</form>
				<ResultLine right={answered && answered.right} answers={task.right} texts={texts} />
				{answered && !answered.right ? <Comparison right={task.right} given={answered.given} /> : null}
			</>
		);
	}

	/** Hidden from screen readers, which would read the letters one by one; the result above names the right answer. */
	function Comparison({ right, given }: { right: Right; given: string }) {
		const letters = compare(right, given);
		return (
			<div class="comparison" aria-hidden="true">
				<span>{texts.typed}</span>
				<span lang={texts.lang}>{marked(letters.typed, 'wrong')}</span>
				<span>{texts.expected}</span>
				<span lang={texts.lang}>{marked(letters.right, 'missing')}</span>
			</div>
		);
	}

	return defineInput({ id: 'enter-answer', title: texts.title, View: EnterAnswer });
}

const marked = (letters: Letter[], markClass: string) => letters.map(({ text, mark }) => (mark === 'same' ? text : <span class={markClass}>{text}</span>));
