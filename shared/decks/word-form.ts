/**
 * The cards that ask for a form of a word or for its stress. The entry pages add them and may not load
 * the practice app's exercises (app/exercises/), so what both need is here; a test holds the cards made
 * here equal to the exercises'.
 */
import { plainSpelling } from '../spelling';
import { syllablesOf } from '../syllables';
import type { NewCard, StoredCard } from './cards';

export type Gender = 'masculine' | 'feminine';
/** A word of a phrase card: its entry and every stressed form of its cell. */
export type Part = { entry: string; forms: string[] };
export type Forms = readonly [string, ...string[]];
/**
 * `gender`: the noun's, kept so that a hint's numeral agrees. `parts`: the words of a phrase card,
 * pronoun first and noun last, with `forms` the whole phrases.
 */
export type WordFormParams = { entry: string; cell: string; baseForm: string; label: string; forms: Forms; gender?: Gender; parts?: Part[] };
/** `wrong`: the forms offered beside the first of `forms`. */
export type ChooseFormParams = Omit<WordFormParams, 'parts'> & { wrong: Forms };

export const WORD_FORM = 'word-form';
export const STRESS = 'stress';
const TYPED = 'enter-answer';
const IN_BOXES = 'enter-letters';
const CHOSEN = 'select-option';
const PRESSED = 'select-syllable';

export const WRONG_OPTIONS = 3;

const isString = (value: unknown): value is string => typeof value === 'string';
const isForms = (value: unknown): value is Forms => Array.isArray(value) && value.length > 0 && value.every(isString);
const isPart = (value: unknown): value is Part => {
	const part = value as Part;
	return !!part && isString(part.entry) && Array.isArray(part.forms) && part.forms.every(isString);
};

export function readWordForm(stored: unknown): WordFormParams | null {
	const value = stored as WordFormParams;
	if (!value || !isString(value.entry) || !isString(value.cell) || !isString(value.baseForm) || !isString(value.label) || !isForms(value.forms)) return null;
	if (value.gender !== undefined && value.gender !== 'masculine' && value.gender !== 'feminine') return null;
	if (value.parts !== undefined && !(Array.isArray(value.parts) && value.parts.every(isPart))) return null;
	const params: WordFormParams = { entry: value.entry, cell: value.cell, baseForm: value.baseForm, label: value.label, forms: value.forms };
	if (value.gender) params.gender = value.gender;
	if (value.parts) params.parts = value.parts;
	return params;
}

/** A single form: a phrase is answered by typing only. */
export function readSingleForm(stored: unknown): WordFormParams | null {
	const params = readWordForm(stored);
	return params && !params.parts ? params : null;
}

export function readChooseForm(stored: unknown): ChooseFormParams | null {
	const params = readSingleForm(stored);
	const wrong = (stored as ChooseFormParams | null)?.wrong;
	if (!params || !isForms(wrong)) return null;
	return { ...params, wrong };
}

/** Whether the stress of the first form can be asked: it is one word of two syllables or more. */
export const hasStressCard = ({ forms, parts }: Pick<WordFormParams, 'forms' | 'parts'>) => !parts && (syllablesOf(forms[0])?.plain.length ?? 0) > 1;

/** A form whose stress can be asked. */
export function readStressForm(stored: unknown): WordFormParams | null {
	const params = readWordForm(stored);
	return params && hasStressCard(params) ? params : null;
}

export const cardKey = (entry: string, cell: string) => `${entry}#${cell}`;

/** What a card asks for, whatever the way of answering: a phrase names its noun cell and then the entries of its other words. */
export const formKey = (form: Pick<WordFormParams, 'entry' | 'cell' | 'parts'>) => cardKey(form.entry, form.cell) + (form.parts ?? []).slice(0, -1).map((part) => `+${part.entry}`).join('');

const keyOfWay = (exercise: string, input: string) => (form: Pick<WordFormParams, 'entry' | 'cell'>) => `${cardKey(form.entry, form.cell)}~${exercise}~${input}`;
/** The key of the card that asks for the form in boxes, one per letter. */
export const lettersKey = keyOfWay(WORD_FORM, IN_BOXES);
/** The key of the card that asks for the form with options. */
export const choiceKey = keyOfWay(WORD_FORM, CHOSEN);
/** The key of the card that asks for the stress of the form. */
export const stressKey = keyOfWay(STRESS, PRESSED);

/** A typed card's key has no ending: it is the key cards had before they could be answered in another way. */
export const typedCard = (params: WordFormParams): NewCard & { params: WordFormParams } => ({ key: formKey(params), exercise: WORD_FORM, input: TYPED, params });

export const lettersCard = ({ parts: _, ...form }: WordFormParams): NewCard & { params: WordFormParams } => ({ key: lettersKey(form), exercise: WORD_FORM, input: IN_BOXES, params: form });

export const choiceCard = ({ parts: _, ...form }: WordFormParams, wrong: Forms): NewCard & { params: ChooseFormParams } => ({
	key: choiceKey(form),
	exercise: WORD_FORM,
	input: CHOSEN,
	params: { ...form, wrong }
});

export const stressCard = ({ parts: _, ...form }: WordFormParams): NewCard & { params: WordFormParams } => ({ key: stressKey(form), exercise: STRESS, input: PRESSED, params: form });

export type TypedCard = StoredCard & { params: WordFormParams };

/** The card itself when it is a form answered by typing, the only cards whose words can change. */
export const asTypedCard = (card: StoredCard): TypedCard | null => (card.exercise === WORD_FORM && card.input === TYPED && readWordForm(card.params) ? (card as TypedCard) : null);

/** How many of number, case, gender, tense and person two cells of one shape differ in. */
function distance(a: string, b: string): number {
	const [left, right] = [a.split('.'), b.split('.')];
	if (left.length !== right.length) return Infinity;
	return left.filter((part, i) => part !== right[i]).length;
}

/**
 * Up to WRONG_OPTIONS forms of the entry's other cells, the nearest cells first and equally near ones
 * at random. Without stress marks each is spelled unlike every form of `cell` and unlike the others:
 * `gãtvės` and `gatvès` would be two options that a reader without the marks cannot tell apart.
 */
export function wrongForms(cells: readonly { cell: string; forms: readonly string[] }[], cell: string, random: (below: number) => number): string[] {
	const taken = new Set<string>();
	const others: { form: string; far: number }[] = [];
	for (const other of cells) {
		if (other.cell === cell) for (const form of other.forms) taken.add(plainSpelling(form));
		else if (other.forms[0]) others.splice(random(others.length + 1), 0, { form: other.forms[0], far: distance(other.cell, cell) });
	}
	// Infinity - Infinity is NaN, so the distances are compared and not subtracted.
	others.sort((a, b) => (a.far === b.far ? 0 : a.far < b.far ? -1 : 1));
	const wrong: string[] = [];
	for (const { form } of others) {
		const spelling = plainSpelling(form);
		if (wrong.length === WRONG_OPTIONS) break;
		if (taken.has(spelling)) continue;
		taken.add(spelling);
		wrong.push(form);
	}
	return wrong;
}
