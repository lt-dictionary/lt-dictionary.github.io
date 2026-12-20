import { DECK_LABELS as L } from '../../labels';
import { type Card, markOf } from '../store';

export function CardText({ card }: { card: Card }) {
	return (
		<>
			<span lang="lt" class="base">
				{card.baseForm}
			</span>
			{` — ${card.label}: `}
			<span lang="lt" class="forms">
				{card.forms.join(', ')}
			</span>
		</>
	);
}

export function Mark({ card }: { card: Card }) {
	const mark = markOf(card);
	return mark ? <span class={`mark ${mark}`}>{L.marks[mark]}</span> : null;
}
