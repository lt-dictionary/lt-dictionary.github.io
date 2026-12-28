import { useEffect, useMemo, useRef } from 'preact/hooks';

import { type EntryForms, type FormTable as Table, formsOfTable, type Header } from '../../../shared/decks/entry-forms';
import type { WordFormParams } from '../../../shared/decks/word-form';
import { rangeSelect } from '../../../shared/range-select';
import { DECK_LABELS as L } from '../../labels';
import { Choice } from '../../ui/choice';

type Props = {
	forms: EntryForms;
	/** Whether the deck holds the form's card already. */
	held: (form: WordFormParams) => boolean;
	/** The keys of the cells the learner checked. */
	picked: ReadonlySet<string>;
	/** Must stay the same function between drawings: the tables are not drawn again when only it changes. */
	onPick: (cells: string[], on: boolean) => void;
};

/** The tables of a word's entry page with a checkbox for each form and one for each whole table. */
export function FormTables({ forms, held, picked, onPick }: Props) {
	const place = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const tables = place.current!;
		rangeSelect(tables, () => Array.from(tables.querySelectorAll<HTMLInputElement>('td input')));
	}, []);
	return (
		<div ref={place}>
			{forms.tables.map((table) => (
				<FormTable key={table.title} table={table} held={held} picked={picked} onPick={onPick} />
			))}
		</div>
	);
}

type State = 'held' | 'picked' | 'free';

function FormTable({ table, held, picked, onPick }: Omit<Props, 'forms'> & { table: Table }) {
	const states = formsOfTable(table).map((form): State => (held(form) ? 'held' : picked.has(form.cell) ? 'picked' : 'free'));
	// An adjective has 112 checkboxes: a press draws again only the table it is in.
	return useMemo(() => drawTable(table, states, onPick), [table, states.join()]);
}

function drawTable(table: Table, states: State[], onPick: Props['onPick']) {
	const all = formsOfTable(table);
	const free = all.filter((_, i) => states[i] !== 'held').map((form) => form.cell);
	return (
		<>
			<div class="form-table-title">
				<h3>
					{table.title}
					{table.word ? `: ${table.word}` : null}
				</h3>
				<Choice type="checkbox" checked={states.indexOf('free') < 0} disabled={!free.length} aria-label={`${L.allForms}: ${table.title}`} onChange={(event) => onPick(free, event.currentTarget.checked)}>
					{L.allForms}
				</Choice>
			</div>
			<div class="table-scroll" role="region" tabindex={0} aria-label={table.title}>
				<table class="paradigm-table">
					<thead>
						<tr>
							<td />
							{table.columns.map((column) => (
								<th key={column.full} scope="col" class={column.tint}>
									<HeaderText header={column} />
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{table.rows.map(({ header, cells }) => (
							<tr key={header.full + header.note}>
								<th scope="row">
									<HeaderText header={header} />
								</th>
								{cells.map((form, i) => (
									<td key={table.columns[i].full} class={table.columns[i].tint}>
										{form ? <FormBox form={form} state={states[all.indexOf(form)]} onPick={onPick} /> : null}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
}

function HeaderText({ header: { text, full, note } }: { header: Header }) {
	return (
		<>
			{text === full ? text : <abbr title={full}>{text}</abbr>}
			{note ? <span class="note">{note}</span> : null}
		</>
	);
}

function FormBox({ form, state, onPick }: { form: WordFormParams; state: State; onPick: Props['onPick'] }) {
	return (
		<Choice type="checkbox" checked={state !== 'free'} disabled={state === 'held'} onChange={(event) => onPick([form.cell], event.currentTarget.checked)}>
			<span lang="lt">{form.forms.join(', ')}</span>
			<span class="visually-hidden">{` (${form.label})`}</span>
		</Choice>
	);
}
