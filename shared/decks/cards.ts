/** A card as a deck stores it. Its exercise alone knows what `params` hold. */

export type Grade = 'again' | 'hard' | 'good' | 'easy';

/**
 * One answer to a card. `revealed`: the share of the answer shown before it was given, 0 to 1.
 * `self`: the learner's own grade, which outweighs `right`. The score is computed from these facts and
 * never stored, so that a later formula applies to old results too.
 */
export type AnswerResult = { right: boolean; revealed: number; self?: Grade; answeredAt?: string };

export type NewCard = { key: string; exercise: string; input: string; params: unknown };
/**
 * `results`: the first answer in each of the deck's last sessions that included the card, oldest first.
 * `retiredAt`: when the learner took the card out of study by hand; no new session takes it.
 */
export type StoredCard = NewCard & { addedAt: string; results: AnswerResult[]; retiredAt?: string };
