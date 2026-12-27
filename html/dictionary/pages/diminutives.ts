import { SEARCH_PLACE_SCRIPT } from '../../../shared/search-place';
import { withoutStress } from '../../../shared/spelling';
import { compareText } from '../alphabet';
import { CASE_NAMES } from '../case-links';
import type { DiminutiveDeclension, DiminutiveReference, Diminutives, DiminutiveWord, NounGender } from '../data';
import { type GeneratedWord, GENERATOR_DATA_VERSION, type GeneratorData, type NounDiminutives } from '../diminutives/data';
import { GENERATOR_LABELS } from '../diminutives/labels';
import { href, html, type Html, join, page, SITE_NAME } from '../html';
import { DIMINUTIVE_LABELS as L } from '../labels';
import { entryPath } from './entry';
import { paradigmTable } from './paradigm-table';
import { ARROW, tableBlock } from './reference-tables';

/** The diminutives page and its script at the website's root. */
export const DIMINUTIVES_PAGE = 'diminutives.html';
export const DIMINUTIVES_SCRIPT = 'diminutives.js';

const GENDERS: NounGender[] = ['masculine', 'feminine'];

/** The columns of the tables of words, by the suffix keys whose words they hold: `-iut-` is `-ut-` after a softened consonant. */
const COLUMNS = [['el'], ['ut', 'iut'], ['yt'], ['uk', 'iuk']];

const endingList = (endings: string[]) => endings.map((ending) => `-${ending}`).join(', ');

function wordLink({ text, entry, young }: DiminutiveWord): Html {
	const word = entry ? html`<a href="${href(DIMINUTIVES_PAGE, entryPath(entry))}">${text}</a>` : html`${text}`;
	return young ? html`${word} <span class="note">${GENERATOR_LABELS.young}</span>` : word;
}

function suffixesTable({ suffixes }: DiminutiveReference): Html {
	const softening = html`t${ARROW}č, d${ARROW}dž`;
	return tableBlock(
		'suffixes',
		L.suffixes,
		html`<thead>
<tr><th scope="col">${L.suffixColumn}</th><th scope="col">${L.stemColumn}</th><th scope="col">${L.consonantColumn}</th><th scope="col">${L.accentClassColumn}</th><th scope="col">${L.examplesColumn}</th></tr>
</thead>
<tbody>
${suffixes.map(
	({ endings, stem, softens, accentClass, examples }) => html`<tr><th scope="row">${endingList(GENDERS.flatMap((gender) => endings[gender] ?? []))}</th><td>${L.stems[stem]}</td><td>${softens && softening}</td><td>${accentClass}</td><td>${examples.map(
		({ base, diminutive }) => html`<div>${wordLink(base)}${ARROW}${wordLink(diminutive)}</div>`
	)}</td></tr>
`
)}</tbody>
`
	);
}

/** The endings that end any of the words, in the order of the declensions; a word takes the longest that fits. */
function endingsOf(words: DiminutiveWord[], declensions: DiminutiveDeclension[]): string[] {
	const longestFirst = declensions.map(({ ending }) => ending).sort((a, b) => b.length - a.length);
	const found = new Set(words.map(({ text }) => longestFirst.find((ending) => withoutStress(text).endsWith(ending))));
	return declensions.map(({ ending }) => ending).filter((ending) => found.has(ending));
}

function wordsTable(gender: NounGender, { nouns, declensions }: DiminutiveReference): Html {
	const rows = nouns
		.filter((noun) => noun.gender === gender)
		.map((noun) => ({ noun, plain: withoutStress(noun.text).toLowerCase() }))
		.sort((a, b) => compareText(a.plain, b.plain))
		.map(({ noun }) => ({ noun, cells: COLUMNS.map((suffixes) => noun.diminutives.filter(({ suffix }) => suffixes.includes(suffix))) }));
	return tableBlock(
		`${gender}-nouns`,
		L[gender],
		html`<thead>
<tr><th scope="col">${L.nounColumn}</th>${COLUMNS.map((_, index) => html`<th scope="col">${endingList(endingsOf(rows.flatMap(({ cells }) => cells[index]), declensions))}</th>`)}</tr>
</thead>
<tbody>
${rows.map(
	({ noun, cells }) => html`<tr><th scope="row">${wordLink(noun)}</th>${cells.map((words) => html`<td>${join(words.map(wordLink), ', ')}</td>`)}</tr>
`
)}</tbody>
`
	);
}

/** An empty table of forms per gender, which the script copies for each word and fills by the cells' keys. */
const declensionTemplates = () =>
	GENDERS.map(
		(gender) => html`<template id="declension-${gender}">
${paradigmTable(
	{ title: 'declension', titleText: null, columns: ['singular', 'plural'], rows: CASE_NAMES, cells: {} },
	{ gender, caseLink: (_, text) => html`${text}`, content: () => html`` }
)}
</template>
`
	);

/** Hidden by the stylesheet until SEARCH_PLACE_SCRIPT finds that the page's script will run. */
const generatorSection = () => html`<section class="generator" aria-labelledby="generator">
<h2 id="generator">${GENERATOR_LABELS.heading}</h2>
<div id="generator-field" class="search"></div>
<div id="generator-result"></div>
<p id="generator-status" class="visually-hidden" role="status"></p>
</section>
${declensionTemplates()}`;

/** `generator`: whether the site has the generator's script and data. */
export function diminutivesPage(reference: DiminutiveReference, { generator, baseUrl }: { generator: boolean; baseUrl?: string }): string {
	return page({
		path: DIMINUTIVES_PAGE,
		title: `${L.title} – ${SITE_NAME.toLowerCase()}`,
		description: 'Lietuvių kalbos mažybiniai žodžiai: priesagos -elis, -utis, -ytis, -ukas, vartojami žodžiai ir jų generatorius su linksniavimu.',
		here: L.title,
		baseUrl,
		earlyScript: generator ? SEARCH_PLACE_SCRIPT : undefined,
		head: generator ? html`<script type="module" src="${href(DIMINUTIVES_PAGE, DIMINUTIVES_SCRIPT)}"></script>
` : undefined,
		main: html`<h1 id="content" tabindex="-1">${L.title}</h1>
${generator && generatorSection()}${suffixesTable(reference)}${GENDERS.map((gender) => wordsTable(gender, reference))}`
	});
}

/** The generator's file: every noun with a diminutive in use or formed by the rules, by the address of its page. */
export function generatorData({ reference, formed }: Diminutives): GeneratorData {
	const nouns: Record<string, NounDiminutives> = {};
	for (const { entry, diminutives } of reference.nouns) {
		if (!entry) continue;
		const used = diminutives.map(({ text, entry: own, young }): GeneratedWord => ({ text, ...(own ? { page: entryPath(own) } : {}), ...(young ? { young } : {}) }));
		nouns[entryPath(entry)] = { used };
	}
	for (const [entry, words] of Object.entries(formed)) nouns[entryPath(entry)] = { ...nouns[entryPath(entry)], formed: Object.values(words) };
	return { version: GENERATOR_DATA_VERSION, declensions: reference.declensions, nouns };
}
