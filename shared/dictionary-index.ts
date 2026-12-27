type Link = { text: string; path: string };

/** What the home page shows of the dictionary, with paths from the site's root, not yet percent-encoded. */
export type DictionaryIndex = {
	letters: Link[];
	schemes: { id: string; name: string; categories: (Link & { count: number })[] }[];
	/** Absent when the release has no case reference. */
	casesPath?: string;
	/** Absent when the release has no conjugation reference. */
	conjugationPath?: string;
	/** Absent when the release has no diminutives. */
	diminutivesPath?: string;
	/** Absent when the release has no sentence files. */
	buildersPath?: string;
};
