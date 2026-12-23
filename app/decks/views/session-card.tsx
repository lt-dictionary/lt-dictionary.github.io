import { check, compare, type Exercise, type Letter } from 'lt-sentence';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { DECK_LABELS as L } from '../../labels';
import { drawWords, hintOf, RANDOM, type Segment, setOf, type Words, wordsOf } from '../hints';
import { sessions } from '../page';
import { answer, chooseWord, cryptoRandom, finished, type Session } from '../session';
import type { Card } from '../store';

/** A phrase card's answer has one slot per word, so that each word may be any of its forms. */
const exerciseOf = (card: Card) => ({ answer: card.parts ? card.parts.map((part) => part.forms) : [card.forms] }) as unknown as Exercise;

type Props = { card: Card; session: Session; onShow: (session: Session) => void };

/**
 * The card first in a session's queue. The page renders a new one, under a new key, for every card
 * shown. A word chosen in the hint is saved with the session at once, so that it holds for the
 * later cards and after the tab is closed.
 */
export function SessionCard({ card, session: started, onShow }: Props) {
	const [session, setSession] = useState(started);
	// A word drawn for this card is kept while it is shown, whatever else is chosen meanwhile.
	const drawn = useRef<Words | null>(null);
	const choices = session.words ?? {};
	const set = setOf(card);
	let words = choices;
	if (set !== undefined && choices[set] === RANDOM) {
		if (!drawn.current) drawn.current = drawWords(card, choices, cryptoRandom);
		words = { ...choices, [set]: drawn.current[set] };
	}
	const choose = (chosenSet: string, word: string) => {
		const next = chooseWord(session, chosenSet, word);
		sessions.save(next);
		setSession(next);
	};
	const hint: HintProps = { card, words, choices, onChoose: choose };
	return (
		<>
			<h2 tabIndex={-1}>{`${L.remaining} ${session.queue.length} ${L.of} ${session.cards.length}`}</h2>
			{session.mode === 'write' ? (
				<WriteCard card={card} session={session} onShow={onShow} hint={hint} />
			) : (
				<>
					<CardHint {...hint} />
					<p class="form-label" id="card-label">
						{card.label}
					</p>
					<Flashcard card={card} session={session} onShow={onShow} />
				</>
			)}
		</>
	);
}

/** The field of `Rašymas`, rendered where the hint has its blank. */
type Field = (card: Card) => ComponentChildren;

type HintProps = { card: Card; words: Words; choices: Words; onChoose: (set: string, word: string) => void; field?: Field };

/** The base form and the hint; the word of a set opens its choices, and the number mark shows its numeral. */
function CardHint({ card, words, choices, onChoose, field }: HintProps) {
	const [numeral, setNumeral] = useState(false);
	const [open, setOpen] = useState(false);
	const [announced, setAnnounced] = useState('');
	const wordButton = useRef<HTMLButtonElement>(null);
	const hint = hintOf(card, words);
	const close = () => {
		setOpen(false);
		wordButton.current?.focus();
	};
	if ('label' in hint)
		return (
			<p class="exercise">
				<span lang="lt">{card.baseForm}</span>
				{' — '}
				{field ? field(card) : null}
			</p>
		);
	const slot = hint.segments.find((segment): segment is Extract<Segment, { set: string }> => 'set' in segment);
	return (
		<>
			<p class="exercise">
				<span lang="lt">{card.baseForm}</span>
				{' — '}
				<span lang="lt" class="hint">
					{hint.segments.map((segment) =>
						'text' in segment ? (
							segment.text
						) : 'set' in segment ? (
							<button type="button" class="hint-word" aria-expanded={open} aria-controls="word-choices" ref={wordButton} onClick={() => setOpen(!open)}>
								{segment.word}
							</button>
						) : field ? (
							field(card)
						) : (
							'___'
						)
					)}
				</span>
				{hint.mark ? (
					<>
						{' '}
						<button type="button" class="number-mark" aria-expanded={numeral} aria-controls="numeral" onClick={() => setNumeral(!numeral)}>
							{hint.mark}
						</button>
					</>
				) : null}
			</p>
			{slot && open ? (
				<WordChoices
					set={slot.set}
					chosen={choices[slot.set] === RANDOM ? RANDOM : slot.word}
					onChoose={(word) => {
						onChoose(slot.set, word);
						setAnnounced(word === RANDOM ? L.randomWord : word);
						close();
					}}
					onClose={close}
				/>
			) : null}
			<p class="visually-hidden" role="status" aria-live="polite">
				{announced}
			</p>
			{hint.mark ? (
				<p id="numeral" class="numeral" role="status" aria-live="polite">
					{numeral ? <span lang="lt">{hint.numeral}</span> : null}
				</p>
			) : null}
		</>
	);
}

