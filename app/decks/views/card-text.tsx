import { useContext } from 'preact/hooks';

import type { StoredCard } from '../../../shared/decks/cards';
import { DECK_LABELS as L } from '../../labels';
import type { OpenCard } from '../../practice/exercise';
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

export function Mark({ card }: { card: StoredCard }) {
	const mark = markOf(card);
	return mark ? <span class={`mark ${mark}`}>{L.marks[mark]}</span> : null;
}
