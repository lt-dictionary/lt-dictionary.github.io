import type { AnswerResult, Grade } from '../../shared/decks/cards';

const GRADE_SCORE: Record<Grade, number> = { again: 0, hard: 0.5, good: 1, easy: 1 };

/** From 0 to 1. The learner's own grade outweighs the check; a revealed share of the answer lowers a right one. */
export function score({ right, revealed, self }: AnswerResult): number {
	if (self) return GRADE_SCORE[self];
	return right ? 1 - revealed : 0;
}

/** False brings the card back in the same session. */
export const passed = (result: AnswerResult) => score(result) > 0;
