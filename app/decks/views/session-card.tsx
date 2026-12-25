import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import type { AnswerResult, Grade } from '../../../shared/decks/cards';
import { promptTexts } from '../../exercises/support/inputs';
import { DECK_LABELS as L } from '../../labels';
import type { OpenCard } from '../../practice/exercise';
import { PromptLine } from '../../practice/prompt-line';
import { answer, chooseWord, cryptoRandom, finished, type Session } from '../../practice/session';
import { chosenWords, type NonEmpty } from '../../practice/task';
import { today } from '../../sentences/progress';
import { sessions } from '../page';
import { Button } from '../../ui/button';
import { Grades } from './grades';

type Props = { card: OpenCard; session: Session; onShow: (session: Session) => void };

/**
 * The card first in a session's queue. The page renders a new one, under a new key, for every card
 * shown. Each answer and each word chosen in the prompt is saved at once, so that it holds after the
 * tab is closed.
 */
export function SessionCard({ card, session: started, onShow }: Props) {
	const [session, setSession] = useState(started);
	const [result, setResult] = useState<AnswerResult | null>(null);
	// A word drawn for this card is kept while it is shown, whatever else is chosen meanwhile.
	const drawn = useRef<Record<string, string>>({});
	const nextButton = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => {
		if (result) nextButton.current?.focus();
	}, [result]);
	const draw = (set: string, options: NonEmpty<string>) => (drawn.current[set] = drawn.current[set] ?? options[cryptoRandom(options.length)]);
	const { task, render } = card.show(chosenWords(session.words ?? {}, draw));
	const dated = (given: AnswerResult): AnswerResult => ({ ...given, answeredAt: today() });
	const after = result && answer(session, result);
	const onChooseWord = (set: string, word: string) => {
		const chosen = chooseWord(session, set, word);
		sessions.save(result ? answer(chosen, result) : chosen);
		setSession(chosen);
	};
	const onAnswer = (given: AnswerResult) => {
		if (result) return;
		const first = dated(given);
		sessions.save(answer(session, first));
		setResult(first);
	};
	return (
		<>
			<h2 tabIndex={-1}>{`${L.remaining} ${session.queue.length} ${L.of} ${session.cards.length}`}</h2>
			{session.mode === 'flashcards' ? (
				<>
					<PromptLine prompt={task.prompt} texts={promptTexts} onChooseWord={onChooseWord} />
					<p class="form-label">{task.prompt.label}</p>
					<Flashcard answers={task.right} onGrade={(self) => onShow(answer(session, dated({ right: self !== 'again', revealed: 0, self })))} />
				</>
			) : (
				<>
					{render({ random: cryptoRandom, onChooseWord, onAnswer })}
					<Button kind="filled" class="next" hidden={!after} innerRef={nextButton} onClick={() => onShow(after!)}>
						{after && finished(after) ? L.finish : L.next}
					</Button>
					{result ? <Grades onGrade={(self) => onShow(answer(session, { ...result, self }))} /> : null}
				</>
			)}
		</>
	);
}

function Flashcard({ answers, onGrade }: { answers: NonEmpty<string>; onGrade: (grade: Grade) => void }) {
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
			{revealed ? <Grades focused="good" onGrade={onGrade} /> : null}
		</>
	);
}
