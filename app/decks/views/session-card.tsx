import { useContext, useLayoutEffect, useRef, useState } from 'preact/hooks';

import type { AnswerResult, Grade, Schedule } from '../../../shared/decks/cards';
import { promptTexts } from '../../exercises/support/inputs';
import { DECK_LABELS as L } from '../../labels';
import type { OpenCard } from '../../practice/exercise';
import { PromptLine } from '../../practice/prompt-line';
import { automaticGrade } from '../../practice/result';
import { chooseWord, cryptoRandom, type Session } from '../../practice/session';
import { chosenWords, type NonEmpty } from '../../practice/task';
import { sessions } from '../page';
import type { Settings } from '../settings';
import { Button } from '../../ui/button';
import { type CardAct, CardMenu } from './card-menu';
import { CardDisplay } from './display';
import { Grades } from './grades';
import { SessionProgress } from './session-progress';

type CardProps = {
	card: OpenCard;
	/** Undefined for a card never answered. */
	schedule: Schedule | undefined;
	session: Session;
	settings: Settings;
	/** Given the session with another word chosen for its hints; the same card stays. */
	onWords: (session: Session) => void;
	/** Given the answer with its grade. */
	onAnswered: (result: AnswerResult) => void;
};

type Props = CardProps & {
	/** Another number for every card shown, also for one shown twice in a row. */
	step: number;
	onSettings: (settings: Settings) => void;
	/** An action on the card discards an answer checked but not graded. */
	onAct: (act: CardAct, session: Session) => void;
};

/** The card first in a session's queue. The bar above it stays from card to card, or its parts could not grow from their lengths before. */
export function SessionCard({ step, onSettings, onAct, ...shown }: Props) {
	const { session, settings } = shown;
	return (
		<div class="study-card">
			<div class="session-bar">
				<SessionProgress session={session} />
				<CardMenu settings={settings} onSettings={onSettings} onAct={(act) => onAct(act, session)} />
			</div>
			<ShownCard key={step} {...shown} />
		</div>
	);
}

/** A word chosen in the prompt is saved at once, so that it holds after the tab is closed; an answer counts once it is graded. */
function ShownCard({ card, schedule, session, settings, onWords, onAnswered }: CardProps) {
	const [result, setResult] = useState<AnswerResult | null>(null);
	// A word drawn for this card is kept while it is shown, whatever else is chosen meanwhile.
	const drawn = useRef<Record<string, string>>({});
	const draw = (set: string, options: NonEmpty<string>) => (drawn.current[set] = drawn.current[set] ?? options[cryptoRandom(options.length)]);
	const { task, render } = card.show(chosenWords(session.words ?? {}, draw, useContext(CardDisplay)));
	const onChooseWord = (set: string, word: string) => {
		const chosen = chooseWord(session, set, word);
		sessions.save(chosen);
		onWords(chosen);
	};
	const onAnswer = (given: AnswerResult) => {
		if (!result) setResult(given);
	};
	return (
		<>
			{session.mode === 'flashcards' ? (
				<>
					<PromptLine prompt={task.prompt} texts={promptTexts} onChooseWord={onChooseWord} />
					<p class="form-label">{task.prompt.label}</p>
					<Flashcard answers={task.right} schedule={schedule} onGrade={(self) => onAnswered({ right: self !== 'again', revealed: 0, self })} />
				</>
			) : (
				<>
					{render({ random: cryptoRandom, letterKeys: settings.letterKeys, onChooseWord, onAnswer })}
					{result ? <Grades schedule={schedule} automatic={automaticGrade(result)} onGrade={(self) => onAnswered({ ...result, self })} /> : null}
				</>
			)}
		</>
	);
}

function Flashcard({ answers, schedule, onGrade }: { answers: NonEmpty<string>; schedule: Schedule | undefined; onGrade: (grade: Grade) => void }) {
	const [revealed, setRevealed] = useState(false);
	const reveal = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => reveal.current?.focus(), []);
	return (
		<>
			<Button kind="filled" hidden={revealed} innerRef={reveal} onClick={() => setRevealed(true)}>
				{L.reveal}
			</Button>
			<p class="result" role="status" aria-live="polite">
				{revealed ? (
					<span lang="lt" class="answer">
						{answers.join(', ')}
					</span>
				) : null}
			</p>
			{revealed ? <Grades schedule={schedule} automatic="good" onGrade={onGrade} /> : null}
		</>
	);
}
