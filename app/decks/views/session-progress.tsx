import { DECK_LABELS as L } from '../../labels';
import { progressOf, type Session } from '../../practice/session';
import { ProgressBar } from '../../ui/progress-bar';

/** The heading says to a screen reader what the bar shows. */
export function SessionProgress({ session }: { session: Session }) {
	const progress = progressOf(session);
	return (
		<div class="progress session-progress">
			<h2 class="visually-hidden">{`${L.remaining} ${session.queue.length} ${L.of} ${session.cards.length}`}</h2>
			<ProgressBar parts={(['right', 'repeat', 'open'] as const).map((kind) => ({ kind, text: L.progress[kind], count: progress[kind] }))} />
		</div>
	);
}
