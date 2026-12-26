/**
 * The window with an example that a form in a noun's tables opens: a sentence with a verb whose
 * frame asks for the form, or the phrase of the form's case.
 */
import { compose, type SlotChoice, type Tense, TENSES, text } from 'lt-sentence';

import { formsOf } from '../builder/forms';
import { headerText } from '../header-text';
import type { BuilderData } from '../pages/builder';
import { placeUnder } from '../place-under';
import { button, SELECT_FIELD } from '../../../shared/controls';
import { withoutStress } from '../../../shared/spelling';
import { plainForms, stressedText } from '../../../shared/stress';
import { shownSpelling, stressShown } from '../word-menu/stress-switch';
import { EXAMPLES_ID, type ExampleData, type ExampleUse } from './data';

const GAP = '___';
const CLOSE = 'Uždaryti';
const VERB = 'Veiksmažodis';

type Sentences = { use: ExampleUse; data: BuilderData };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const name of Object.keys(attributes)) node.setAttribute(name, attributes[name]);
	node.append(...children);
	return node;
}

/** A text with its last [form] marked, in the spelling the page shows. Both are given with their stress marks, by which forms spelled alike differ. */
function marked(whole: string, form: string): (Node | string)[] {
	const at = whole.lastIndexOf(form);
	return at < 0 ? [shownSpelling(whole)] : [shownSpelling(whole.slice(0, at)), el('strong', {}, shownSpelling(form)), shownSpelling(whole.slice(at + form.length))];
}

const loaded: Record<string, Promise<BuilderData>> = {};

/** The data of a verb's builder page, loaded once; a failed load is tried again the next time. */
function load(url: string): Promise<BuilderData> {
	if (!loaded[url]) {
		loaded[url] = (async () => {
			const response = await fetch(url);
			if (!response.ok) throw new Error(`${url}: ${response.status}`);
			const source = new DOMParser().parseFromString(await response.text(), 'text/html').getElementById('duomenys');
			if (!source) throw new Error(`${url}: no sentence data`);
			return JSON.parse(source.textContent || '') as BuilderData;
		})();
		loaded[url].catch(() => delete loaded[url]);
	}
	return loaded[url];
}

/** The verb's sentence with the noun in the slot of the use, with nothing left to the seed. */
function sentenceOf({ use, data }: Sentences, noun: string, subject: number, tense: Tense): string | null {
	const { parts } = data.file;
	const slots: Record<number, SlotChoice> = {};
	parts.frame.slots.forEach((slot, index) => {
		const holds = slot.fillers.some((filler) => ('id' in filler ? filler.id === noun : (parts.members[filler.category] || []).indexOf(noun) >= 0));
		const preposition = slot.preposition ? slot.preposition.label : '';
		if (holds && slot.role === use.role && slot.case === use.case && preposition === withoutStress(use.preposition || '')) slots[index] = { filler: noun, determiner: null, adjective: null };
	});
	if (!Object.keys(slots).length) return null;
	const marker = parts.markers[tense][0];
	const composed = compose(parts, formsOf(data.file), { subject, tense, marker: marker ? marker.id : null, slots }, 0);
	return 'sentence' in composed ? text(composed.sentence) : null;
}

