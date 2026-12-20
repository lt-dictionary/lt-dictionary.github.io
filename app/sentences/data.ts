import type { Forms, Parts, Target, Token } from 'lt-sentence';

export type SentenceFile = {
	verb: string;
	parts: Parts;
	lemmas: Record<string, { plain: string; gender?: 'masculine' | 'feminine'; cells: Record<string, string[]> }>;
};

export type ReleaseIndex = { release: string; verbs: { slug: string; baseForm: string }[] };

/** The engine's forms, read from a sentence file. */
export function formsOf(file: SentenceFile): Forms {
	return {
		cells: (id) => (file.lemmas[id] ? file.lemmas[id].cells : {}),
		lemma: (id) => file.lemmas[id]
	};
}

/** The tokens an exercise blanked, as the exercise types blank them: a preposition stays visible. */
export const answerTokens = (sentence: Token[], target: Target): Token[] =>
	sentence.filter((t) => t.group === target.group && t.role === target.role && (target.role === 'verb' || t.case !== undefined));
