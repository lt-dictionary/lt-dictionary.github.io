import { menu, type MenuTopic } from '../../shared/menu';
import type { CaseReference, ConjugationReference, Diminutives, Entry, SentenceFile } from './data';

import { beginning, compareEntries, compareText, firstLetter } from './alphabet';
import { categoryPath, type Classification, NO_CLASSIFICATION, published } from './categories';
import { MENU_SLOT, rootOf, SITE_HOME } from './html';
import { missingLabels } from './labels';
import { BUILDER_INDEX, builderIndexPage, builderPage, builderPath } from './pages/builder';
import { CASES_PAGE, CASES_SCRIPT } from './case-links';
import { caseNotes, casesPage } from './pages/cases';
import { categoryPage } from './pages/categories';
import { CONJUGATION_PAGE, conjugationPage } from './pages/conjugation';
import { GENERATOR_DATA } from './diminutives/data';
import { DIMINUTIVES_PAGE, DIMINUTIVES_SCRIPT, diminutivesPage, generatorData } from './pages/diminutives';
import { type CategoryLine, DECK_SCRIPT, entryPage, entryPath, EXAMPLES_SCRIPT } from './pages/entry';
import { beginningPage, beginningPath, type Letter, LETTER_LIMIT, letterPage, letterPath, upper } from './pages/letters';
import { SEARCH_INDEX_PATH, searchIndex } from './search-index';
import { sitemapFiles } from './sitemap';

export type { Entry } from './data';

export function groupByLetter(entries: Entry[], limit = LETTER_LIMIT): Letter<Entry>[] {
	const byLetter = new Map<string, Entry[]>();
	for (const entry of [...entries].sort(compareEntries)) {
		const letter = firstLetter(entry.plain);
		byLetter.set(letter, [...(byLetter.get(letter) ?? []), entry]);
	}
	return [...byLetter.entries()]
		.sort(([a], [b]) => compareText(a, b))
		.map(([letter, list]) => {
			const result: Letter<Entry> = { letter, path: letterPath(letter), entries: list };
			if (list.length > limit) {
				const byBeginning = new Map<string, Entry[]>();
				for (const entry of list) {
					const text = beginning(entry.plain);
					byBeginning.set(text, [...(byBeginning.get(text) ?? []), entry]);
				}
				result.beginnings = [...byBeginning.entries()].map(([text, group]) => ({
					text,
					path: beginningPath(letter, text),
					entries: group
				}));
			}
			return result;
		});
}

export type SiteOptions = {
	css: string;
	baseUrl?: string;
	letterLimit?: number;
	sitemapLimit?: number;
	classification?: Classification;
	/** The sentence files of the dictionary release: one builder page per published verb. */
	sentences?: SentenceFile[];
	/** The builder pages' compiled script, inlined in each; left out by tests that read only the static pages. */
	builderScript?: string;
	/** The entry pages' deck script, one file they all load; left out, the pages have no deck controls. */
	deckScript?: string;
	/** The release's case reference; given, the site has the case page and entry pages link case names to it. */
	cases?: CaseReference;
	/** The release's conjugation reference; given, the site has the conjugation page. */
	conjugation?: ConjugationReference;
	/** The release's diminutives; given, the site has the diminutives page. */
	diminutives?: Diminutives;
	/** The diminutives page's generator; left out, the page has its tables only. */
	diminutivesScript?: string;
	/** The topics the site's menu lists under Žodynas, their paths relative to the site's root. */
	topics?: MenuTopic[];
	/** The case links' tooltip script, one file the entry pages with described cases load. */
	casesScript?: string;
	/** The noun pages' example script, one file they all load; it needs the case reference, which gives the phrases. */
	examplesScript?: string;
};

