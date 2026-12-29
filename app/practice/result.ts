import type { AnswerResult, Grade } from '../../shared/decks/cards';

/** The grade an answer has unless the learner gives another. */
export function automaticGrade({ right, revealed }: Pick<AnswerResult, 'right' | 'revealed'>): Grade {
	if (!right || revealed >= 1) return 'again';
	return revealed > 0 ? 'hard' : 'good';
}

export const gradeOf = (result: AnswerResult): Grade => result.self ?? automaticGrade(result);
