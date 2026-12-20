/**
 * The hint a study card shows in place of its grammatical label: words that call for the form
 * (`aš vakar ___`, `be ___ [2-9]`) rather than the names of its case, number, tense or person.
 * Computed from the card's entry and cell when the card is shown, so cards kept before hints get
 * them too. The time word and the case word come from a set the learner may choose from.
 */
import { HINT_WORDS as W } from '../labels';
import type { Card, Gender } from './store';

/** Plain text, the word chosen from a set (`tenses.past`, `cases.genitive`, `vocative`), or the blank. */
export type Segment = { text: string } | { set: string; word: string } | { blank: true };

export type Hint = { segments: Segment[]; mark?: string; numeral?: string } | { label: string };

/** The choices of a session: a word of each set, or RANDOM for a word drawn for each card. */
export type Words = Record<string, string>;
export const RANDOM = '*';

const BLANK = '___';
const AGREEING = new Set(['adjective', 'participle', 'pronoun']);

const partOfSpeech = (card: Card) => card.entry.slice(0, card.entry.indexOf('/'));

/** The words of a set, or none for a name that is not a set. */
export function wordsOf(set: string): string[] {
	const [group, key] = set.split('.');
	if (group === 'vocative' && key === undefined) return W.vocative;
	if (group === 'tenses') return W.tenses[key] ?? [];
	if (group === 'cases') return W.cases[key] ?? [];
	return [];
}

/** The set's word for a session's choices: the chosen word, or the first one when none or another was chosen. */
function slot(set: string, words: Words): Segment {
	const all = wordsOf(set);
	const chosen = words[set];
	return { set, word: chosen !== undefined && all.includes(chosen) ? chosen : all[0] };
}

const text = (value: string): Segment => ({ text: value });
const blank: Segment = { blank: true };

function verbHint(cell: string[], words: Words): Hint | null {
	const [table, tense, person] = cell;
	const pronoun = W.pronouns[person];
	if (cell.length !== 3 || !pronoun) return null;
	if (table === 'imperative' && tense === 'imperative') return { segments: [text(`${pronoun}, ${W.please}, `), blank, text('!')] };
	if (table !== 'conjugation' || !W.tenses[tense]) return null;
	return { segments: [text(`${pronoun} `), slot(`tenses.${tense}`, words), text(' '), blank] };
}

/** The numeral of a number mark; both genders, the same form once, when the gender is not known. */
function numeralOf(gender: Gender | undefined, number: string, grammaticalCase: string): string {
	const of = (g: Gender) => W.numerals[g][number][grammaticalCase];
	if (gender) return of(gender);
	const masculine = of('masculine');
	const feminine = of('feminine');
	return masculine === feminine ? masculine : `${masculine} / ${feminine}`;
}

/** `<case word> <before>___<after>`, or the vocative's `labas, ___!`, followed by the number mark. */
function caseHint(number: string, grammaticalCase: string, gender: Gender | undefined, words: Words, before = '', noun = ''): Hint | null {
	const mark = W.marks[number];
	if (!mark || !W.numerals.masculine[number]?.[grammaticalCase]) return null;
	const after = noun ? ` ${noun}` : '';
	const numeral = numeralOf(gender, number, grammaticalCase);
	if (grammaticalCase === 'vocative') return { segments: [slot('vocative', words), text(`, ${before}`), blank, text(`${after}!`)], mark, numeral };
	if (!W.cases[grammaticalCase]) return null;
	const segments = [slot(`cases.${grammaticalCase}`, words), text(` ${before}`), blank];
	return { segments: after ? [...segments, text(after)] : segments, mark, numeral };
}

function agreeingHint(pos: string, cell: string[], words: Words): Hint | null {
	const [table, gender, number, grammaticalCase] = cell;
	if (cell.length !== 4 || (gender !== 'masculine' && gender !== 'feminine')) return null;
	const noun = W.nouns[gender][number]?.[grammaticalCase];
	if (!noun) return null;
	if (table === 'declension') return caseHint(number, grammaticalCase, gender, words, '', noun);
	if (table === 'comparative' && pos === 'adjective') return caseHint(number, grammaticalCase, gender, words, `${W.comparative} `, noun);
	return null;
}

export function hintOf(card: Card, words: Words = {}): Hint {
	const pos = partOfSpeech(card);
	const cell = card.cell.split('.');
	let hint: Hint | null = null;
	if (pos === 'verb') hint = verbHint(cell, words);
	else if (pos === 'noun' && cell.length === 3 && cell[0] === 'declension') hint = caseHint(cell[1], cell[2], card.gender, words);
	else if (AGREEING.has(pos)) hint = agreeingHint(pos, cell, words);
	return hint ?? { label: card.label };
}

/** The set a card's hint lets the learner choose a word from, if any. */
export function setOf(card: Card): string | undefined {
	const hint = hintOf(card);
	if ('label' in hint) return undefined;
	const chosen = hint.segments.find((segment) => 'set' in segment);
	return chosen && 'set' in chosen ? chosen.set : undefined;
}

/** The choices with RANDOM for this card's set replaced by a word of the set drawn with `random`. */
export function drawWords(card: Card, words: Words, random: (below: number) => number): Words {
	const set = setOf(card);
	if (set === undefined || words[set] !== RANDOM) return words;
	const all = wordsOf(set);
	return { ...words, [set]: all[random(all.length)] };
}

/** The hint as one line, with the first word of each set, as the Anki export writes it: the label for a cell without a hint. */
export function hintText(card: Card, words: Words = {}): string {
	const hint = hintOf(card, words);
	if ('label' in hint) return hint.label;
	const line = hint.segments.map((segment) => ('text' in segment ? segment.text : 'word' in segment ? segment.word : BLANK)).join('');
	return hint.mark ? `${line} ${hint.mark}` : line;
}
