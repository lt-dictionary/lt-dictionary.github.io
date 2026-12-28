/**
 * The forms of an entry page's tables as plain data, with what a card keeps of each. The entry page's
 * script reads the page it runs on; the practice app reads pages it fetched, which are never shown.
 */
import { headerText } from '../header-text';
import { stressedText } from '../stress';
import type { Forms, Gender, WordFormParams } from './word-form';

/** `text`: as the table shows it, `Vien.`; `full`: as it is read away from the table, `Vienaskaita`; `note`: the line under a person's pronoun. */
export type Header = { text: string; full: string; note: string };
/** `tint`: the classes of the column's gender and number. */
export type Column = Header & { tint: string };
/** `cells`: one for each column, null where the table has no form. */
export type Row = { header: Header; cells: (WordFormParams | null)[] };
/** `word`: the comparative or superlative the title names after its text, or empty. */
export type FormTable = { title: string; word: string; columns: Column[]; rows: Row[] };
export type EntryForms = { entry: string; baseForm: string; gender?: Gender; tables: FormTable[] };

function header(th: Element): Header {
	const abbr = th.querySelector('abbr');
	const note = th.querySelector('.note');
	const full = headerText(th);
	return { text: abbr ? (abbr.textContent || '').trim() : full, full, note: note ? (note.textContent || '').trim() : '' };
}

/** Reads the section `Formos`, `section[data-word]`, of an entry page. */
export function readEntry(section: HTMLElement): EntryForms {
	const entry = section.dataset.word!;
	const baseForm = section.dataset.base!;
	const gender = section.dataset.gender === 'masculine' || section.dataset.gender === 'feminine' ? section.dataset.gender : undefined;
	const tables = Array.from(section.querySelectorAll('table')).map((table): FormTable => {
		// Not the global document: the page read may be a fetched one.
		const heading = section.ownerDocument.getElementById(table.getAttribute('aria-labelledby') || '');
		const title = headerText(heading);
		const word = heading && heading.querySelector('.title-word');
		const columns = Array.from(table.querySelectorAll('thead th')).map((th): Column => ({ ...header(th), tint: th.className }));
		const rows = Array.from(table.querySelectorAll('tbody tr')).map((tr): Row => {
			const row = header(tr.querySelector('th')!);
			const cells = Array.from(tr.querySelectorAll('td')).map((td, i): WordFormParams | null => {
				if (!td.dataset.cell) return null;
				const form: WordFormParams = { entry, cell: td.dataset.cell, baseForm, label: `${title}: ${row.full}, ${columns[i].full}`, forms: stressedText(td).split(', ') as unknown as Forms };
				if (gender) form.gender = gender;
				return form;
			});
			return { header: row, cells };
		});
		return { title, word: word ? stressedText(word) : '', columns, rows };
	});
	return { entry, baseForm, gender, tables };
}

/** Every form of a table, row by row, in the order of its cells on the page. */
export const formsOfTable = (table: FormTable) => table.rows.reduce<WordFormParams[]>((all, { cells }) => all.concat(cells.filter((form): form is WordFormParams => form !== null)), []);

/** Every form of the entry, in the page's order. */
export const formsOf = ({ tables }: EntryForms) => tables.reduce<WordFormParams[]>((all, table) => all.concat(formsOfTable(table)), []);
