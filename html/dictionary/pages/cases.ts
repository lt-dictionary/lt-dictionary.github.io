import type { CaseExample, CaseName, CaseReference, CaseReferenceEntry } from '../data';

import { CASES_PAGE, type CaseNote } from '../case-links';
import { abbreviated, CASE_LABELS, caseQuestionLine, heading } from '../labels';
import { href, html, Html, join, page, SITE_NAME } from '../html';
import { entryPath } from './entry';

type Gender = 'masculine' | 'feminine';
type NumberKey = 'singular' | 'plural';
const NUMBERS: NumberKey[] = ['singular', 'plural'];

/** A column of an endings table: its gender, its header, and its endings in each case and number. */
type Column = { gender: Gender; head: Html; cell: (entry: CaseReferenceEntry, number: NumberKey) => string };

/** Endings as the page shows them, each once: `-o`, two of them as `-o / -io`. */
const endings = (list: string[]) => [...new Set(list)].map((ending) => `-${ending}`).join(' / ');

/** A case's name as a heading: `Kilmininkas`. */
export const caseName = (key: string) => heading(key);

/** The ids of the page's tables; `cases.html#<case>` names a row of the first. */
const TABLE_IDS = { cases: 'cases', nouns: 'nouns', adjectives: 'adjectives', numerals: 'numerals' };

function exampleOf(path: string, word: CaseExample): Html {
	return word.entry ? html`<a href="${href(path, entryPath(word.entry))}">${word.baseForm}</a>` : html`${word.baseForm}`;
}

/**
 * The columns that share another's column, by key: the soft variants of a declension or adjective
 * type (`ias` with `as`, `ius` with `us`, `ia` with `a`), and the -is declension of širdìs with the
 * -ė declension of gãtvė.
 */
const SHARED_COLUMNS: Record<string, string> = { ias: 'as', ius: 'us', ia: 'a', ies: 'e' };

/** Each column with the column that shares it, if any; a column that shares another's is not listed on its own. */
function withSharedColumns<C extends { key: string }>(columns: C[]): [C, C | undefined][] {
	const keys = new Set(columns.map((column) => column.key));
	return columns
		.filter((column) => !(column.key in SHARED_COLUMNS && keys.has(SHARED_COLUMNS[column.key])))
		.map((column) => [column, columns.find((other) => SHARED_COLUMNS[other.key] === column.key)]);
}

function head(path: string, nominatives: string[], examples: CaseExample[]): Html {
	return html`${endings(nominatives)}<span class="example">${join(examples.map((example) => exampleOf(path, example)), ', ')}</span>`;
}

/** The release gives the columns per case; every case lists the same columns in the same order. */
function nounColumns(path: string, reference: CaseReference): Column[] {
	const first = reference.cases[0].nouns;
	return (['masculine', 'feminine'] as const).flatMap((gender) =>
		withSharedColumns(first.filter((column) => column.gender === gender)).map(([hard, soft]) => {
			const pair = soft ? [hard, soft] : [hard];
			return {
				gender,
				head: head(path, pair.map((column) => column.nominative), pair.map((column) => column.example)),
				cell: (entry: CaseReferenceEntry, number: NumberKey) => endings(pair.flatMap((column) => entry.nouns.find((n) => n.key === column.key)![number]))
			};
		})
	);
}

function adjectiveColumns(path: string, reference: CaseReference): Column[] {
	const types = withSharedColumns(reference.cases[0].adjectives);
	return (['masculine', 'feminine'] as const).flatMap((gender) =>
		types.map(([hard, soft]) => {
			const pair = soft ? [hard, soft] : [hard];
			return {
				gender,
				head: head(path, pair.map((type) => type[gender].nominative), pair.map((type) => type.example)),
				cell: (entry: CaseReferenceEntry, number: NumberKey) =>
					endings(pair.flatMap((type) => entry.adjectives.find((a) => a.key === type.key)![gender][number]))
			};
		})
	);
}

/** The class a plural row's cells add, which gives them the stronger shade of their gender's tint. */
const plural = (number: NumberKey) => (number === 'plural' ? ' plural' : '');

/** A heading outside the scrolling box, not a caption: a caption would scroll out of view with the table. */
function tableBlock(id: string, title: string, table: Html): Html {
	return html`<h2 id="${id}">${title}</h2>
<div class="table-scroll" role="region" aria-labelledby="${id}" tabindex="0">
<table class="case-table ${id}" aria-labelledby="${id}">
${table}</table>
</div>
`;
}

/**
 * The body of a table by case and number: two rows per case, its singular then its plural. The case's
 * short name heads both rows in one cell (`K.`), the number's heads each row (`Vien.`, `Daug.`).
 */
