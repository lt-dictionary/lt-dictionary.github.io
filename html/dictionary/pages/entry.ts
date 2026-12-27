import type { CaseName, Display, Example, FrameSlot, FrameUse, Linked, Related, Table, Translations } from '../data';

import { CASES_PAGE, CASES_SCRIPT, type CaseNote, isCase } from '../case-links';
import { abbreviated, BUILDER_LABELS, caseQuestion, label, languageName, partOfSpeech, roleLabel, tableTitleText } from '../labels';
import { EXAMPLES_ID, type ExampleData } from '../examples/data';
import { type Crumb, href, html, Html, join, page, scriptJson } from '../html';
import { bothSpellings, spelled, spelledForms } from '../spelled';
import { DECK_LABELS } from '../deck/labels';
import { FEMININE, MASCULINE } from '../../../shared/icons';
import { iconHtml } from '../../../shared/icons/render';
import { withoutStress } from '../../../shared/spelling';
import { STRESS_SCRIPT } from '../../../shared/stress';

/** One scheme's published categories the entry belongs to, as links. */
export type CategoryLine = { scheme: string; name: string; links: Crumb[] };

export type EntryPage = {
	key: string;
	display: Display;
	/** Where the entry is listed: its letter page, or the two-letter page of a split letter. */
	listing: Crumb[];
	baseUrl?: string;
	categories?: CategoryLine[];
	/** Another entry has the same plain base form and part of speech: the title names the stressed one too. */
	sharesTitle?: boolean;
	/** The site path of the verb's builder page, when it has one. */
	builder?: string;
	/** The page has the menu by its heading, with the switch of the stress marks and the controls that add forms to the learner's current deck. */
	deck?: boolean;
	/**
	 * Given, case names link to the case page, and the notes of the linked cases that have one go into
	 * the page for the tooltip script; left out, case names are plain text.
	 */
	caseNotes?: Map<CaseName, CaseNote>;
	/** Given, the forms of a noun's tables open a window with an example. */
	examples?: FormExamples;
};

/** `phrases`: by case, a phrase with a gap. `builderOf`: the site path of a verb's builder page, when it has one. */
export type FormExamples = { phrases: Record<string, string>; builderOf: (verb: string) => string | undefined };

/** A case name as a link to its row of the case page, or as it is when the site has no case page. */
type CaseLink = (key: string, text: Html | string) => Html;

/** The files of the deck script and the example script at the website's root, and the practice app beside the website with the route of its deck list. */
export const DECK_SCRIPT = 'decks.js';
export const EXAMPLES_SCRIPT = 'examples.js';
export const PRACTICE_APP = '../practice/';
export const DECK_LIST_ROUTE = '#/decks';

export function entryPath(key: string): string {
	return `${key}.html`;
}