/**
 * The words of a set and `Atsitiktinai`, as buttons: the arrow keys move between them, Enter or
 * Space chooses, Escape closes without a change. Radios would choose on every arrow key.
 */
function WordChoices({ set, chosen, onChoose, onClose }: { set: string; chosen: string; onChoose: (word: string) => void; onClose: () => void }) {
	const group = useRef<HTMLFieldSetElement>(null);
	const options = [...wordsOf(set), RANDOM];
	useLayoutEffect(() => {
		group.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
	}, []);
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			return onClose();
		}
		const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		const buttons = [...group.current!.querySelectorAll('button')];
		const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
		buttons[(at + step + buttons.length) % buttons.length].focus();
	};
	return (
		<fieldset id="word-choices" class="word-choices" ref={group} onKeyDown={onKeyDown}>
			<legend>{L.chooseWord}</legend>
			{options.map((word) => (
				<button type="button" key={word} aria-pressed={word === chosen} lang={word === RANDOM ? undefined : 'lt'} onClick={() => onChoose(word)}>
					{word === RANDOM ? L.randomWord : word}
				</button>
			))}
		</fieldset>
	);
}

function WriteCard({ card, session, onShow, hint }: Props & { hint: HintProps }) {
	const [next, setNext] = useState<Session | null>(null);
	const [right, setRight] = useState(false);
	const [typed, setTyped] = useState('');
	const input = useRef<HTMLInputElement>(null);
	const nextButton = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => input.current?.focus(), []);
	useLayoutEffect(() => {
		if (next) nextButton.current?.focus();
	}, [next]);
	// The label is the field's placeholder; a screen reader gets it as the field's description.
	const field: Field = (shown) => (
		<input
			id="answer"
			type="text"
			autocomplete="off"
			autocapitalize="none"
			spellcheck={false}
			lang="lt"
			aria-label={L.prompt}
			aria-describedby="card-label"
			placeholder={shown.label}
			size={shown.label.length + 2}
			readOnly={next !== null}
			ref={input}
		/>
	);
	return (
		<>
			<form
				class="answer-form"
				onSubmit={(event) => {
					event.preventDefault();
					if (next) return;
					const given = input.current!.value;
					const isRight = check(exerciseOf(card), given);
					const after = answer(session, isRight);
					sessions.save(after);
					setRight(isRight);
					setTyped(given);
					setNext(after);
				}}
			>
				<CardHint {...hint} field={field} />
				<span id="card-label" class="visually-hidden">
					{card.label}
				</span>
				<button type="submit" disabled={next !== null}>
					{L.check}
				</button>
			</form>
			<p class={next ? `result ${right ? 'right' : 'wrong'}` : 'result'} role="status" aria-live="polite">
				{next ? right ? L.right : <WrongAnswer card={card} /> : null}
			</p>
			{next && !right ? <AnswerComparison card={card} typed={typed} /> : null}
			<button type="button" class="next" hidden={next === null} ref={nextButton} onClick={() => onShow(next!)}>
				{next && finished(next) ? L.finish : L.next}
			</button>
		</>
	);
}

function WrongAnswer({ card }: { card: Card }) {
	return (
		<>
			{`${L.wrong} ${L.answer} `}
			<span lang="lt" class="answer">
				{card.forms.join(', ')}
			</span>
		</>
	);
}

/** Hidden from screen readers, which would read the letters one by one; the result above names the right answer. */
function AnswerComparison({ card, typed }: { card: Card; typed: string }) {
	const comparison = compare(exerciseOf(card), typed);
	return (
		<div class="comparison" aria-hidden="true">
			<span>{L.typed}</span>
			<span lang="lt">{markedLetters(comparison.typed, 'wrong')}</span>
			<span>{L.expected}</span>
			<span lang="lt">{markedLetters(comparison.right, 'missing')}</span>
		</div>
	);
}

const markedLetters = (letters: Letter[], markClass: string) => letters.map(({ text, mark }) => (mark === 'same' ? text : <span class={markClass}>{text}</span>));

function Flashcard({ card, session, onShow }: Props) {
	const [revealed, setRevealed] = useState(false);
	const reveal = useRef<HTMLButtonElement>(null);
	const good = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => (revealed ? good : reveal).current?.focus(), [revealed]);
	return (
		<>
			<button type="button" hidden={revealed} ref={reveal} onClick={() => setRevealed(true)}>
				{L.reveal}
			</button>
			<p class="result" role="status" aria-live="polite">
				{revealed ? (
					<span lang="lt" class="answer">
						{card.forms.join(', ')}
					</span>
				) : null}
			</p>
			<p class="actions" hidden={!revealed}>
				<button type="button" onClick={() => onShow(answer(session, false))}>
					{L.again}
				</button>{' '}
				<button type="button" ref={good} onClick={() => onShow(answer(session, true))}>
					{L.good}
				</button>
			</p>
		</>
	);
}
