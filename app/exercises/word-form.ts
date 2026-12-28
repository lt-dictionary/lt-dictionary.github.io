import { formKey, readChooseForm, readSingleForm, readWordForm, WORD_FORM, type WordFormParams } from '../../shared/decks/word-form';
import { DECK_LABELS as L } from '../labels';
import type { CardRow } from '../practice/exercise';
import { defineExercise } from '../practice/exercise';
import type { NonEmpty, Option, Prompt, ShowContext, Task } from '../practice/task';
import { hintOf } from './support/hints';
import { enterAnswer, enterLetters, selectOption } from './support/inputs';

const prompt = (form: WordFormParams, context: ShowContext): Prompt => ({ subject: context.spell(form.baseForm), segments: hintOf(form, context), label: form.label });

/** A phrase card's base form ends with the noun's, one word per part, as the entry page builds it. */
const describe = (form: WordFormParams): CardRow => ({
	group: form.entry,
	heading: form.parts ? form.baseForm.split(' ').pop()! : form.baseForm,
	label: form.label,
	answer: form.forms
});

/** Forms that read the same as shown, such as `abatijà` and `abãtija` without their stress marks, are one answer. */
const answers = ({ forms }: WordFormParams, context: ShowContext) => forms.map(context.spell).filter((form, i, all) => all.indexOf(form) === i) as unknown as NonEmpty<string>;

const typedTask = (form: WordFormParams, context: ShowContext): Task => ({ prompt: prompt(form, context), right: answers(form, context) });

const wrongOption = (text: string): Option => ({ text, right: false });

/** A form of a word, called for by a hint such as `be ___ [2-9]`. */
export const wordForm = defineExercise({
	id: WORD_FORM,
	title: L.wordForm,
	inputs: {
		write: enterAnswer.ask({
			subject: formKey,
			keySuffix: '',
			read: readWordForm,
			describe,
			build: typedTask
		}),
		letters: enterLetters.ask({ subject: formKey, read: readSingleForm, describe, build: typedTask }),
		choose: selectOption.ask({
			subject: formKey,
			read: readChooseForm,
			describe,
			build(form, context) {
				const [first, ...others] = form.wrong.map(context.spell);
				return {
					prompt: prompt(form, context),
					right: answers(form, context),
					options: [{ text: context.spell(form.forms[0]), right: true }, wrongOption(first), ...others.map(wrongOption)],
					layout: 'list'
				};
			}
		})
	}
});