export function entryPage({ key, display, listing, baseUrl, categories = [], sharesTitle = false, builder, deck = false, caseNotes, examples }: EntryPage): string {
	const path = entryPath(key);
	const pos = key.split('/')[0];
	const linked = new Set<CaseName>();
	const caseLink: CaseLink = (key, text) => {
		if (!caseNotes || !isCase(key)) return html`${text}`;
		linked.add(key);
		return html`<a href="${href(path, CASES_PAGE)}#${key}" data-case="${key}">${text}</a>`;
	};
	const link = (text: string, entry: string | undefined) =>
		entry ? html`<a href="${href(path, entryPath(entry))}">${spelled(text)}</a>` : spelled(text);

	const withDeck = deck && display.tables.length > 0;
	const exampleData = examples && pos === 'noun' && display.tables.length > 0 ? examplesOf(display, path, examples) : undefined;
	const sections = [
		translationsSection(display.translations),
		withDeck ? html`<div id="deck" class="deck" data-decks="${href(path, PRACTICE_APP)}${DECK_LIST_ROUTE}" hidden></div>
` : null,
		tablesSection(display.tables, { entry: key, base: display.baseForm, gender: pos === 'noun' ? nounGender(display) : undefined }, caseLink),
		sensesSection(display.senses),
		examplesSection(display.examples),
		listSection('Posakiai', display.phrases.map((phrase) => spelled(phrase.text))),
		listSection('Dažni junginiai', display.collocations.map(spelled)),
		relatedSection('Sinonimai', display.synonyms, link),
		relatedSection('Antonimai', display.antonyms, link),
		listSection(
			'Dalyviai',
			display.participles.map((participle) => html`${link(participle.text, participle.entry)} <span class="note">${label(participle.type).text}</span>`)
		),
		listSection(
			'Pastovieji junginiai',
			display.idioms.map((idiom) => link(idiom.text, idiom.entry))
		),
		listSection(
			'Vediniai',
			display.derivedNouns.map((noun) => link(noun.text, noun.entry))
		),
		frameSection(display.frame, link, builder ? href(path, builder) : undefined),
		usesSection(display.usedIn, link)
	];

	const facts = [
		html`${partOfSpeech(pos)}`,
		...display.facts.map((fact) =>
			fact.key === 'derivedFrom'
				? html`${label(fact.key).text} ${link(fact.text ?? '', fact.entry)}`
				: fact.cases
					? html`${label(fact.key).text} ${join(fact.cases.map((c) => governedCase(c, caseLink)), ', ')}`
					: fact.key === 'masculine' || fact.key === 'feminine'
						? genderFact(fact.key)
						: html`${label(fact.key).text}`
		)
	];

	const notes = [...linked].flatMap((c) => {
		const note = caseNotes?.get(c);
		return note ? [{ key: c, ...note }] : [];
	});
	const scripts = [
		deck ? html`<script type="module" src="${href(path, DECK_SCRIPT)}"></script>
` : '',
		exampleData ? html`<script type="module" src="${href(path, EXAMPLES_SCRIPT)}"></script>
` : '',
		notes.length ? html`<script type="module" src="${href(path, CASES_SCRIPT)}"></script>
` : ''
	];

	return page({
		path,
		title: `${display.plain} (${sharesTitle ? `${display.baseForm}, ` : ''}${partOfSpeech(pos)}) – lietuvių kalbos žodynas`,
		description: describe(display, pos),
		crumbs: listing,
		here: display.plain,
		baseUrl,
		head: deck || exampleData || notes.length ? html`${scripts}` : undefined,
		earlyScript: deck ? STRESS_SCRIPT : undefined,
		main: html`<div class="word-head">
<h1 id="content" tabindex="-1">${bothSpellings(display.stressedForms.join(', '), display.plain)}</h1>
${deck ? html`<div id="word-menu" class="word-menu"><button type="button" class="btn btn-outline-primary word-menu-button" aria-expanded="false">${DECK_LABELS.menu}</button></div>
` : ''}</div>
<p class="facts">${join(facts, ' · ')}</p>
${categories.map(
	(line) =>
		html`<p class="categories">${line.name}: ${join(
			line.links.map((link) => html`<a href="${href(path, link.path)}">${link.text}</a>`),
			', '
		)}</p>
`
)}${sections}${notes.length ? caseNotesTemplate(notes) : ''}${exampleData ? html`<script type="application/json" id="${EXAMPLES_ID}">${scriptJson(exampleData)}</script>
` : ''}`
	});
}

const GENDER_SIGNS = { masculine: MASCULINE, feminine: FEMININE };

function genderFact(gender: keyof typeof GENDER_SIGNS): Html {
	return html`<span class="gender gender-${gender}">${new Html(iconHtml(GENDER_SIGNS[gender]))}${label(gender).text}</span>`;
}

function examplesOf(display: Display, path: string, { phrases, builderOf }: FormExamples): ExampleData {
	const uses = display.usedIn.map((use) => {
		const builder = use.verb.entry && builderOf(use.verb.entry);
		return {
			cell: `declension.${use.number}.${use.case}`,
			text: [use.verb.text, ...(use.preposition ? [use.preposition.text] : []), use.text].join(' '),
			role: use.role,
			case: use.case,
			...(use.preposition ? { preposition: use.preposition.text } : {}),
			...(builder ? { builder: href(path, builder) } : {})
		};
	});
	return { id: display.id, phrases, uses };
}

/**
 * The tooltip script reads the notes of the page's case links from here, once per page rather than
 * once per link: a noun page links about 28 case names.
 */
function caseNotesTemplate(notes: (CaseNote & { key: CaseName })[]): Html {
	return html`<template id="case-notes">${notes.map(
		(note) => html`<div data-case="${note.key}"><strong>${note.name}</strong>${note.questions ? html` <span class="questions">${note.questions}</span>` : ''}<p>${note.description}</p></div>`
	)}</template>
`;
}

