import { type Forms, formKey, readStressForm, STRESS, type WordFormParams } from '../../shared/decks/word-form';
import { withoutStress } from '../../shared/spelling';
import { type Syllables, syllablesOf } from '../../shared/syllables';
import { DECK_LABELS as L } from '../labels';
import { defineExercise } from '../practice/exercise';
import type { AtLeastTwo, Option } from '../practice/task';
import { hintOf } from './support/hints';
import { selectSyllable } from './support/inputs';

/** The first form of the cell and those that differ from it in their stress only: `važiúosim` is not one of `važiúosime`. */
function askedForms([first, ...others]: Forms): Forms {
	return [first, ...others.filter((form) => withoutStress(form) === withoutStress(first))];
}

function syllableOptions(forms: Forms): AtLeastTwo<Option> {
	const divided = forms.map(syllablesOf).filter((syllables): syllables is Syllables => syllables !== null);
	return divided[0].plain.map((text, i): Option => {
		const stressedHere = divided.filter(({ stressed }) => stressed === i)[0];
		return stressedHere ? { text, right: true, solved: stressedHere.marked[i] } : { text, right: false };
	}) as unknown as AtLeastTwo<Option>;
}

/**
 * The stressed syllable of a form: `gatvių` is shown as `ga` and `tvių`, and `ga` is right. The answers keep
 * their stress marks even for a learner who hides them, since the marks are the answer.
 */
export const stress = defineExercise({
	id: STRESS,
	title: L.stress,
	inputs: {
		press: selectSyllable.ask<WordFormParams>({
			subject: formKey,
			read: readStressForm,
			describe: ({ entry, baseForm, label, forms }) => ({ group: entry, heading: baseForm, label, answer: askedForms(forms) }),
			build(form, context) {
				const right = askedForms(form.forms);
				return {
					prompt: { subject: withoutStress(form.baseForm), segments: hintOf(form, context), label: form.label, given: withoutStress(right[0]) },
					right,
					options: syllableOptions(right),
					layout: 'inline'
				};
			}
		})
	}
});