/** Every file of the site, path to content. */
export function planSite(
	entries: Entry[],
	{ css, baseUrl, letterLimit, sitemapLimit, classification = NO_CLASSIFICATION, sentences = [], builderScript, deckScript, cases, conjugation, diminutives, diminutivesScript, casesScript, examplesScript, topics = [] }: SiteOptions
): Map<string, string> {
	const missing = missingLabels(entries);
	if (missing.length) throw new Error(`No English text for these label keys: ${missing.join(', ')}`);

	const files = new Map<string, string>();
	const letters = groupByLetter(entries, letterLimit);
	const shown = published(classification);
	const schemeById = new Map(shown.schemes.map((scheme) => [scheme.id, scheme]));
	const categoryById = new Map(shown.categories.map((category) => [category.id, category]));
	const linesOf = (display: Entry['display']): CategoryLine[] => {
		const lines: CategoryLine[] = [];
		for (const ref of display.categories ?? []) {
			const category = categoryById.get(ref.id);
			if (!category) continue;
			let line = lines.find((l) => l.scheme === ref.scheme);
			if (!line) lines.push((line = { scheme: ref.scheme, name: schemeById.get(ref.scheme)!.name, links: [] }));
			line.links.push({ text: category.name, path: categoryPath(category.scheme, category.id) });
		}
		return lines;
	};

	const byKey = new Map(entries.map((entry) => [entry.key, entry]));
	const builders = sentences
		.filter((file) => byKey.has(file.verb))
		.sort((a, b) => compareEntries(byKey.get(a.verb)!, byKey.get(b.verb)!));
	const builderOf = new Map(builders.map((file) => [file.verb, builderPath(file.verb)]));
	for (const file of builders) files.set(builderPath(file.verb), builderPage(file, byKey.get(file.verb)!.baseForm, baseUrl, builderScript));
	if (builders.length) files.set(BUILDER_INDEX, builderIndexPage(builders.map((file) => ({ verb: file.verb, baseForm: byKey.get(file.verb)!.baseForm })), baseUrl));

	const notes = cases ? caseNotes(cases) : undefined;
	if (cases) files.set(CASES_PAGE, casesPage(cases, baseUrl));
	if (conjugation) files.set(CONJUGATION_PAGE, conjugationPage(conjugation, baseUrl));
	if (diminutives) files.set(DIMINUTIVES_PAGE, diminutivesPage(diminutives.reference, { generator: diminutivesScript !== undefined, baseUrl }));
	if (diminutives && diminutivesScript !== undefined) {
		files.set(DIMINUTIVES_SCRIPT, diminutivesScript);
		files.set(GENERATOR_DATA, `${JSON.stringify(generatorData(diminutives))}\n`);
	}
	if (cases && casesScript !== undefined) files.set(CASES_SCRIPT, casesScript);
	if (cases && examplesScript !== undefined) files.set(EXAMPLES_SCRIPT, examplesScript);
	const examples = cases && examplesScript !== undefined ? { phrases: Object.fromEntries(cases.cases.map((entry) => [entry.case, entry.phrase])), builderOf: (verb: string) => builderOf.get(verb) } : undefined;
	files.set('site.css', css);
	if (deckScript !== undefined) files.set(DECK_SCRIPT, deckScript);
	files.set(SEARCH_INDEX_PATH, `${JSON.stringify(searchIndex(entries))}\n`);

	const titleOf = (entry: Entry) => `${entry.key.split('/')[0]} ${entry.plain}`;
	const titleCount = new Map<string, number>();
	for (const entry of entries) titleCount.set(titleOf(entry), (titleCount.get(titleOf(entry)) ?? 0) + 1);

	for (const letter of letters) {
		files.set(letter.path, letterPage(letter, baseUrl));
		const letterCrumb = { text: upper(letter.letter), path: letter.path };
		const groups = letter.beginnings ?? [{ text: '', path: letter.path, entries: letter.entries }];
		for (const group of groups) {
			if (letter.beginnings) files.set(group.path, beginningPage(letter, group, baseUrl));
			const listing = letter.beginnings ? [letterCrumb, { text: upper(group.text), path: group.path }] : [letterCrumb];
			for (const entry of group.entries) {
				const sharesTitle = titleCount.get(titleOf(entry))! > 1;
				files.set(entryPath(entry.key), entryPage({ key: entry.key, display: entry.display, listing, baseUrl, categories: linesOf(entry.display), sharesTitle, builder: builderOf.get(entry.key), deck: deckScript !== undefined, caseNotes: notes, examples }));
			}
		}
	}

	const displays = new Map(entries.map((entry) => [entry.key, entry.display]));
	for (const scheme of shown.schemes) {
		const categories = shown.categories.filter((category) => category.scheme === scheme.id);
		for (const category of categories) files.set(categoryPath(scheme.id, category.id), categoryPage(category, scheme, displays, baseUrl));
	}

	for (const [path, content] of files) if (path.endsWith('.html')) files.set(path, content.replace(MENU_SLOT, menu(rootOf(path) + SITE_HOME, topics)));

	if (baseUrl) {
		const pages = [...files.keys()].filter((path) => path.endsWith('.html'));
		for (const [path, content] of sitemapFiles(baseUrl, pages, sitemapLimit)) files.set(path, content);
	}
	return files;
}
