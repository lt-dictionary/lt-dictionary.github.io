import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { type AnswerEvents, type AnswerInput, defineInput } from '../exercise';
import { type Box, boxesOf, boxRows, countOpened, fit, keepOpened, NOTHING_OPENED, openNext } from '../letters';
import { PromptLine, type PromptTexts } from '../prompt-line';
import { ResultLine, type ResultTexts } from '../result-line';
import type { NonEmpty, Task } from '../task';

type Letter = { text: string; mark: 'same' | 'wrong' };
type Right = NonEmpty<string>;

export type EnterAnswerOptions = {
	id: string;
	title: string;
	/** Boxes for the letters from the start, or in place of the field once a letter is opened. */
	boxes: 'always' | 'when-opened';
	texts: PromptTexts &
		ResultTexts & {
			prompt: string;
			check: string;
			typed: string;
			expected: string;
			openFirst: string;
			openAnother: string;
			nothingToOpen: string;
			openedLetter: (place: number, of: number, letter: string) => string;
			openedCount: (opened: number, of: number) => string;
			repeated: string;
			letterCount: (count: number) => string;
		};
	isRight: (right: Right, given: string) => boolean;
	/** The typed answer and the closest right one, letter by letter. */
	compare: (right: Right, given: string) => { typed: Letter[]; right: Letter[] };
	/** An answer as it is typed: without the marks that the check leaves out, in the same letter case. */
	plain: (text: string) => string;
};

/** The learner types the answer into the blank of the prompt, and may open its letters one by one. */
export function createEnterAnswer({ id, title, boxes: whenBoxes, texts, isRight, compare, plain }: EnterAnswerOptions): AnswerInput<Task> {
	function EnterAnswer({ task, onChooseWord, onAnswer }: AnswerEvents & { task: Task }) {
		const [answered, setAnswered] = useState<{ given: string; right: boolean; note: string } | null>(null);
		const [text, setText] = useState('');
		const [caret, setCaret] = useState(0);
		const [opened, setOpened] = useState(NOTHING_OPENED);
		const [said, setSaid] = useState<{ text: string; visible: boolean } | null>(null);
		const input = useRef<HTMLInputElement>(null);
		useLayoutEffect(() => input.current?.focus(), []);
		const { label } = task.prompt;
		const answers = task.right.map(plain);
		const boxes = boxesOf(answers);
		const letterCount = boxes.reduce((sum, length) => sum + length, 0);
		const boxed = whenBoxes === 'always' || opened.places.length > 0;
		const settled = (typed: string) => (boxed ? fit(keepOpened(plain(typed), text, opened), boxes) : typed);

		/** The field is written at once and not by the next drawing, which an edit that is undone would not cause. */
		const write = (next: string) => {
			const field = input.current!;
			if (field.value !== next) field.value = next;
			setText(next);
			setCaret(field.selectionStart ?? next.length);
		};
		// A press lands on a letter of the invisible text that has nothing to do with the box pressed.
		const toEnd = () => {
			if (!boxed) return;
			const field = input.current!;
			field.setSelectionRange(field.value.length, field.value.length);
			setCaret(field.value.length);
		};
		const onInput = (event: InputEvent) => {
			setSaid(null);
			// Changing the text in the middle of a composition breaks it off; compositionend settles the text.
			write(event.isComposing ? input.current!.value : settled(input.current!.value));
		};
		const openLetter = () => {
			const typed = settled(input.current!.value);
			const next = isRight(task.right, typed) ? { text: typed, opened } : openNext(answers, typed, opened);
			const place = next.opened.places[next.opened.places.length - 1];
			setOpened(next.opened);
			setSaid(next.opened === opened ? { text: texts.nothingToOpen, visible: true } : { text: texts.openedLetter(place + 1, letterCount, next.text.slice(-1)), visible: false });
			write(next.text);
			input.current!.focus();
			input.current!.setSelectionRange(next.text.length, next.text.length);
			setCaret(next.text.length);
		};

		// Preact lowers the case of an event's name only when `window` has its handler, which this event lacks: onCompositionEnd would never be called.
		const compositionEnd = { oncompositionend: () => write(settled(input.current!.value)) };

		// The label is the field's placeholder; a screen reader gets it as the field's description.
		const field = (
			<span class={boxed ? 'letter-field' : undefined}>
				<input
					id="answer"
					class={boxed ? undefined : 'form-control'}
					type="text"
					autocomplete="off"
					autocapitalize="none"
					spellcheck={false}
					lang={texts.lang}
					aria-label={texts.prompt}
					aria-describedby={boxed ? 'card-label letter-count' : 'card-label'}
					placeholder={boxed ? undefined : label}
					size={label.length + 2}
					readOnly={answered !== null}
					ref={input}
					onInput={onInput}
					{...compositionEnd}
					onFocus={toEnd}
					onClick={toEnd}
					onKeyUp={() => setCaret(input.current!.selectionStart ?? 0)}
				/>
				{boxed ? <LetterBoxes rows={boxRows(fit(plain(text), boxes), caret, boxes, opened)} /> : null}
			</span>
		);
		return (
			<>
				<form
					class="answer-form"
					onSubmit={(event) => {
						event.preventDefault();
						if (answered) return;
						const given = settled(input.current!.value);
						const right = isRight(task.right, given);
						const count = countOpened(opened, right, given, boxes);
						const notes: string[] = [];
						if (count.opened) notes.push(texts.openedCount(count.opened, count.of));
						if (right && count.opened === count.of) notes.push(texts.repeated);
						setSaid(null);
						setAnswered({ given, right, note: notes.join(' ') });
						onAnswer({ right, revealed: count.opened ? count.opened / count.of : 0 });
					}}
				>
					<PromptLine prompt={task.prompt} texts={texts} onChooseWord={onChooseWord} field={field} />
					{boxed ? (
						<p id="card-label" class="form-label">
							{label}
						</p>
					) : (
						<span id="card-label" class="visually-hidden">
							{label}
						</span>
					)}
					{boxed ? (
						<span id="letter-count" class="visually-hidden">
							{texts.letterCount(letterCount)}
						</span>
					) : null}
					<div class="answer-actions">
						<button type="submit" class="btn btn-primary" disabled={answered !== null}>
							{texts.check}
						</button>
						<button type="button" class="btn btn-outline-primary" disabled={answered !== null} onClick={openLetter}>
							{opened.places.length ? texts.openAnother : texts.openFirst}
						</button>
					</div>
					<p class={said?.visible ? 'letter-message' : 'visually-hidden'} role="status" aria-live="polite">
						{said?.text}
					</p>
				</form>
				<ResultLine right={answered && answered.right} answers={task.right} texts={texts} note={answered?.note} />
				{answered && !answered.right ? <Comparison right={task.right} given={answered.given} /> : null}
			</>
		);
	}

	/** Drawn under the invisible field, which a screen reader reads in their place. */
	function LetterBoxes({ rows }: { rows: Box[][] }) {
		return (
			<span class="letter-boxes" aria-hidden="true">
				{rows.map((row, i) => (
					<span class="letter-word" key={i}>
						{row.map(({ letter, opened, active }, j) => (
							<span key={j} class={`letter-box${opened ? ' opened' : ''}${active ? ' active' : ''}`}>
								{letter}
							</span>
						))}
					</span>
				))}
			</span>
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

	return defineInput({ id, title, View: EnterAnswer });
}

const marked = (letters: Letter[], markClass: string) => letters.map(({ text, mark }) => (mark === 'same' ? text : <span class={markClass}>{text}</span>));