function caseRows(reference: CaseReference, cells: (entry: CaseReferenceEntry, number: NumberKey) => Html[]): Html {
	return html`<tbody>
${reference.cases.flatMap((entry) =>
	NUMBERS.map(
		(number) => html`<tr${number === 'singular' ? html` class="case-start"` : ''}>${
			number === 'singular' ? html`<th scope="rowgroup" rowspan="2" class="case-name">${abbreviated(entry.case)}</th>` : ''
		}<th scope="row" class="number">${abbreviated(number)}</th>${cells(entry, number)}</tr>
`
	)
)}</tbody>
`;
}

/** The gender headers over the columns, the only header row of a table with no column of its own name. */
function genderHead(columns: { gender: Gender }[]): Html {
	const count = (gender: Gender) => columns.filter((column) => column.gender === gender).length;
	return html`<th scope="colgroup" colspan="${count('masculine')}" class="masculine">${CASE_LABELS.masculine}</th><th scope="colgroup" colspan="${count('feminine')}" class="feminine start">${CASE_LABELS.feminine}</th>`;
}

/**
 * A table of endings: the gender groups and then one header per column (its nominative singular endings
 * and example words) head the columns; the rows are the cases by number.
 */
function endingsTable(id: string, title: string, reference: CaseReference, columns: Column[]): Html {
	const masculine = columns.filter((column) => column.gender === 'masculine').length;
	// The first feminine column gets a thicker left border that separates the two genders.
	const cls = (index: number) => (index === masculine ? 'feminine start' : columns[index].gender);
	return tableBlock(
		id,
		title,
		html`<thead>
<tr><td rowspan="2" colspan="2"></td>${genderHead(columns)}</tr>
<tr>${columns.map((column, index) => html`<th scope="col" class="${cls(index)}">${column.head}</th>`)}</tr>
</thead>
${caseRows(reference, (entry, number) => columns.map((column, index) => html`<td class="${cls(index)}${plural(number)}">${column.cell(entry, number)}</td>`))}`
	);
}

/** The numerals one to nine: the cases by number as rows, the genders as columns. */
function numeralsTable(reference: CaseReference): Html {
	const genders = [{ gender: 'masculine' as const }, { gender: 'feminine' as const }];
	return tableBlock(
		TABLE_IDS.numerals,
		CASE_LABELS.numerals,
		html`<thead>
<tr><td colspan="2"></td>${genderHead(genders)}</tr>
</thead>
${caseRows(reference, (entry, number) => [
	html`<td class="masculine${plural(number)}">${entry.numerals.masculine[number]}</td>`,
	html`<td class="feminine start${plural(number)}">${entry.numerals.feminine[number]}</td>`
])}`
	);
}

/** One row per case, with the case's key as the row's id: its name, its questions and, when given, its description. */
function overviewTable(reference: CaseReference): Html {
	const described = reference.cases.some((entry) => entry.description);
	return tableBlock(
		TABLE_IDS.cases,
		CASE_LABELS.overview,
		html`<thead>
<tr><th scope="col">${CASE_LABELS.caseColumn}</th><th scope="col">${CASE_LABELS.questionsColumn}</th>${described ? html`<th scope="col">${CASE_LABELS.descriptionColumn}</th>` : ''}</tr>
</thead>
<tbody>
${reference.cases.map(
	(entry) => html`<tr id="${entry.case}"><th scope="row">${caseName(entry.case)}</th><td>${caseQuestionLine(entry.case)}</td>${
		described ? html`<td>${entry.description ?? ''}</td>` : ''
	}</tr>
`
)}</tbody>
`
	);
}

export function casesPage(reference: CaseReference, baseUrl?: string): string {
	const path = CASES_PAGE;
	return page({
		path,
		title: `${CASE_LABELS.title} – ${SITE_NAME.toLowerCase()}`,
		description: `Lietuvių kalbos linksniai: klausimai, daiktavardžių ir būdvardžių galūnės, skaitvardžiai.`,
		here: CASE_LABELS.title,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${CASE_LABELS.title}</h1>
<p>${CASE_LABELS.intro}</p>
${overviewTable(reference)}${endingsTable(TABLE_IDS.nouns, CASE_LABELS.nouns, reference, nounColumns(path, reference))}${endingsTable(TABLE_IDS.adjectives, CASE_LABELS.adjectives, reference, adjectiveColumns(path, reference))}${numeralsTable(reference)}`
	});
}

/** The note of every case the release describes; a case without a description gets no tooltip. */
export function caseNotes(reference: CaseReference): Map<CaseName, CaseNote> {
	const notes = new Map<CaseName, CaseNote>();
	for (const entry of reference.cases) {
		if (entry.description) notes.set(entry.case, { name: caseName(entry.case), questions: caseQuestionLine(entry.case), description: entry.description });
	}
	return notes;
}
