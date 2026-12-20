import type { Forms } from 'lt-sentence';

import type { SentenceFile } from '../data';

/** The engine's forms, read from a sentence file. */
export function formsOf(file: SentenceFile): Forms {
	return {
		cells: (id) => (file.lemmas[id] ? file.lemmas[id].cells : {}),
		lemma: (id) => file.lemmas[id]
	};
}
