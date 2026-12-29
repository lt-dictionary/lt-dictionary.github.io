/** A card as a deck stores it. Its exercise alone knows what `params` hold. */

export type Grade = 'again' | 'hard' | 'good' | 'easy';

/**
 * One answer to a card. `revealed`: the share of the answer shown before it was given, 0 to 1.
 * `self`: the grade, which outweighs `right`; a result kept from before every answer had one may lack it.
 */
export type AnswerResult = { right: boolean; revealed: number; self?: Grade; answeredAt?: string };

export type NewCard = { key: string; exercise: string; input: string; params: unknown };

/**
 * When a card is shown again. `step`: its place in the steps of minutes, absent once it is repeated after
 * days. `interval`: whole days, 0 in a step. `dueAt`: a calendar date, or in a step a time in UTC.
 */
export type Schedule = { step?: 'first' | 'second' | 'again'; interval: number; ease: number; dueAt: string };

/**
 * `results`: the first answer on each of the last days the card was answered, oldest first.
 * `schedule`: absent from a card never answered, and from one last answered before cards had a schedule.
 * `retiredAt`: when the learner took the card out of study by hand; no new session takes it.
 */
export type StoredCard = NewCard & { addedAt: string; results: AnswerResult[]; schedule?: Schedule; retiredAt?: string };
