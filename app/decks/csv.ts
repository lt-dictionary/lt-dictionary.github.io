/** A deck as a CSV table for a spreadsheet: a line of column names, then one row per card. */
import type { StoredCard } from '../../shared/decks/cards';
import { ADDING_LABELS } from '../../shared/decks/labels';
import { DECK_LABELS as L } from '../labels';
import { promptText } from '../practice/task';
import { openCard, taskOf } from './cards';
import { fileName } from './files';
import { markOf } from './store';

/** Excel splits a file by the list separator of the system's region, a semicolon in Lithuania, where the comma is the decimal sign. */
const SEPARATOR = ';';
/** Without it Excel reads the file in the system's older encoding and breaks the stressed letters. */
const BYTE_ORDER_MARK = '\ufeff';

const COLUMNS = [L.columns.base, L.columns.label, L.hint, L.columns.forms, ADDING_LABELS.way, L.columns.mark];

/** A comma needs quotes too: LibreOffice can split at commas and semicolons at once. */
const field = (text: string) => (/[;,"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);

export const csvFileName = (deckName: string) => fileName(deckName, 'csv');

export function csvFile(cards: StoredCard[]): string {
	const rows = [COLUMNS];
	for (const card of cards) {
		const open = openCard(card);
		if (!open) continue;
		const { prompt, right } = taskOf(open);
		const mark = markOf(card);
		// Without segments promptText falls back to the label, which has a column of its own.
		const hint = prompt.segments.length ? promptText(prompt) : (prompt.given ?? '');
		rows.push([prompt.subject, prompt.label, hint, right.join(', '), open.input.title, mark ? L.marks[mark] : '']);
	}
	return BYTE_ORDER_MARK + rows.map((row) => `${row.map(field).join(SEPARATOR)}\r\n`).join('');
}
