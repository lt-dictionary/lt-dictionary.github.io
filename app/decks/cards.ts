import type { StoredCard } from '../../shared/decks/cards';
import * as exercises from '../exercises';
import type { AnyExercise, OpenCard } from '../practice/exercise';
import { AS_STORED, type Display, firstWords, type Task } from '../practice/task';

const byId = new Map<string, AnyExercise>(Object.values(exercises).map((exercise) => [exercise.id, exercise]));

/** Null for a card this version of the page cannot show, such as one a later version added. */
export const openCard = (card: StoredCard): OpenCard | null => byId.get(card.exercise)?.open(card) ?? null;

/** What a card asks and its answers, outside a session; as the exports write it, unless a page gives its display. */
export const taskOf = (open: OpenCard, display: Display = AS_STORED): Task => open.show(firstWords(display)).task;