function describe(display: Display, pos: string): string {
	const parts = Object.entries(display.translations).map(([code, words]) => `${languageName(code)}: ${words.join(', ')}`);
	const text = `${display.plain} (${display.stressedForms.join(', ')}), lietuvių kalbos ${partOfSpeech(pos)}.${parts.length ? ` ${parts.join('. ')}` : ''}`;
	return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;
}

function section(heading: string, body: Html | Html[], headingId?: string, attributes?: Html): Html {
	return html`<section${attributes ?? ''}>
<h2${headingId ? html` id="${headingId}"` : ''}>${heading}</h2>
${body}
</section>
`;
}

function translationsSection(translations: Translations): Html | null {
	const languages = Object.entries(translations).filter(([, words]) => words.length);
	if (!languages.length) return null;
	return section(
		'Vertimai',
		html`<dl class="translations">${languages.map(
			([code, words]) => html`<dt>${languageName(code)}</dt><dd lang="${code}">${words.join(', ')}</dd>`
		)}</dl>`
	);
}

function glosses(translations: Record<string, string>): Html {
	const lines = Object.entries(translations);
	if (!lines.length) return new Html('');
	return html`<dl class="glosses">${lines.map(
		([code, text]) => html`<dt><abbr title="${languageName(code)}">${code.toUpperCase()}</abbr></dt><dd lang="${code}">${text}</dd>`
	)}</dl>`;
}

function exampleList(examples: Example[]): Html {
	return html`<ul class="examples">${examples.map(
		(example) => html`<li>${example.label.length ? html`<span class="note">${example.label.map((key) => label(key).text).join(', ')}</span>
` : ''}<p>${spelled(example.text)}</p>${glosses(example.translations)}</li>`
	)}</ul>`;
}

/** A governed case by its name and its question: kilmininkas (ko?). */
function governedCase(key: string, caseLink: CaseLink = (_, text) => html`${text}`): Html {
	return html`${caseLink(key, label(key).text)} (${caseQuestion(key)})`;
}

function sensesSection(senses: Display['senses']): Html | null {
	if (!senses.length) return null;
	return section(
		'Reikšmės',
		html`<ol class="senses">${senses.map(
			(sense) => html`<li>${sense.case ? html`<p class="note">+ ${governedCase(sense.case)}</p>` : ''}${sense.text ? html`<p>${spelled(sense.text)}</p>` : ''}${glosses(sense.translations)}${
				sense.source ? html`<p class="note">${sense.source.name}</p>` : ''
			}${
				sense.examples.length ? exampleList(sense.examples) : ''
			}</li>`
		)}</ol>`
	);
}

function tableTitle(table: Table): Html {
	const title = tableTitleText(table.title);
	return table.titleText ? html`${title}<span class="title-word">: ${spelledForms(table.titleText)}</span>` : html`${title}`;
}

/** A row's header: a person's pronoun and its note, a case's short name with the full name as its title, or the label. */
function rowHeader(key: string, caseLink: CaseLink): Html {
	const { text, pronoun } = label(key);
	if (pronoun) return html`${pronoun} <span class="note">${text}</span>`;
	return caseLink(key, abbreviated(key));
}

/**
 * The gender of a table's column, which tints its cells: the column's own (`feminine.plural`), or for
 * a column without one the noun's (`singular` of gãtvė is feminine).
 */
function genderOf(column: string, nounGender: string | undefined): string | undefined {
	const own = column.split('.')[0];
	return own === 'masculine' || own === 'feminine' ? own : nounGender;
}

/** The tint of a column's cells: its gender, and `plural` for a plural column, which takes the gender's stronger shade. */
function tintClass(column: string, nounGender: string | undefined): Html | '' {
	const gender = genderOf(column, nounGender);
	if (!gender) return '';
	return column.split('.').includes('plural') ? html` class="${gender} plural"` : html` class="${gender}"`;
}

/** The key of a paradigm cell, the same for an entry's every release: `declension.plural.genitive`. */
export const cellKey = (table: Table, column: string, row: string) => `${table.title}.${column}.${row}`;

/**
 * The section is marked with the entry and its cells with their keys, which the deck script and the
 * practice app read. They split a cell into forms at `, `, as the release joins them.
 */
function checkCells(entryKey: string, tables: Table[]): void {
	const seen = new Set<string>();
	for (const table of tables)
		for (const column of table.columns)
			for (const row of table.rows) {
				const form = table.cells[column]?.[row];
				if (!form) continue;
				const key = cellKey(table, column, row);
				if (seen.has(key)) throw new Error(`${entryKey}: two tables give the cell key ${key}`);
				seen.add(key);
				if (form.split(', ').some((part) => !part.trim() || part.includes(','))) throw new Error(`${entryKey}: the cell ${key} does not split into forms at ", ": ${form}`);
			}
}

