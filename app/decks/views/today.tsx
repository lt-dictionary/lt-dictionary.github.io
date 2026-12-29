import type { Deck } from '../../../shared/decks/store';
import type { StoredCard } from '../../../shared/decks/cards';
import { PLAY } from '../../../shared/icons';
import { DECK_LABELS as L, forTodayText, nextDayText } from '../../labels';
import { daysBetween, studyDay } from '../../practice/schedule';
import { cryptoRandom, type Mode, type Order, type Session, startSession } from '../../practice/session';
import { Button } from '../../ui/button';
import { openCard } from '../cards';
import { forToday, isStudied, nextDay } from '../store';

/** Every card the page can show, but those the learner took out of study. */
export const studiedCards = (deck: Deck) => deck.cards.filter((card) => openCard(card) && isStudied(card));

type Props = { deck: Deck; mode: Mode; order: Order; /** An unfinished session can be resumed in place of a new one. */ unfinished?: boolean; onShow: (session: Session) => void };

/** What the deck asks today, or when it asks next, and the buttons that start a session over that and over the whole deck. */
export function Today({ deck, mode, order, unfinished = false, onShow }: Props) {
	const now = new Date();
	const studied = studiedCards(deck);
	const { due, fresh } = forToday(deck, studied, now);
	const next = nextDay(deck, studied, now);
	const keysOf = (cards: StoredCard[]) => cards.map((card) => card.key);
	const start = (cards: StoredCard[]) => onShow(startSession(deck.id, keysOf(deck.cards), keysOf(cards), mode, order, cryptoRandom));
	const asked = [...due, ...fresh];
	return (
		<>
			<p class="today">{asked.length ? forTodayText(due.length, fresh.length) : L.dayDone}</p>
			{!asked.length && next ? <p>{nextDayText(next.day, daysBetween(studyDay(now), next.day), next.count)}</p> : null}
			<p class="actions">
				{asked.length ? (
					<Button icon={PLAY} kind={unfinished ? 'outlined' : 'filled'} onClick={() => start(asked)}>
						{unfinished ? L.startAgain : L.start}
					</Button>
				) : null}
				{asked.length ? ' ' : null}
				<Button kind="outlined" onClick={() => start(studied)}>
					{L.wholeDeck}
				</Button>
			</p>
		</>
	);
}
