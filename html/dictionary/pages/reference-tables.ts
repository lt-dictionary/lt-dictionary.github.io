/** What the tables of the reference pages, such as the case page and the conjugation page, have in common. */
import { ARROW_RIGHT } from '../../../shared/icons';
import { iconHtml } from '../../../shared/icons/render';
import { html, Html } from '../html';

/** An arrow between two texts. A picture, since the site's font has no arrow; a screen reader reads `virsta`. */
export const ARROW = html` ${new Html(iconHtml(ARROW_RIGHT))}<span class="visually-hidden">virsta</span> `;

/** Endings as the page shows them, each once: `-o`, two of them as `-o / -io`. */
export const endings = (list: string[]) => [...new Set(list)].map((ending) => `-${ending}`).join(' / ');

/**
 * The columns that share another's column, by key: the soft variants of a declension or adjective
 * type (`ias` with `as`, `ius` with `us`, `ia` with `a`), the -is declension of širdìs with the -ė
 * declension of gãtvė, and the present type -ia with -a.
 */
const SHARED_COLUMNS: Record<string, string> = { ias: 'as', ius: 'us', ia: 'a', ies: 'e' };

/** Each column with the column that shares it, if any; a column that shares another's is not listed on its own. */
export function withSharedColumns<C extends { key: string }>(columns: C[]): [C, C | undefined][] {
	const keys = new Set(columns.map((column) => column.key));
	return columns
		.filter((column) => !(column.key in SHARED_COLUMNS && keys.has(SHARED_COLUMNS[column.key])))
		.map((column) => [column, columns.find((other) => SHARED_COLUMNS[other.key] === column.key)]);
}

/** A heading outside the scrolling box, not a caption: a caption would scroll out of view with the table. */
export function tableBlock(id: string, title: string, table: Html): Html {
	return html`<h2 id="${id}">${title}</h2>
<div class="table-scroll" role="region" aria-labelledby="${id}" tabindex="0">
<table class="case-table ${id}" aria-labelledby="${id}">
${table}</table>
</div>
`;
}
