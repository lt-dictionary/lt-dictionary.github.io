/** The ways of answering, with the texts of the site and the rules by which a Lithuanian answer is right. */
import { check, compare, type Exercise } from 'lt-sentence';

import { DECK_LABELS as L } from '../../labels';
import { createEnterAnswer } from '../../practice/inputs/enter-answer';
import { createSelectOption } from '../../practice/inputs/select-option';

const texts = { lang: 'lt', chooseWord: L.chooseWord, randomWord: L.randomWord, right: L.right, wrong: L.wrong, answer: L.answer };

export const promptTexts = texts;

/** The engine reads nothing but the answer of an exercise when it checks one. */
const exerciseOf = (right: readonly string[]) => ({ answer: [right] }) as unknown as Exercise;

export const enterAnswer = createEnterAnswer({
	texts: { ...texts, title: L.enterAnswer, prompt: L.prompt, check: L.check, typed: L.typed, expected: L.expected },
	isRight: (right, given) => check(exerciseOf(right), given),
	compare: (right, given) => compare(exerciseOf(right), given)
});

export const selectOption = createSelectOption({ texts: { ...texts, title: L.selectOption, choose: L.chooseOption } });
