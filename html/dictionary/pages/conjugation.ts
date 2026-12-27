import { ARROW_RIGHT } from '../../../shared/icons';
import { iconHtml } from '../../../shared/icons/render';
import type { ConjugationReference, ExampleVerb, Person, VerbType } from '../data';

import { href, html, Html, join, page, SITE_NAME } from '../html';
import { CONJUGATION_LABELS as L, label } from '../labels';
import { entryPath } from './entry';
import { endings, tableBlock, withSharedColumns } from './reference-tables';

/** The conjugation page at the website's root. */
export const CONJUGATION_PAGE = 'conjugation.html';

/** The third person has one row: its singular and plural forms are always the same. */
const PERSON_ROWS: Person[] = ['firstSingular', 'secondSingular', 'thirdSingular', 'firstPlural', 'secondPlural'];

/** `aš`, and `jis, ji, jie, jos` for the third person's one row. */
function rowName(person: Person): string {
	const keys = person === 'thirdSingular' ? ['thirdSingular', 'thirdPlural'] : [person];
	return keys.map((key) => label(key).pronoun!.replace(' / ', ', ')).join(', ');
}

function verbLink(entry: string | undefined, text: string): Html {
	return entry ? html`<a href="${href(CONJUGATION_PAGE, entryPath(entry))}">${text}</a>` : html`${text}`;
}

const infinitives = (verbs: ExampleVerb[]) => join(verbs.map((verb) => verbLink(verb.entry, verb.infinitive)), ', ');

/** The main ending of each list with the main form of each example below; a dash for a person without one. */
function cell(endingLists: (string[] | undefined)[], formLists: (string[] | undefined)[]): Html {
	const main = (lists: (string[] | undefined)[]) => lists.flatMap((list) => list?.slice(0, 1) ?? []);
	const shown = main(endingLists);
	if (!shown.length) return html`<td><span aria-hidden="true">—</span><span class="visually-hidden">${L.noForm}</span></td>`;
	return html`<td>${endings(shown)}<span class="example">${main(formLists).join(', ')}</span></td>`;
}

function personRows(cells: (person: Person) => Html[]): Html {
	return html`<tbody>
${PERSON_ROWS.map((person) => html`<tr><th scope="row">${rowName(person)}</th>${cells(person)}</tr>
`)}</tbody>
`;
}

function principalPartsTable({ verbs }: ConjugationReference): Html {
	return tableBlock(
		'principal-parts',
		L.principalParts,
		html`<thead>
<tr><th scope="col">${L.infinitive}</th><th scope="col">${L.present}</th><th scope="col">${L.past}</th></tr>
</thead>
<tbody>
${verbs.map((verb) => html`<tr><th scope="row">${verbLink(verb.entry, verb.infinitive)}</th><td>${verb.present}</td><td>${verb.past}</td></tr>
`)}</tbody>
`
	);
}

/** The present or the past: one column per third person ending, with the example verbs that take it. */
function typesTable(id: string, title: string, types: VerbType[]): Html {
	const columns = withSharedColumns(types).map(([type, shared]) => (shared ? [type, shared] : [type]));
	const thirdPerson = (column: VerbType[]) => endings(column.map((type) => type.endings.thirdSingular![0]));
	return tableBlock(
		id,
		title,
		html`<thead>
<tr><td></td>${columns.map((column) => html`<th scope="col">${thirdPerson(column)}<span class="example">${infinitives(column.flatMap((type) => type.examples))}</span></th>`)}</tr>
</thead>
${personRows((person) =>
	columns.map((column) =>
		cell(
			column.map((type) => type.endings[person]),
			column.flatMap((type) => type.examples.map((example) => example.forms[person]))
		)
	)
)}`
	);
}

function infinitiveTable({ infinitive: { example, tenses } }: ConjugationReference): Html {
	return tableBlock(
		'infinitive',
		L.fromInfinitive,
		html`<thead>
<tr><td rowspan="2"></td><th scope="colgroup" colspan="${tenses.length}">${verbLink(example.entry, example.infinitive.replace(/ti$/, '-ti'))}</th></tr>
<tr>${tenses.map((tense) => html`<th scope="col">${L.tenses[tense.key]}</th>`)}</tr>
</thead>
${personRows((person) => tenses.map((tense) => cell([tense.endings[person]], [tense.forms[person]])))}`
	);
}

/** An arrow between two texts. A picture, since the site's font has no arrow; a screen reader reads `virsta`. */
const ARROW = html` ${new Html(iconHtml(ARROW_RIGHT))}<span class="visually-hidden">${L.becomes}</span> `;

function changesTable({ changes }: ConjugationReference): Html {
	return tableBlock(
		'changes',
		L.changes,
		html`<thead>
<tr><th scope="col">${L.changeColumn}</th><th scope="col">${L.placeColumn}</th><th scope="col">${L.exampleColumn}</th></tr>
</thead>
<tbody>
${changes.map(
	(change) => html`<tr><th scope="row">${change.before}${ARROW}${change.after}</th><td>${L.places[change.place]}</td><td>${verbLink(change.entry, change.from)}${ARROW}${change.to}</td></tr>
`
)}</tbody>
`
	);
}

export function conjugationPage(reference: ConjugationReference, baseUrl?: string): string {
	return page({
		path: CONJUGATION_PAGE,
		title: `${L.title} – ${SITE_NAME.toLowerCase()}`,
		description: 'Lietuvių kalbos veiksmažodžių asmenavimas: laikų ir nuosakų galūnės su pavyzdžiais, priebalsių pokyčiai.',
		here: L.title,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${L.title}</h1>
${principalPartsTable(reference)}${typesTable('present', L.present, reference.present)}${typesTable('past', L.past, reference.past)}${infinitiveTable(reference)}${changesTable(reference)}`
	});
}
