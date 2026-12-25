/** The block of a noun's page that the example script reads. */
export const EXAMPLES_ID = 'form-examples';

/** One slot of a verb that asks for a form of the noun. */
export type ExampleUse = {
	/** The key of the form's cell: `declension.singular.instrumental`. */
	cell: string;
	/** The use as the section `Vartojama su` writes it: `sėdė́ti añt stãlo`. */
	text: string;
	role: string;
	case: string;
	preposition?: string;
	/** The verb's builder page, relative to the noun's page; left out when the verb has none. */
	builder?: string;
};

export type ExampleData = {
	/** The noun's lemma id. */
	id: string;
	/** By case, a phrase with the gap `___`. */
	phrases: Record<string, string>;
	uses: ExampleUse[];
};
