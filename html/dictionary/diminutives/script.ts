/**
 * The generator of the diminutives page: a search field for the dictionary's nouns, and the chosen
 * noun's diminutives, each with its declension. The page keeps the field's room from the first paint
 * (SEARCH_PLACE_SCRIPT).
 */
import { searchField } from '../../../shared/search-field';
import { readIndex, type SearchIndex, type SearchRecord } from '../../../shared/search/match';
import { declensionOf, type GeneratedWord, GENERATOR_DATA, type GeneratorData, readGeneratorData } from './data';
import { GENERATOR_LABELS as L } from './labels';

const INDEX_URL = 'paieska.json';

const fetchJson = (url: string): Promise<unknown> =>
	fetch(url).then((response) => {
		if (!response.ok) throw new Error(`${url}: ${response.status}`);
		return response.json();
	});

let data: GeneratorData | undefined;
let index: Promise<SearchIndex> | undefined;

// Fetched on the first focus and kept. The field suggests only nouns with diminutives, so it waits for both files.
const load = () =>
	(index = index || Promise.all([fetchJson(INDEX_URL).then(readIndex), fetchJson(GENERATOR_DATA).then(readGeneratorData)]).then(([words, diminutives]) => {
		data = diminutives;
		return words;
	}));

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	node.append(...children);
	return node;
}

function link(href: string, text: string): HTMLAnchorElement {
	const node = element('a', '', text);
	node.href = href;
	return node;
}

function declensionTable(word: string, { declensions }: GeneratorData): HTMLElement {
	const { gender, forms } = declensionOf(word, declensions);
	const template = document.getElementById(`declension-${gender}`) as HTMLTemplateElement;
	const box = element('div', 'table-scroll', document.importNode(template.content, true));
	box.tabIndex = 0;
	box.setAttribute('role', 'region');
	box.setAttribute('aria-label', word);
	box.querySelector('table')!.setAttribute('aria-label', word);
	for (const cell of Array.from(box.querySelectorAll('[data-cell]'))) cell.textContent = forms[cell.getAttribute('data-cell')!];
	return box;
}

function wordItem({ text, page, young }: GeneratedWord, from: GeneratorData): HTMLElement {
	const summary = element('summary', '', text);
	if (young) summary.append(' ', element('span', 'note', L.young));
	const details = element('details', '', summary);
	if (page) details.append(element('p', '', link(page, L.entry)));
	details.append(declensionTable(text, from));
	return element('li', '', details);
}

function group(heading: string, words: GeneratedWord[], from: GeneratorData, note?: string): Node[] {
	const list = element('ul', 'generated-words', ...words.map((word) => wordItem(word, from)));
	return [element('h4', '', heading), ...(note ? [element('p', 'note', note)] : []), list];
}

const place = document.getElementById('generator-field');
const result = document.getElementById('generator-result');
const status = document.getElementById('generator-status');

if (place && result && status) {
	const show = (noun: SearchRecord) => {
		const from = data!;
		const { used = [], formed = [] } = from.nouns[noun.u];
		result.textContent = '';
		result.append(
			element('h3', '', link(noun.u, noun.f)),
			...(used.length ? group(L.used, used, from) : []),
			...(formed.length ? group(L.formed, formed.map((text) => ({ text })), from, L.formedNote) : [])
		);
		const counts = [used.length && `${L.used}: ${used.length}`, formed.length && `${L.formed}: ${formed.length}`];
		status.textContent = [noun.f, ...counts.filter(Boolean)].join('. ');
	};

	const field = searchField({
		id: 'generator-input',
		label: L.field,
		crossLabel: L.clear,
		messages: { none: L.none, unavailable: L.unavailable },
		load,
		accept: (record) => record.p === 'noun' && !!data && record.u in data.nouns,
		choice: {
			choose: (record) => {
				field.setChoice(record.f);
				show(record);
			}
		}
	});
	place.appendChild(field.element);
}
