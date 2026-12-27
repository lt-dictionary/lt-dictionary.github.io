/** A table of forms, printed alike on the entry pages and, empty, on the page of diminutives. */
import type { Table } from '../data';
import { html, type Html } from '../html';
import { abbreviated, label } from '../labels';

/** A case name as a link to its row of the case page, or as it is when the site has no case page. */
export type CaseLink = (key: string, text: Html | string) => Html;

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

type TableOptions = {
	/** The id of the heading that names the table. */
	labelledBy?: string;
	/** The noun's gender, which tints the columns without one of their own. */
	gender?: string;
	caseLink: CaseLink;
	/** What a cell shows; a cell without a form gets no key either. */
	content: (column: string, row: string) => Html | undefined;
};

export function paradigmTable(table: Table, { labelledBy, gender, caseLink, content }: TableOptions): Html {
	return html`<table class="paradigm-table"${labelledBy ? html` aria-labelledby="${labelledBy}"` : ''}>
<thead><tr><td></td>${table.columns.map((column) => html`<th scope="col"${tintClass(column, gender)}>${abbreviated(column)}</th>`)}</tr></thead>
<tbody>
${table.rows.map(
	(row) => html`<tr><th scope="row">${rowHeader(row, caseLink)}</th>${table.columns.map((column) => {
		const tint = tintClass(column, gender);
		const shown = content(column, row);
		return shown ? html`<td data-cell="${cellKey(table, column, row)}"${tint}>${shown}</td>` : html`<td${tint}></td>`;
	})}</tr>
`
)}</tbody>
</table>`;
}
