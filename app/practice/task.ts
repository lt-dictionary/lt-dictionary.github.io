/** What a card shows and what answers it, whatever the exercise. */

export type NonEmpty<T> = readonly [T, ...T[]];
export type AtLeastTwo<T> = readonly [T, T, ...T[]];

/** A word the learner may change for another of `options`, for every later card of the same `set`. */
export type WordSegment = { kind: 'word'; set: string; word: string; options: NonEmpty<string>; atRandom: boolean };
/** `question`: a remark that names what is asked for. `mark`: a short sign, such as `[2-9]`, that shows its `detail` when pressed. `blank`: where the answer belongs. */
export type Segment = { kind: 'text'; text: string } | WordSegment | { kind: 'question'; text: string } | { kind: 'mark'; text: string; detail: string } | { kind: 'blank' };

/**
 * `subject`: what the card asks about. `segments`: the line that calls for the answer, empty for a card that has only its `label`.
 * `given`: the word the question is about, for a card that shows it; it stands in the blank, or after the subject of a prompt without segments.
 */
export type Prompt = { subject: string; segments: readonly Segment[]; label: string; given?: string };

/** `right`: every answer that counts as right, the one to show first. */
export type Task = { prompt: Prompt; right: NonEmpty<string> };

/** `right` is a flag, not a comparison of texts: two options may read the same and only one of them be right. `solved`: what the option reads once the card is answered. */
export type Option = { text: string; right: boolean; solved?: string };
/** `inline`: the options are the parts of one whole and keep their order; those of a `list` are shuffled. */
export type SelectOptionTask = Task & { options: AtLeastTwo<Option>; layout: 'list' | 'inline' };

/** The learner's choice of a word drawn anew for each card. */
export const RANDOM = '*';
export const BLANK = '___';

/** `spell`: a text of the task as the learner wants to read it. `questions`: whether prompts hold their `question` segments. */
export type Display = { spell: (text: string) => string; questions: boolean };

/** What an exercise builds a task with: the word to show from a set, and how to show the task. */
export interface ShowContext extends Display {
	word(set: string, options: NonEmpty<string>): WordSegment;
}

/** Texts as the cards hold them and no questions, as the exports write them. */
export const AS_STORED: Display = { spell: (text) => text, questions: false };

/** The words of a session: the chosen one of each set, the first one before any choice, and `draw`'s one for RANDOM. */
export const chosenWords = (words: Record<string, string>, draw: (set: string, options: NonEmpty<string>) => string, display: Display = AS_STORED): ShowContext => ({
	...display,
	word(set, options) {
		const chosen = words[set];
		const atRandom = chosen === RANDOM;
		const word = atRandom ? draw(set, options) : chosen !== undefined && options.includes(chosen) ? chosen : options[0];
		return { kind: 'word', set, word, options, atRandom };
	}
});

/** The first word of every set, for a card shown outside a session. */
export const firstWords = (display: Display): ShowContext => chosenWords({}, (_, options) => options[0], display);
export const FIRST_WORDS = firstWords(AS_STORED);

/** The prompt's line as plain text: the label for a prompt without segments, after the given word if there is one. */
export function promptText({ segments, label, given }: Prompt): string {
	if (!segments.length) return given ? `${given} (${label})` : label;
	return segments.map((segment) => (segment.kind === 'blank' ? (given ?? BLANK) : segment.kind === 'word' ? segment.word : segment.text)).join('');
}
