/**
 * The hint of a word form: words that call for the form (`aš vakar ___`, `be ___ [2-9]`) rather than
 * the names of its case, number, tense or person. Computed when the card is shown, so cards kept
 * before hints get them too. The time word and the case word come from a set the learner may choose from.
 */
import type { Gender, WordFormParams } from '../../../shared/decks/word-form';
import { HINT_WORDS as W } from '../../labels';
import type { NonEmpty, Segment, ShowContext } from '../../practice/task';

const AGREEING = new Set(['adjective', 'participle', 'pronoun']);

const text = (value: string): Segment => ({ kind: 'text', text: value });
const blank: Segment = { kind: 'blank' };

function verbHint(cell: string[], context: ShowContext): Segment[] {
	const [table, tense, person] = cell;
	const pronoun = W.pronouns[person];
	if (cell.length !== 3 || !pronoun) return [];
	if (table === 'imperative' && tense === 'imperative') return [text(`${pronoun}, ${W.please}, `), blank, text('!')];
	if (table !== 'conjugation' || !W.tenses[tense]) return [];
	return [text(`${pronoun} `), context.word(`tenses.${tense}`, W.tenses[tense]), text(' '), blank];
}

/** The numeral of a number mark; both genders, the same form once, when the gender is not known. */
function numeralOf(gender: Gender | undefined, number: string, grammaticalCase: string): string {
	const of = (g: Gender) => W.numerals[g][number][grammaticalCase];
	if (gender) return of(gender);
	const masculine = of('masculine');
	const feminine = of('feminine');
	return masculine === feminine ? masculine : `${masculine} / ${feminine}`;
}

/** `<case word> (<question>) <before>___<after>`, or the vocative's `labas, ___!`, followed by the number mark. */
function caseHint(number: string, grammaticalCase: string, gender: Gender | undefined, context: ShowContext, before = '', noun = ''): Segment[] {
	const mark = W.marks[number];
	if (!mark || !W.numerals.masculine[number]?.[grammaticalCase]) return [];
	const after = noun ? ` ${context.spell(noun)}` : '';
	const end: Segment[] = [text(' '), { kind: 'mark', text: mark, detail: context.spell(numeralOf(gender, number, grammaticalCase)) }];
	if (grammaticalCase === 'vocative') return [context.word('vocative', W.vocative), text(`, ${before}`), blank, text(`${after}!`), ...end];
	const words = W.cases[grammaticalCase];
	if (!words) return [];
	// One set for both numbers, so that a word chosen on a singular card holds for the plural ones too.
	const options: NonEmpty<string> = number === 'plural' ? [...words, ...(W.pluralCases[grammaticalCase] ?? [])] : words;
	const question: Segment[] = context.questions ? [text(' '), { kind: 'question', text: `(${W.questions[grammaticalCase]})` }] : [];
	return [context.word(`cases.${grammaticalCase}`, options), ...question, text(` ${before}`), blank, ...(after ? [text(after)] : []), ...end];
}

function agreeingHint(pos: string, cell: string[], context: ShowContext): Segment[] {
	const [table, gender, number, grammaticalCase] = cell;
	if (cell.length !== 4 || (gender !== 'masculine' && gender !== 'feminine')) return [];
	const noun = W.nouns[gender][number]?.[grammaticalCase];
	if (!noun) return [];
	if (table === 'declension') return caseHint(number, grammaticalCase, gender, context, '', noun);
	if (table === 'comparative' && pos === 'adjective') return caseHint(number, grammaticalCase, gender, context, `${W.comparative} `, noun);
	return [];
}

/** Empty for a cell without a hint, which the card then names by its label. */
export function hintOf(form: Pick<WordFormParams, 'entry' | 'cell' | 'gender'>, context: ShowContext): Segment[] {
	const pos = form.entry.slice(0, form.entry.indexOf('/'));
	const cell = form.cell.split('.');
	if (pos === 'verb') return verbHint(cell, context);
	if (pos === 'noun' && cell.length === 3 && cell[0] === 'declension') return caseHint(cell[1], cell[2], form.gender, context);
	return AGREEING.has(pos) ? agreeingHint(pos, cell, context) : [];
}