function start(section: HTMLElement, data: ExampleData): void {
	const name = el('strong', { id: 'form-example-name' });
	const place = el('span', { class: 'note' });
	const example = el('p', { class: 'form-example-text', id: 'form-example-text', 'aria-live': 'polite' });
	const controls = el('div', { class: 'form-example-controls' });
	const close = button('outlined', CLOSE);
	const dialog = el(
		'div',
		{ class: 'form-example', role: 'dialog', 'aria-labelledby': 'form-example-name', 'aria-describedby': 'form-example-text', tabindex: '-1' },
		el('p', {}, name, ' ', place),
		example,
		controls,
		el('p', {}, close)
	);
	let opened: HTMLButtonElement | null = null;

	const show = (whole: string, form: string) => {
		example.textContent = '';
		example.append(...marked(whole, form));
	};

	const hide = () => {
		opened = null;
		if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
	};

	const hideToForm = () => {
		const form = opened;
		hide();
		if (form) form.focus();
	};

	/** The controls of the sentences and the first of them: `jìs` and the present tense. */
	function showSentences(sentences: Sentences[], form: string): void {
		const [{ data: first }] = sentences;
		const { labels } = first;
		const forms = formsOf(first.file);
		const { subjects } = first.file.parts;
		const field = (label: string, options: string[], chosen: number) => {
			const select = el('select', { class: SELECT_FIELD }, ...options.map((option) => el('option', {}, option)));
			select.selectedIndex = chosen;
			select.addEventListener('change', update);
			return { select, line: el('label', {}, `${label} `, select) };
		};
		const he = subjects.map((subject) => subject.cell).indexOf('declension.masculine.singular.nominative');
		const verb = field(VERB, sentences.map(({ use }) => shownSpelling(use.text)), 0);
		const subject = field(labels.subject, subjects.map(({ id, cell }) => shownSpelling(forms.cells(id)[cell][0])), Math.max(0, he));
		const tense = field(labels.tense, TENSES.map((name) => labels.tenses[name]), TENSES.indexOf('present'));
		const link = el('a', {}, labels.index);

		function update(): void {
			const chosen = sentences[verb.select.selectedIndex];
			show(sentenceOf(chosen, data.id, subject.select.selectedIndex, TENSES[tense.select.selectedIndex]) || chosen.use.text, form);
			link.setAttribute('href', chosen.use.builder!);
			if (opened) placeUnder(opened, dialog);
		}

		controls.append(...(sentences.length > 1 ? [verb.line] : []), subject.line, tense.line, el('p', {}, link));
		update();
	}

	function open(button: HTMLButtonElement, td: HTMLTableCellElement): void {
		const cell = td.dataset.cell!;
		const forms = stressedText(button);
		const form = forms.split(', ')[0];
		const table = td.closest('table')!;
		const uses = data.uses.filter((use) => use.cell === cell);
		opened = button;
		name.textContent = stressShown() ? forms : plainForms(forms);
		place.textContent = [headerText((td.parentElement as HTMLTableRowElement).cells[0]), headerText(table.tHead!.rows[0].cells[td.cellIndex])].join(', ');
		controls.textContent = '';
		show(uses.length ? uses[0].text : data.phrases[cell.split('.')[2]].replace(GAP, form), form);
		// After the table's block, not inside it, where its scrolling would cut the window off.
		const block = table.parentElement!;
		block.parentElement!.insertBefore(dialog, block.nextSibling);
		placeUnder(button, dialog);
		dialog.focus();

		const composed = uses.filter((use) => use.builder);
		if (!composed.length) return;
		Promise.all(composed.map((use) => load(use.builder!).then((loadedData) => ({ use, data: loadedData }))))
			.then((sentences) => {
				if (opened === button && !controls.firstChild) showSentences(sentences, form);
			})
			// The window keeps the use it already shows.
			.catch(() => undefined);
	}

	const tds = section.querySelectorAll<HTMLTableCellElement>('td[data-cell]');
	for (let i = 0; i < tds.length; i++) {
		const td = tds[i];
		if (!data.phrases[td.dataset.cell!.split('.')[2]]) continue;
		const button = el('button', { type: 'button', class: 'form-button', 'aria-haspopup': 'dialog' }, ...Array.from(td.childNodes));
		button.addEventListener('click', () => open(button, td));
		td.appendChild(button);
	}

	close.addEventListener('click', hideToForm);
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && opened) hideToForm();
	});
	document.addEventListener('click', (event) => {
		const target = event.target as Element;
		if (opened && !dialog.contains(target) && !opened.contains(target)) hide();
	});
	window.addEventListener('resize', () => {
		if (opened) placeUnder(opened, dialog);
	});
}

const section = document.querySelector<HTMLElement>('section[data-word]');
const source = document.getElementById(EXAMPLES_ID);
if (section && source) start(section, JSON.parse(source.textContent || '') as ExampleData);
