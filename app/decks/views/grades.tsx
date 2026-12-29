import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import type { Grade, Schedule } from '../../../shared/decks/cards';
import { DECK_LABELS as L, waitText } from '../../labels';
import { after, waitOf } from '../../practice/schedule';
import { Button } from '../../ui/button';

const GRADES: Grade[] = ['again', 'hard', 'good', 'easy'];

const onControl = (target: EventTarget | null) => target instanceof Element && target.closest('a[href], button, input:not(:disabled), select, textarea') !== null;

type Props = {
	/** The card's schedule before the answer, undefined for a new card. */
	schedule: Schedule | undefined;
	/** The grade Enter gives, also when the focus is on no control. */
	automatic: Grade;
	onGrade: (grade: Grade) => void;
};

/** The grades of an answer, as in Anki, each with the time until the card is shown again; a press goes on to the next card. */
export function Grades({ schedule, automatic, onGrade }: Props) {
	const [now] = useState(() => new Date());
	const target = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => target.current?.focus(), []);
	// Not useEffect, which runs after the page is painted: a held Enter would come before it.
	useLayoutEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== 'Enter') return;
			const graded = !event.repeat && !onControl(event.target);
			// Enter still held down from the check would press the focused grade before the answer is read, and one that
			// gives a grade here would go on to the answer field of the next card.
			if (event.repeat || graded) event.preventDefault();
			if (graded) onGrade(automatic);
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [automatic, onGrade]);
	return (
		<div class="grades" role="group" aria-labelledby="grades-label">
			<p id="grades-label">{L.howItWent}</p>
			{GRADES.map((grade) => {
				const wait = waitText(waitOf(after(schedule, grade, now), now));
				return (
					<Button
						kind={grade === automatic ? 'filled' : 'outlined'}
						class={`grade ${grade}`}
						key={grade}
						aria-label={`${L.grades[grade]}, ${wait}`}
						innerRef={grade === automatic ? target : undefined}
						onClick={() => onGrade(grade)}
					>
						{L.grades[grade]} <span class="wait">{wait}</span>
					</Button>
				);
			})}
		</div>
	);
}
