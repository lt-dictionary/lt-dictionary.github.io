/** The ways of answering, with the texts of the site and the rules by which a Lithuanian answer is right. */
import { check, compare, type Exercise } from 'lt-sentence';
import { h } from 'preact';

import { WAY_NAMES } from '../../../shared/decks/labels';
import { CHECK_MARK, HINT } from '../../../shared/icons';
import { withoutStress } from '../../../shared/spelling';
import { DECK_LABELS as L } from '../../labels';
import { createEnterAnswer, type EnterAnswerOptions } from '../../practice/inputs/enter-answer';
import { createSelectOption } from '../../practice/inputs/select-option';
import { Icon } from '../../ui/icon';

const texts = { lang: 'lt', chooseWord: L.chooseWord, randomWord: L.randomWord, right: L.right, wrong: L.wrong, answer: L.answer };

export const promptTexts = texts;

/** The engine reads nothing but the answer of an exercise when it checks one. */
const exerciseOf = (right: readonly string[]) => ({ answer: [right] }) as unknown as Exercise;

const typing: Omit<EnterAnswerOptions, 'id' | 'title' | 'boxes'> = {
	letters: ['ą', 'č', 'ę', 'ė', 'į', 'š', 'ų', 'ū', 'ž'],
	icons: { check: () => h(Icon, { icon: CHECK_MARK }), open: () => h(Icon, { icon: HINT }) },
	texts: {
		...texts,
		letters: L.letters,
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

export const enterAnswer = createEnterAnswer({ ...typing, id: 'enter-answer', title: WAY_NAMES.typing, boxes: 'when-opened' });

export const enterLetters = createEnterAnswer({ ...typing, id: 'enter-letters', title: WAY_NAMES.inBoxes, boxes: 'always' });

export const selectOption = createSelectOption({ id: 'select-option', title: WAY_NAMES.choosing, texts: { ...texts, choose: L.chooseOption } });

export const selectSyllable = createSelectOption({ id: 'select-syllable', title: WAY_NAMES.markingStress, texts: { ...texts, choose: L.chooseSyllable } });
