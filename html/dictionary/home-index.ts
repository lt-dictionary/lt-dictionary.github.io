import type { DictionaryIndex } from '../../shared/dictionary-index';
import { compareText, firstLetter } from './alphabet';
import { CASES_PAGE } from './case-links';
import { categoryPath, type Classification, published } from './categories';
import type { CaseReference, ConjugationReference, Diminutives, Entry, SentenceFile } from './data';
import { BUILDER_INDEX } from './pages/builder';
import { CONJUGATION_PAGE } from './pages/conjugation';
import { DIMINUTIVES_PAGE } from './pages/diminutives';
import { letterPath, upper } from './pages/letters';

type Release = { entries: Entry[]; classification: Classification; sentences: SentenceFile[]; cases?: CaseReference; conjugation?: ConjugationReference; diminutives?: Diminutives };

/** The dictionary's index as data for the home page; `folder` leads from the site's root to the dictionary. */
export function homeIndex({ entries, classification, sentences, cases, conjugation, diminutives }: Release, folder: string): DictionaryIndex {
	const letters = [...new Set(entries.map((entry) => firstLetter(entry.plain)))].sort(compareText);
	const { schemes, categories } = published(classification);
	const keys = new Set(entries.map((entry) => entry.key));
	return {
		letters: letters.map((letter) => ({ text: upper(letter), path: folder + letterPath(letter) })),
		schemes: schemes.map(({ id, name }) => ({
			id,
			name,
			categories: categories
				.filter((category) => category.scheme === id)
				.map((category) => ({ text: category.name, path: folder + categoryPath(id, category.id), count: category.members.length }))
		})),
		casesPath: cases && folder + CASES_PAGE,
		conjugationPath: conjugation && folder + CONJUGATION_PAGE,
		diminutivesPath: diminutives && folder + DIMINUTIVES_PAGE,
		buildersPath: sentences.some((file) => keys.has(file.verb)) ? folder + BUILDER_INDEX : undefined
	};
}
