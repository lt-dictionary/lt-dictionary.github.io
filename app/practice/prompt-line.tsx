import { type ComponentChildren, Fragment } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { moveWithArrows } from './arrow-keys';
import { BLANK, type Prompt, RANDOM, type WordSegment } from './task';

/** `lang`: the language of the prompt and the answers. */
export type PromptTexts = { lang: string; chooseWord: string; randomWord: string };

type Props = { prompt: Prompt; texts: PromptTexts; onChooseWord: (set: string, word: string) => void; /** Stands in the blank, or after the subject of a prompt without segments. */ field?: ComponentChildren };

/** The subject and the line that calls for the answer; a word of a set opens its choices, and a mark shows its detail. */
export function PromptLine({ prompt: { subject, segments, given }, texts, onChooseWord, field }: Props) {
	const [openMark, setOpenMark] = useState<number | null>(null);
	const [openWord, setOpenWord] = useState<number | null>(null);
	const [announced, setAnnounced] = useState('');
	const opener = useRef<HTMLButtonElement | null>(null);
	const close = () => {
		setOpenWord(null);
		opener.current?.focus();
	};
	const word = openWord === null ? undefined : segments[openWord];
	const mark = openMark === null ? undefined : segments[openMark];
	return (
		<>
			<p class="exercise">
				<span lang={texts.lang}>{subject}</span>
				{' — '}
				{segments.length ? (
					<span lang={texts.lang} class="hint">
						{segments.map((segment, i) => {
							switch (segment.kind) {
								case 'text':
									return segment.text;
								case 'question':
									return <span class="case-question">{segment.text}</span>;
								case 'word':
									return (
										<button
											type="button"
											class="hint-word"
											aria-expanded={openWord === i}
											aria-controls="word-choices"
											onClick={(event) => {
												opener.current = event.currentTarget;
												setOpenWord(openWord === i ? null : i);
											}}
										>
											{segment.word}
										</button>
									);
								case 'mark':
									return (
										<button type="button" class="number-mark" aria-expanded={openMark === i} aria-controls="numeral" onClick={() => setOpenMark(openMark === i ? null : i)}>
											{segment.text}
										</button>
									);
								case 'blank':
									// By its key and not its place: a segment before it can come and go, and what was typed must stay.
									return <Fragment key="blank">{field ?? given ?? BLANK}</Fragment>;
							}
						})}
					</span>
				) : (
					(field ?? (given ? <span lang={texts.lang}>{given}</span> : null))
				)}
			</p>
			{word?.kind === 'word' ? (
				<WordChoices
					segment={word}
					texts={texts}
					onChoose={(chosen) => {
						onChooseWord(word.set, chosen);
						setAnnounced(chosen === RANDOM ? texts.randomWord : chosen);
						close();
					}}
					onClose={close}
				/>
			) : null}
			<p class="visually-hidden" role="status" aria-live="polite">
				{announced}
			</p>
			{segments.some((segment) => segment.kind === 'mark') ? (
				<p id="numeral" class="numeral" role="status" aria-live="polite">
					{mark?.kind === 'mark' ? <span lang={texts.lang}>{mark.detail}</span> : null}
				</p>
			) : null}
		</>
	);
}

/**
 * The words of a set and the choice of a random one, as buttons: the arrow keys move between them,
 * Enter or Space chooses, Escape closes without a change. Radios would choose on every arrow key.
 */
function WordChoices({ segment, texts, onChoose, onClose }: { segment: WordSegment; texts: PromptTexts; onChoose: (word: string) => void; onClose: () => void }) {
	const group = useRef<HTMLFieldSetElement>(null);
	const pressed = segment.atRandom ? RANDOM : segment.word;
	useLayoutEffect(() => {
		group.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
	}, []);
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key !== 'Escape') return moveWithArrows(event, group.current!);
		event.preventDefault();
		onClose();
	};
	return (
		<fieldset id="word-choices" class="word-choices" ref={group} onKeyDown={onKeyDown}>
			<legend>{texts.chooseWord}</legend>
			{[...segment.options, RANDOM].map((word) => (
				<button type="button" class="btn btn-outline-primary" key={word} aria-pressed={word === pressed} lang={word === RANDOM ? undefined : texts.lang} onClick={() => onChoose(word)}>
					{word === RANDOM ? texts.randomWord : word}
				</button>
			))}
		</fieldset>
	);
}