/** The noun's gender, which the deck script keeps on its cards so that a study card's numeral agrees. */
function nounGender(display: Display): string | undefined {
	return display.facts.find((fact) => fact.key === 'masculine' || fact.key === 'feminine')?.key;
}

/**
 * Each table's title is a heading above its scrolling block, not a caption: a caption would scroll out
 * of view with the table.
 */
function tablesSection(tables: Table[], { entry, base, gender }: { entry: string; base: string; gender?: string }, caseLink: CaseLink): Html | null {
	if (!tables.length) return null;
	checkCells(entry, tables);
	const headingId = 'forms';
	const id = (index: number) => `table-${entry.replace(/[^a-z0-9]/gi, '-')}-${index}`;
	return section(
		'Formos',
		tables.map(
			(table, index) => html`<h3 id="${id(index)}">${tableTitle(table)}</h3>
<div class="table-scroll" role="region" aria-labelledby="${headingId} ${id(index)}" tabindex="0">
<table class="paradigm-table" aria-labelledby="${id(index)}">
<thead><tr><td></td>${table.columns.map((column) => html`<th scope="col"${tintClass(column, gender)}>${abbreviated(column)}</th>`)}</tr></thead>
<tbody>
${table.rows.map(
	(row) => html`<tr><th scope="row">${rowHeader(row, caseLink)}</th>${table.columns.map((column) => {
		const form = table.cells[column]?.[row];
		const tint = tintClass(column, gender);
		if (!form) return html`<td${tint}></td>`;
		return html`<td data-cell="${cellKey(table, column, row)}"${tint}>${spelledForms(form)}</td>`;
	})}</tr>
`
)}</tbody>
</table>
</div>
`
		),
		headingId,
		html` data-word="${entry}" data-base="${base}"${gender ? html` data-gender="${gender}"` : ''}`
	);
}

function examplesSection(examples: Example[]): Html | null {
	return examples.length ? section('Pavyzdžiai', exampleList(examples)) : null;
}

function listSection(heading: string, items: Html[]): Html | null {
	return items.length ? section(heading, html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>`) : null;
}

type LinkTo = (text: string, entry: string | undefined) => Html;

/** A word of a frame after its slot's preposition, when the slot has one: `į Kauną`. */
function afterPreposition(preposition: Linked | undefined, word: Html, link: LinkTo): Html {
	return preposition ? html`${link(preposition.text, preposition.entry)} ${word}` : word;
}

/**
 * A verb's slots, one line each: the role, the case question and the fillers in the form the slot asks
 * for, then the link to the verb's builder page when it has one.
 */
function frameSection(slots: FrameSlot[], link: LinkTo, builder: string | undefined): Html | null {
	if (!slots.length) return null;
	const lines = slots.map((slot) => {
		const question = slot.preposition ? `${withoutStress(slot.preposition.text)} ${caseQuestion(slot.case)}` : caseQuestion(slot.case);
		const fillers = slot.fillers.map((filler) => afterPreposition(slot.preposition, link(filler.text, filler.entry), link));
		return html`${roleLabel(slot.role)} <span class="note">(${question})</span>: ${join(fillers, ', ')}`;
	});
	return section(
		'Vartojimas',
		html`<ul>${lines.map((line) => html`<li>${line}</li>`)}</ul>${builder ? html`
<p><a href="${builder}">${BUILDER_LABELS.index}</a></p>` : ''}`
	);
}

/** The verbs whose slots the entry fills, each read as a phrase: `važiúoti gatvè`. */
function usesSection(uses: FrameUse[], link: LinkTo): Html | null {
	return listSection(
		'Vartojama su',
		uses.map((use) => html`${link(use.verb.text, use.verb.entry)} ${afterPreposition(use.preposition, spelled(use.text), link)}`)
	);
}

function relatedSection(heading: string, items: Related[], link: (text: string, entry: string | undefined) => Html): Html | null {
	return listSection(
		heading,
		items.map((item) => {
			const lines = Object.entries(item.translations).filter(([, words]) => words.length);
			return html`${link(item.text, item.entry)}${lines.length ? glosses(Object.fromEntries(lines.map(([code, words]) => [code, words.join(', ')]))) : ''}`;
		})
	);
}
