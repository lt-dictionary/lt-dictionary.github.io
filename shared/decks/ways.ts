/** The ways of answering a learner chooses among when adding forms of a word to a deck. */
import type { NewCard } from './cards';
import { choiceCard, choiceKey, formKey, type Forms, hasStressCard, lettersCard, lettersKey, stressCard, stressKey, typedCard, type WordFormParams, wrongForms } from './word-form';

export type Way = 'typing' | 'inBoxes' | 'choosing' | 'markingStress';

export const WAYS: readonly Way[] = ['typing', 'inBoxes', 'choosing', 'markingStress'];

const KEYS: Record<Way, (form: WordFormParams) => string> = { typing: formKey, inBoxes: lettersKey, choosing: choiceKey, markingStress: stressKey };

/** The key of the form's card in this way of answering, whether or not the form can have one. */
export const keyInWay = (way: Way, form: WordFormParams) => KEYS[way](form);

/**
 * The cards of the picked forms, without those that have no wrong option to offer or no second
 * syllable. `all`: every form of the word, from which the wrong options are drawn.
 */
export function cardsInWay(way: Way, picked: readonly WordFormParams[], all: readonly WordFormParams[], random: (below: number) => number): NewCard[] {
	if (way === 'markingStress') return picked.filter(hasStressCard).map(stressCard);
	if (way !== 'choosing') return picked.map(way === 'inBoxes' ? lettersCard : typedCard);
	const cards: NewCard[] = [];
	for (const form of picked) {
		const wrong = wrongForms(all, form.cell, random);
		if (wrong.length) cards.push(choiceCard(form, wrong as unknown as Forms));
	}
	return cards;
}
