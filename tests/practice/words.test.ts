import { describe, expect, test } from 'vitest';

import { cellsIn, readPage } from '../../app/decks/words';
import { formsSection } from '../shared/dom';

/** An entry page's section with `mark`, whose cells hold both spellings, in a document that finds it by the marks it has. */
function entryPage(mark: string): Pick<Document, 'querySelector'> {
	const cell = (key: string, stressed: string, plain: string) => `<td data-cell="${key}"><span class="stressed">${stressed}</span><span class="plain"> ${plain}</span></td>`;
	const section = formsSection(`<section data-word="noun/gatve" data-base="gãtvė">
<h3 id="t">Linksniavimas</h3>
<table aria-labelledby="t"><thead><tr><td></td><th>Vien.</th><th>Daug.</th></tr></thead>
<tbody><tr><th>G.</th><td></td>${cell('declension.plural.accusative', 'gatvès', 'gatves')}</tr>
<tr><th>tu</th>${cell('imperative.imperative.secondSingular', 'važiúok, važiúoki', 'važiuok, važiuoki')}<td></td></tr></tbody></table>
</section>`);
	return { querySelector: (selector: string) => (selector === `section[${mark}]` ? section : null) } as Pick<Document, 'querySelector'>;
}

describe('the forms the deck page reads from an entry page', () => {
	test('are the stressed ones, each form of a cell on its own', () => {
		expect(cellsIn(readPage(entryPage('data-word')))).toEqual({
			'declension.plural.accusative': ['gatvès'],
			'imperative.imperative.secondSingular': ['važiúok', 'važiúoki']
		});
	});

	// A tab left open during a deployment runs the script of before, which looks for data-entry: it must
	// find nothing rather than put both spellings on a card as one form.
	test('are not taken from a section with the former mark', () => {
		expect(() => readPage(entryPage('data-entry'))).toThrow();
	});
});
