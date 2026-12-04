import type { Display, Example, Related, Table, Translations } from '../data';

import { caseQuestion, heading, label, languageName, partOfSpeech, tableTitleText } from '../labels';
import { type Crumb, href, html, Html, join, page } from '../html';

/** One scheme's published categories the entry belongs to, as links. */
export type CategoryLine = { scheme: string; name: string; links: Crumb[] };

export type EntryPage = {
	key: string;
	display: Display;
	/** Where the entry is listed: its letter page, or the two-letter page of a split letter. */
	listing: Crumb[];
	baseUrl?: string;
	categories?: CategoryLine[];
};

export function entryPath(key: string): string {
	return `${key}.html`;
}

export function entryPage({ key, display, listing, baseUrl, categories = [] }: EntryPage): string {
	const path = entryPath(key);
	const pos = key.split('/')[0];
	const link = (text: string, entry: string | undefined) =>
		entry ? html`<a href="${href(path, entryPath(entry))}">${text}</a>` : html`${text}`;

	const sections = [
		translationsSection(display.translations),
		tablesSection(display.tables, display.key),
		sensesSection(display.senses),
		examplesSection(display.examples),
		listSection('Posakiai', display.phrases.map((phrase) => html`${phrase.text}`)),
		listSection('Dažni junginiai', display.collocations.map((text) => html`${text}`)),
		relatedSection('Sinonimai', display.synonyms, link),
		relatedSection('Antonimai', display.antonyms, link),
		listSection(
			'Dalyviai',
			display.participles.map((participle) => html`${link(participle.text, participle.entry)} <span class="note">${label(participle.type).text}</span>`)
		),
		listSection(
			'Pastovieji junginiai',
			display.idioms.map((idiom) => link(idiom.text, idiom.entry))
		)
	];

	const facts = [
		html`${partOfSpeech(pos)}`,
		...display.facts.map((fact) =>
			fact.key === 'derivedFrom'
				? html`${label(fact.key).text} ${link(fact.text ?? '', fact.entry)}`
				: fact.cases
					? html`${label(fact.key).text} ${join(fact.cases.map(governedCase), ', ')}`
					: html`${label(fact.key).text}`
		)
	];

	return page({
		path,
		title: `${display.baseForm} (${partOfSpeech(pos)}) – lietuvių kalbos žodynas`,
		description: describe(display, pos),
		crumbs: listing,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${display.baseForm}</h1>
<p class="facts">${join(facts, ' · ')}</p>
${categories.map(
	(line) =>
		html`<p class="categories">${line.name}: ${join(
			line.links.map((link) => html`<a href="${href(path, link.path)}">${link.text}</a>`),
			', '
		)}</p>
`
)}${sections}`
	});
}

function describe(display: Display, pos: string): string {
	const parts = Object.entries(display.translations).map(([code, words]) => `${languageName(code)}: ${words.join(', ')}`);
	const text = `${display.baseForm}, lietuvių kalbos ${partOfSpeech(pos)}.${parts.length ? ` ${parts.join('. ')}` : ''}`;
	return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;
}

function section(heading: string, body: Html | Html[]): Html {
	return html`<section>
<h2>${heading}</h2>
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
` : ''}<p>${example.text}</p>${glosses(example.translations)}</li>`
	)}</ul>`;
}

/** A governed case by its name and its question: kilmininkas (ko?). */
function governedCase(key: string): Html {
	return html`${label(key).text} (${caseQuestion(key)})`;
}

function sensesSection(senses: Display['senses']): Html | null {
	if (!senses.length) return null;
	return section(
		'Reikšmės',
		html`<ol class="senses">${senses.map(
			(sense) => html`<li>${sense.case ? html`<p class="note">+ ${governedCase(sense.case)}</p>` : ''}${sense.text ? html`<p>${sense.text}</p>` : ''}${glosses(sense.translations)}${
				sense.source ? html`<p class="note">${sense.source.name}</p>` : ''
			}${
				sense.examples.length ? exampleList(sense.examples) : ''
			}</li>`
		)}</ol>`
	);
}

function tableTitle(table: Table): Html {
	const title = tableTitleText(table.title);
	return table.titleText ? html`${title}: ${table.titleText}` : html`${title}`;
}

function rowHeader(key: string): Html {
	const { text, pronoun } = label(key);
	return pronoun ? html`${pronoun} <span class="note">${text}</span>` : html`${heading(key)}`;
}

function tablesSection(tables: Table[], entryKey: string): Html | null {
	if (!tables.length) return null;
	const id = (index: number) => `table-${entryKey.replace(/[^a-z0-9]/gi, '-')}-${index}`;
	return section(
		'Formos',
		tables.map(
			(table, index) => html`<div class="table-scroll" role="region" aria-labelledby="${id(index)}" tabindex="0">
<table>
<caption id="${id(index)}">${tableTitle(table)}</caption>
<thead><tr><td></td>${table.columns.map((column) => html`<th scope="col">${heading(column)}</th>`)}</tr></thead>
<tbody>
${table.rows.map(
	(row) => html`<tr><th scope="row">${rowHeader(row)}</th>${table.columns.map((column) => {
		const form = table.cells[column]?.[row];
		return form ? html`<td>${form}</td>` : html`<td></td>`;
	})}</tr>
`
)}</tbody>
</table>
</div>
`
		)
	);
}

function examplesSection(examples: Example[]): Html | null {
	return examples.length ? section('Pavyzdžiai', exampleList(examples)) : null;
}

function listSection(heading: string, items: Html[]): Html | null {
	return items.length ? section(heading, html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>`) : null;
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
