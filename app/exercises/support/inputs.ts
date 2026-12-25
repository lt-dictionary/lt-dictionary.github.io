/** The ways of answering, with the texts of the site and the rules by which a Lithuanian answer is right. */
import { check, compare, type Exercise } from 'lt-sentence';

import { withoutStress } from '../../../shared/spelling';
import { DECK_LABELS as L } from '../../labels';
import { createEnterAnswer, type EnterAnswerOptions } from '../../practice/inputs/enter-answer';
import { createSelectOption } from '../../practice/inputs/select-option';

const texts = { lang: 'lt', chooseWord: L.chooseWord, randomWord: L.randomWord, right: L.right, wrong: L.wrong, answer: L.answer };

export const promptTexts = texts;

/** The engine reads nothing but the answer of an exercise when it checks one. */
const exerciseOf = (right: readonly string[]) => ({ answer: [right] }) as unknown as Exercise;

const typing: Omit<EnterAnswerOptions, 'id' | 'title' | 'boxes'> = {
	texts: {
		...texts,
		prompt: L.prompt,
		check: L.check,
		typed: L.typed,
		expected: L.expected,
		openFirst: L.openFirstLetter,
		openAnother: L.openAnotherLetter,
		nothingToOpen: L.noLetterToOpen,
		openedLetter: (place, of, letter) => `${L.letter} ${place} ${L.of} ${of}: ${letter}`,
		openedCount: (opened, of) => `${L.openedLetters} ${opened} ${L.of} ${of}.`,
		repeated: L.cardRepeated,
		letterCount: (count) => `${L.letterCount} ${count}`
	},
	isRight: (right, given) => check(exerciseOf(right), given),
	compare: (right, given) => compare(exerciseOf(right), given),
	plain: withoutStress
};

export const enterAnswer = createEnterAnswer({ ...typing, id: 'enter-answer', title: L.enterAnswer, boxes: 'when-opened' });

export const enterLetters = createEnterAnswer({ ...typing, id: 'enter-letters', title: L.enterLetters, boxes: 'always' });

export const selectOption = createSelectOption({ id: 'select-option', title: L.selectOption, texts: { ...texts, choose: L.chooseOption } });

export const selectSyllable = createSelectOption({ id: 'select-syllable', title: L.selectSyllable, texts: { ...texts, choose: L.chooseSyllable } });
