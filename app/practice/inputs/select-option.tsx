import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { moveWithArrows } from '../arrow-keys';
import { type AnswerEvents, type AnswerInput, defineInput } from '../exercise';
import { PromptLine, type PromptTexts } from '../prompt-line';
import { ResultLine, type ResultTexts } from '../result-line';
import { shuffled } from '../shuffled';
import type { SelectOptionTask } from '../task';

/** `choose`: the name of the group of options. */
export type SelectOptionOptions = { id: string; title: string; texts: PromptTexts & ResultTexts & { choose: string } };

/** The learner presses one of the options; the press is the answer. */
export function createSelectOption({ id, title, texts }: SelectOptionOptions): AnswerInput<SelectOptionTask> {
	function SelectOption({ task, random, onChooseWord, onAnswer }: AnswerEvents & { task: SelectOptionTask }) {
		// Places and not options: a changed word of the prompt brings a new task, and the options must stay where they are.
		const [order] = useState(() => {
			const places = task.options.map((_, i) => i);
			return task.layout === 'inline' ? places : shuffled(places, random);
		});
		const [chosen, setChosen] = useState<number | null>(null);
		const group = useRef<HTMLFieldSetElement>(null);
		const line = useRef<HTMLDivElement>(null);
		// The group and not an option takes the focus, so that a key pressed twice on the card before answers nothing.
		// The focus scrolls a low screen to the options, which mean nothing without the line above them.
		useLayoutEffect(() => {
			group.current?.focus();
			line.current?.scrollIntoView({ block: 'nearest' });
		}, []);
		const answered = chosen !== null;
		return (
			<>
				<div ref={line}>
					<PromptLine prompt={task.prompt} texts={texts} onChooseWord={onChooseWord} />
				</div>
				<p class="form-label">{task.prompt.label}</p>
				<fieldset class={`options ${task.layout}`} tabIndex={-1} ref={group} onKeyDown={(event) => moveWithArrows(event, group.current!)}>
					<legend>{texts.choose}</legend>
					{order.map((i) => {
						const { text, right, solved = text } = task.options[i];
						const mark = !answered ? null : right ? 'right' : i === chosen ? 'wrong' : null;
						return (
							<button
								type="button"
								key={i}
								class={mark ? `option ${mark}` : 'option'}
								lang={texts.lang}
								disabled={answered}
								onClick={() => {
									if (answered) return;
									setChosen(i);
									onAnswer({ right, revealed: 0 });
								}}
							>
								{answered ? solved : text}
								{mark ? <span class="sign" aria-hidden="true">{mark === 'right' ? ' ✓' : ' ✗'}</span> : null}
							</button>
						);
					})}
				</fieldset>
				<ResultLine right={chosen === null ? null : task.options[chosen].right} answers={task.right} texts={texts} />
			</>
		);
	}

	return defineInput({ id, title, View: SelectOption });
}
