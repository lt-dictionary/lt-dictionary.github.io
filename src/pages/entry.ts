import type { Attribution, Display, Example, Related, Table, Translations } from '../data';

import { capitalize, caseQuestion, label, languageName, partOfSpeech } from '../labels';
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
		entry ? html`<a href="${href(path, entryPath(entry))}" lang="lt">${text}</a>` : html`<span lang="lt">${text}</span>`;

	const sections = [
		translationsSection(display.translations),
		attributionSection(display.attributions),
		tablesSection(display.tables, display.key),
		sensesSection(display.senses),
		examplesSection(display.examples),
		listSection('Phrases', display.phrases.map((phrase) => html`<span lang="lt">${phrase.text}</span>`)),
		listSection('Collocations', display.collocations.map((text) => html`<span lang="lt">${text}</span>`)),
		relatedSection('Synonyms', display.synonyms, link),
		relatedSection('Antonyms', display.antonyms, link),
		listSection(
			'Participles',
			display.participles.map((participle) => html`${link(participle.text, participle.entry)} <span class="note">${label(participle.type).en}</span>`)
		),
		listSection(
			'Idioms',
			display.idioms.map((idiom) => link(idiom.text, idiom.entry))
		)
	];

	const facts = [
		html`${partOfSpeech(pos)}`,
		...display.facts.map((fact) =>
			fact.key === 'derivedFrom'
				? html`${label(fact.key).en} ${link(fact.text ?? '', fact.entry)}`
				: fact.cases
					? html`${label(fact.key).en} ${join(fact.cases.map(governedCase), ', ')}`
					: html`${label(fact.key).en}`
		)
	];

	return page({
		path,
		title: `${display.baseForm} (${partOfSpeech(pos)}) – Lithuanian dictionary`,
		description: describe(display, pos),
		crumbs: listing,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1" lang="lt">${display.baseForm}</h1>
<p class="facts">${join(facts, ' · ')}</p>
${display.unverified ? html`<p class="unverified">Translations not checked</p>
` : ''}${categories.map(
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
	const text = `${display.baseForm}, Lithuanian ${partOfSpeech(pos)}.${parts.length ? ` ${parts.join('. ')}` : ''}`;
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
		'Translations',
		html`<dl class="translations">${languages.map(
			([code, words]) => html`<dt>${languageName(code)}</dt><dd lang="${code}">${words.join(', ')}</dd>`
		)}</dl>`
	);
}

/** One line per source with a URL, as CC BY-SA asks of a page that shows Wiktionary text. */
function attributionSection(attributions: Attribution[]): Html | null {
	if (!attributions.length) return null;
	return html`${attributions.map((source) => {
		const name = html`<a href="${source.page ?? source.url}">${source.name}</a>`;
		const license = source.license ? (source.licenseUrl ? html`, <a href="${source.licenseUrl}" rel="license">${source.license}</a>` : html`, ${source.license}`) : '';
		return html`<p class="attribution">Source: ${name}${license}</p>
`;
	})}`;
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
		(example) => html`<li>${example.label.length ? html`<span class="note">${example.label.map((key) => label(key).en).join(', ')}</span>
` : ''}<p lang="lt">${example.text}</p>${glosses(example.translations)}</li>`
	)}</ul>`;
}

/** A governed case by its English name and its Lithuanian question: genitive (ko?). */
function governedCase(key: string): Html {
	return html`${label(key).en} (<span lang="lt">${caseQuestion(key)}</span>)`;
}

function sensesSection(senses: Display['senses']): Html | null {
	if (!senses.length) return null;
	return section(
		'Senses',
		html`<ol class="senses">${senses.map(
			(sense) => html`<li>${sense.case ? html`<p class="note">+ ${governedCase(sense.case)}</p>` : ''}${sense.text ? html`<p lang="lt">${sense.text}</p>` : ''}${glosses(sense.translations)}${
				sense.source ? html`<p class="note">${sense.source.name}</p>` : ''
			}${
				sense.examples.length ? exampleList(sense.examples) : ''
			}</li>`
		)}</ol>`
	);
}

function tableTitle(table: Table): Html {
	const title = capitalize(label(table.title).en);
	return table.titleText ? html`${title}: <span lang="lt">${table.titleText}</span>` : html`${title}`;
}

function rowHeader(key: string): Html {
	const { en, lt } = label(key);
	return lt ? html`<span lang="lt">${lt}</span> <span class="note">${en}</span>` : html`${capitalize(en)}`;
}

function tablesSection(tables: Table[], entryKey: string): Html | null {
	if (!tables.length) return null;
	const id = (index: number) => `table-${entryKey.replace(/[^a-z0-9]/gi, '-')}-${index}`;
	return section(
		'Forms',
		tables.map(
			(table, index) => html`<div class="table-scroll" role="region" aria-labelledby="${id(index)}" tabindex="0">
<table>
<caption id="${id(index)}">${tableTitle(table)}</caption>
<thead><tr><td></td>${table.columns.map((column) => html`<th scope="col">${capitalize(label(column).en)}</th>`)}</tr></thead>
<tbody>
${table.rows.map(
	(row) => html`<tr><th scope="row">${rowHeader(row)}</th>${table.columns.map((column) => {
		const form = table.cells[column]?.[row];
		return form ? html`<td lang="lt">${form}</td>` : html`<td></td>`;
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
	return examples.length ? section('Examples', exampleList(examples)) : null;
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
