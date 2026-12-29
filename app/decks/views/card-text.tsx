import { useContext } from 'preact/hooks';

import type { StoredCard } from '../../../shared/decks/cards';
import { DECK_LABELS as L, dueText } from '../../labels';
import type { OpenCard } from '../../practice/exercise';
import { scheduleOf, waitOf } from '../../practice/schedule';
import { taskOf } from '../cards';
import { markOf } from '../store';
import { CardDisplay } from './display';

export function CardText({ card }: { card: OpenCard }) {
	const { prompt, right } = taskOf(card, useContext(CardDisplay));
	return (
		<>
			<span lang="lt" class="base">
				{prompt.subject}
			</span>
			{` — ${prompt.label}: `}
			<span lang="lt" class="forms">
				{right.join(', ')}
			</span>
		</>
	);
}

/** When the card is due; nothing for a card never answered. */
export function Due({ card }: { card: StoredCard }) {
	const now = new Date();
	const schedule = scheduleOf(card, now);
	if (!schedule) return null;
	const wait = waitOf(schedule, now);
	return <span class="due">{dueText('days' in wait ? wait.days : 0)}</span>;
}

/** The mark of a card and, unless it is out of study, when it is due: `Sunki, rytoj`. */
export function Mark({ card }: { card: StoredCard }) {
	const mark = markOf(card);
	const named = mark ? <span class={`mark ${mark}`}>{L.marks[mark]}</span> : null;
	if (mark === 'retired') return named;
	return (
		<>
			{named}
			{named ? ', ' : null}
			<Due card={card} />
		</>
	);
}
