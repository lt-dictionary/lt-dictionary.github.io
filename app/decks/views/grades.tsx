import { useLayoutEffect, useRef } from 'preact/hooks';

import type { Grade } from '../../../shared/decks/cards';
import { DECK_LABELS as L } from '../../labels';
import { Button } from '../../ui/button';

const GRADES: Grade[] = ['again', 'hard', 'good', 'easy'];

/** The learner's own grade of an answer, as in Anki; a press goes on to the next card. `focused`: the grade that takes the focus when the buttons appear. */
export function Grades({ focused, onGrade }: { focused?: Grade; onGrade: (grade: Grade) => void }) {
	const target = useRef<HTMLButtonElement>(null);
	useLayoutEffect(() => target.current?.focus(), []);
	return (
		<div class="grades" role="group" aria-labelledby="grades-label">
			<p id="grades-label">{L.howItWent}</p>
			{GRADES.map((grade) => (
				<Button kind="outlined" class={`grade ${grade}`} key={grade} innerRef={grade === focused ? target : undefined} onClick={() => onGrade(grade)}>
					{L.grades[grade]}
				</Button>
			))}
		</div>
	);
}
