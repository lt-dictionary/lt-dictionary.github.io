/**
 * The deck controls of an entry page: add every form of the stressed tables, or the forms the reader
 * checks, to the current deck that the practice app at ../practice/ keeps in local storage.
 */
import { added, allHeld, DECK_LABELS as L, deckLine, full } from './labels';
import { findWord, PHRASE_PRONOUNS, phraseCards, repeatedAt, searchKey, type WordCells } from './phrase';
import type { NewCard } from '../../../shared/decks/cards';
import { addCards, CARD_LIMIT, currentDeck, type Decks, parseDecks, STORAGE_KEY } from '../../../shared/decks/store';
import { choiceCard, choiceKey, formKey, type Forms, hasStressCard, lettersCard, lettersKey, stressCard, stressKey, type WordFormParams, typedCard, wrongForms } from '../../../shared/decks/word-form';
import { rangeSelect } from '../../../shared/range-select';

type Cell = { td: HTMLTableCellElement; form: WordFormParams; text: string };

function element<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const name of Object.keys(attributes)) node.setAttribute(name, attributes[name]);
	for (const child of children) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
	return node;
}

const ICONS = {
	add: 'M12 5v14M5 12h14',
	select: 'M4 6l2 2 4-4M4 16l2 2 4-4M13 7h7M13 17h7',
	addSelected: 'M4 7l2 2 4-4M13 7h7M13 17h7M7 13v8M3 17h8',
	remove: 'M6 6l12 12M18 6L6 18'
};

/** A button with an icon before its text. The icon is hidden from screen readers, the text names the button. */
function iconButton(icon: keyof typeof ICONS, text: string): HTMLButtonElement {
	const svgNs = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(svgNs, 'svg');
	const attributes: Record<string, string> = { class: 'deck-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' };
	for (const name of Object.keys(attributes)) svg.setAttribute(name, attributes[name]);
	const path = document.createElementNS(svgNs, 'path');
	path.setAttribute('d', ICONS[icon]);
	svg.appendChild(path);
	return element('button', { type: 'button' }, svg, text);
}

/** Reading `window.localStorage` throws where storage is blocked, and some browsers refuse only the write. */
function workingStorage(): Storage | null {
	try {
		const storage = window.localStorage;
		storage.setItem(`${STORAGE_KEY}-test`, '1');
		storage.removeItem(`${STORAGE_KEY}-test`);
		return storage;
	} catch {
		return null;
	}
}

const today = () => new Date().toISOString().slice(0, 10);

function randomId(): string {
	const bytes = new Uint8Array(6);
	window.crypto.getRandomValues(bytes);
	let id = '';
	for (let i = 0; i < bytes.length; i++) id += (bytes[i] % 36).toString(36);
	return id;
}

/**
 * A header's text without its notes: the pronoun `aš` of `aš 1 asm. vns.`, a comparative's title without
 * its word, and a case's full name rather than its short one (`Kilmininkas`, not `K.`), since a card's
 * label is read away from the table.
 */
function headerText(node: Element | null | undefined): string {
	if (!node) return '';
	let text = '';
	for (let i = 0; i < node.childNodes.length; i++) {
		const child = node.childNodes[i];
		if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
		else if (child instanceof Element && !child.classList.contains('note') && !child.classList.contains('title-word')) {
			const abbr = child.tagName === 'ABBR' ? child : child.querySelector('abbr[title]');
			text += abbr ? abbr.getAttribute('title') : child.textContent;
		}
	}
	return text.trim();
}

function cellsOf(section: HTMLElement): Cell[] {
	const entry = section.dataset.entry!;
	const baseForm = section.dataset.base!;
	const gender = section.dataset.gender;
	const cells: Cell[] = [];
	const tds = section.querySelectorAll<HTMLTableCellElement>('td[data-cell]');
	for (let i = 0; i < tds.length; i++) {
		const td = tds[i];
		const table = td.closest('table')!;
		const row = td.parentElement as HTMLTableRowElement;
		const column = table.tHead ? table.tHead.rows[0].cells[td.cellIndex] : null;
		const title = document.getElementById(table.getAttribute('aria-labelledby') || '');
		const label = `${headerText(title)}: ${headerText(row.querySelector('th'))}, ${headerText(column)}`;
		const text = (td.textContent || '').trim();
		const form: WordFormParams = { entry, cell: td.dataset.cell!, baseForm, label, forms: text.split(', ') as unknown as Forms };
		if (gender === 'masculine' || gender === 'feminine') form.gender = gender;
		cells.push({ td, text, form });
	}
	return cells;
}

type IndexEntry = { f: string; p: string; u: string; k: string[] };

/** The website's root, from the address the page loaded this script from, whatever version its query names. */
function siteRoot(): string {
	const script = Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]')).filter((element) => new URL(element.src).pathname.endsWith('/decks.js'))[0];
	return new URL('.', script ? script.src : location.href).href;
}

async function fetchOk(url: string): Promise<Response> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response;
}

/** The cells of another entry's stressed tables, read from its page as this page's are. */
async function wordCells(url: string): Promise<WordCells> {
	const doc = new DOMParser().parseFromString(await (await fetchOk(url)).text(), 'text/html');
	const found = doc.querySelector<HTMLElement>('section[data-entry]');
	if (!found) throw new Error(`${url}: no stressed tables`);
	const cells: Record<string, string[]> = {};
	const tds = found.querySelectorAll<HTMLTableCellElement>('td[data-cell]');
	for (let i = 0; i < tds.length; i++) cells[tds[i].dataset.cell!] = (tds[i].textContent || '').trim().split(', ');
	return { entry: found.dataset.entry!, cells };
}

function start(mount: HTMLElement, section: HTMLElement, storage: Storage): void {
	const deckList = mount.dataset.decks!;
	const cells = cellsOf(section);
	if (!cells.length) return;

	const line = element('p', { class: 'deck-line' });
	const addAll = iconButton('add', L.add);
	const select = iconButton('select', L.select);
	const actions = element('p', { class: 'deck-actions' }, addAll, ' ', select);
	const addPicked = iconButton('addSelected', L.addSelected);
	const cancel = element('button', { type: 'button' }, L.cancel);
	const picking = element('p', { class: 'deck-actions', hidden: '' }, addPicked, ' ', cancel);
	const message = element('p', { class: 'deck-message', role: 'status', 'aria-live': 'polite' });
	const barText = element('p', { class: 'deck-bar-text', role: 'status', 'aria-live': 'polite' });
	const study = element('a', { class: 'deck-bar-study' }, L.study);
	const close = element('button', { type: 'button' }, L.close);
	const bar = element('div', { class: 'deck-bar', hidden: '' }, barText, element('p', { class: 'deck-bar-actions' }, study, ' ', close));
	let barDeck: string | null = null;
	const wayOption = () => element('input', { type: 'radio', name: 'deck-answer', autocomplete: 'off' });
	const [typing, inBoxes, choosing, markingStress] = [wayOption(), wayOption(), wayOption(), wayOption()];
	typing.checked = true;
	const way = element(
		'fieldset',
		{ class: 'deck-answer' },
		element('legend', {}, L.way),
		element('label', {}, typing, ' ', L.typing),
		' ',
		element('label', {}, inBoxes, ' ', L.inBoxes),
		' ',
		element('label', {}, choosing, ' ', L.choosing),
		' ',
		element('label', {}, markingStress, ' ', L.markingStress)
	);
	const boxes: { cell: Cell; box: HTMLInputElement }[] = [];
	rangeSelect(section, () => boxes.map(({ box }) => box));

	const read = (): Decks | 'newer' | 'unreadable' => {
		try {
			return parseDecks(storage.getItem(STORAGE_KEY));
		} catch {
			return 'unreadable';
		}
	};

	function showLine(): void {
		const state = read();
		line.textContent = '';
		actions.hidden = typeof state === 'string' || !picking.hidden || !phraseForm.hidden;
		way.hidden = typeof state === 'string' || !phraseForm.hidden;
		if (typeof state === 'string') {
			line.textContent = state === 'newer' ? L.newer : L.unreadable;
			return;
		}
		const deck = currentDeck(state);
		if (deck) line.appendChild(element('a', { href: deckList }, deckLine(deck.name, deck.cards.length)));
		else line.textContent = L.noDeck;
	}

	/** The bar's height, so that the page leaves room for it below its content and below a focused element. */
	function measureBar(): void {
		document.documentElement.style.setProperty('--deck-bar-height', `${bar.offsetHeight}px`);
	}

	function showBar(deckId: string, text: string): void {
		barDeck = deckId;
		study.setAttribute('href', `${deckList}/${deckId}`);
		message.textContent = '';
		bar.hidden = false;
		document.documentElement.classList.add('deck-bar-open');
		// A screen reader may miss text written into a live region in the same moment it is shown.
		barText.textContent = '';
		window.setTimeout(() => {
			barText.textContent = text;
			measureBar();
		}, 50);
		measureBar();
	}

	function hideBar(): void {
		if (bar.hidden) return;
		const hadFocus = bar.contains(document.activeElement);
		bar.hidden = true;
		barDeck = null;
		barText.textContent = '';
		document.documentElement.classList.remove('deck-bar-open');
		if (hadFocus) addAll.focus();
	}

	const keyOf = (form: WordFormParams) => (markingStress.checked ? stressKey(form) : choosing.checked ? choiceKey(form) : inBoxes.checked ? lettersKey(form) : formKey(form));

	/** The cards of these cells in the way of answering chosen, without those that have no wrong option to offer or no second syllable. */
	function cardsOf(picked: Cell[]): NewCard[] {
		if (markingStress.checked) return picked.map(({ form }) => form).filter(hasStressCard).map(stressCard);
		if (!choosing.checked) return picked.map(({ form }) => (inBoxes.checked ? lettersCard(form) : typedCard(form)));
		const forms = cells.map(({ form }) => form);
		const cards: NewCard[] = [];
		for (const { form } of picked) {
			const wrong = wrongForms(forms, form.cell, (below) => Math.floor(Math.random() * below));
			if (wrong.length) cards.push(choiceCard(form, wrong as unknown as Forms));
		}
		return cards;
	}

	const noCards = () => (markingStress.checked ? L.oneSyllable : L.noOptions);

	function add(cards: NewCard[]): void {
		const state = read();
		if (typeof state === 'string') return showLine();
		const result = addCards(state, cards, today(), randomId);
		if (result.full) showBar(result.deck.id, full(result.deck.name, CARD_LIMIT));
		else if (!result.added) showBar(result.deck.id, allHeld(result.deck.name));
		else {
			try {
				storage.setItem(STORAGE_KEY, JSON.stringify(result.state));
				showBar(result.deck.id, added(result.added, result.deck.name));
			} catch {
				hideBar();
				message.textContent = L.saveFailed;
			}
		}
		showLine();
	}

	function stopPicking(): void {
		for (const { cell } of boxes.splice(0)) cell.td.textContent = cell.text;
		picking.hidden = true;
		showLine();
	}

	/** Checks and disables the boxes of the forms the deck holds in the way of answering chosen, and frees those it holds only in another. */
	function markHeld(): void {
		const state = read();
		const deck = typeof state === 'string' ? undefined : currentDeck(state);
		const held = new Set(deck ? deck.cards.map((card) => card.key) : []);
		for (const { cell, box } of boxes) {
			const isHeld = held.has(keyOf(cell.form));
			if (isHeld || box.disabled) box.checked = isHeld;
			box.disabled = isHeld;
		}
	}

	function startPicking(): void {
		if (typeof read() === 'string') return showLine();
		for (const cell of cells) {
			const box = element('input', { type: 'checkbox', 'aria-label': `${cell.text}: ${cell.form.label}` });
			cell.td.textContent = '';
			cell.td.appendChild(element('label', { class: 'deck-pick' }, box, ' ', cell.text));
			boxes.push({ cell, box });
		}
		markHeld();
		message.textContent = '';
		picking.hidden = false;
		actions.hidden = true;
		const first = boxes.filter(({ box }) => !box.disabled)[0];
		(first ? first.box : cancel).focus();
	}

	const gender = section.dataset.gender;
	const phraseOpen = element('button', { type: 'button' }, L.phrase);
	const pronouns = [{ entry: '', text: L.noPronoun }, ...PHRASE_PRONOUNS].map((pronoun, i) => {
		const input = element('input', { type: 'radio', name: 'deck-phrase-pronoun', value: pronoun.entry });
		input.checked = i === 0;
		return input;
	});
	const pronounChoice = element('fieldset', { class: 'deck-phrase-pronoun' }, element('legend', {}, L.pronoun));
	pronouns.forEach((input, i) => pronounChoice.append(element('label', {}, input, ' ', i ? PHRASE_PRONOUNS[i - 1].text : L.noPronoun), ' '));
	const suggestions = element('datalist', { id: 'deck-phrase-words' });
	const phraseMessage = element('p', { id: 'deck-phrase-message', class: 'deck-phrase-message', role: 'status', 'aria-live': 'polite' });
	const addWord = iconButton('add', L.addWord);
	const addPhrases = element('button', { type: 'button' }, L.addPhrases);
	const cancelPhrase = element('button', { type: 'button' }, L.cancel);
	const wordList = element('div', { class: 'deck-phrase-words' }, suggestions);
	const addWordLine = element('p', { class: 'deck-actions' }, addWord);
	const phraseForm = element(
		'div',
		{ class: 'deck-phrase', role: 'group', 'aria-label': L.phrase, hidden: '' },
		pronounChoice,
		wordList,
		addWordLine,
		phraseMessage,
		element('p', { class: 'deck-actions' }, addPhrases, ' ', cancelPhrase)
	);
	type WordRow = { row: HTMLParagraphElement; label: HTMLLabelElement; input: HTMLInputElement; remove: HTMLButtonElement | null };
	const wordRows: WordRow[] = [];

	/** Names each field by its place, and shows `Pridėti žodį` while there is room for another. */
	function relabel(): void {
		wordRows.forEach((row, i) => {
			const name = i ? L.laterWords[i - 1] : L.word;
			const id = i ? `deck-phrase-word-${i + 1}` : 'deck-phrase-word';
			row.input.id = id;
			row.label.setAttribute('for', id);
			row.label.textContent = name;
			if (row.remove) row.remove.setAttribute('aria-label', `${L.removeWord}: ${name}`);
		});
		addWordLine.hidden = wordRows.length > L.laterWords.length;
	}

	function addWordRow(): WordRow {
		const input = element('input', { type: 'text', list: 'deck-phrase-words', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', 'aria-describedby': 'deck-phrase-message' });
		const label = element('label');
		const remove = wordRows.length ? iconButton('remove', L.removeWord) : null;
		const row = element('p', { class: 'deck-phrase-word' }, label, ' ', input);
		if (remove) row.append(' ', remove);
		const word: WordRow = { row, label, input, remove };
		input.addEventListener('keydown', (event) => {
			if (event.key === 'Enter') void addPhraseCards();
		});
		if (remove)
			remove.addEventListener('click', () => {
				const at = wordRows.indexOf(word);
				wordRows.splice(at, 1);
				row.remove();
				relabel();
				wordRows[at - 1].input.focus();
			});
		wordRows.push(word);
		wordList.insertBefore(row, suggestions);
		relabel();
		return word;
	}
	addWordRow();
	const root = siteRoot();
	let index: Promise<IndexEntry[]> | null = null;
	let adding = false;

	/** The search index, loaded once; a failed load is tried again the next time. */
	function loadIndex(): Promise<IndexEntry[]> {
		if (!index)
			index = fetchOk(`${root}paieska.json`)
				.then((response) => response.json())
				.then((data: { entries: IndexEntry[] }) => data.entries)
				.catch((error) => {
					index = null;
					throw error;
				});
		return index;
	}

	function openPhrase(): void {
		message.textContent = '';
		phraseMessage.textContent = '';
		phraseForm.hidden = false;
		actions.hidden = true;
		way.hidden = true;
		(pronouns.filter((input) => input.checked)[0] || pronouns[0]).focus();
		if (!suggestions.childNodes.length)
			loadIndex()
				.then((entries) => {
					for (const entry of entries) if (entry.p === 'adjective' || entry.p === 'participle') suggestions.appendChild(element('option', { value: entry.f }));
				})
				.catch(() => undefined);
	}

	function closePhrase(): void {
		phraseForm.hidden = true;
		showLine();
		phraseOpen.focus();
	}

	async function addPhraseCards(): Promise<void> {
		if (adding) return;
		message.textContent = '';
		phraseMessage.textContent = '';
		const checked = pronouns.filter((input) => input.checked)[0];
		const pronoun = PHRASE_PRONOUNS.filter((p) => checked && p.entry === checked.value)[0];
		const filled = wordRows.filter((row) => searchKey(row.input.value));
		const refuse = (text: string, row: WordRow) => {
			phraseMessage.textContent = text;
			row.input.focus();
		};
		if (!pronoun && !filled.length) {
			refuse(L.phraseNothing, wordRows[0]);
			return;
		}
		adding = true;
		try {
			const entries = filled.length ? await loadIndex() : [];
			const found: IndexEntry[] = [];
			for (const row of filled) {
				const word = findWord(entries, row.input.value);
				if (!word) {
					refuse(L.phraseUnknown, row);
					return;
				}
				found.push(word);
			}
			const repeated = repeatedAt(found.map((word) => word.u));
			if (repeated >= 0) {
				refuse(L.phraseRepeated, filled[repeated]);
				return;
			}
			const pages = [...(pronoun ? [pronoun.page] : []), ...found.map((word) => word.u)];
			const words = await Promise.all(pages.map((page) => wordCells(root + page)));
			const noun = { entry: section.dataset.entry!, baseForm: section.dataset.base!, gender: gender as 'masculine' | 'feminine', cells: cells.map(({ form }) => ({ cell: form.cell, label: form.label, forms: form.forms })) };
			const cards = phraseCards(noun, words);
			if (!cards.length) {
				refuse(L.phraseNoForms, filled[0] || wordRows[0]);
				return;
			}
			closePhrase();
			add(cards.map(typedCard));
		} catch {
			message.textContent = L.phraseLoadFailed;
		} finally {
			adding = false;
		}
	}

	if (section.dataset.entry!.indexOf('noun/') === 0 && (gender === 'masculine' || gender === 'feminine')) actions.append(' ', phraseOpen);
	phraseOpen.addEventListener('click', openPhrase);
	cancelPhrase.addEventListener('click', closePhrase);
	addPhrases.addEventListener('click', () => void addPhraseCards());
	addWord.addEventListener('click', () => addWordRow().input.focus());

	addAll.addEventListener('click', () => {
		const cards = cardsOf(cells);
		if (cards.length) return add(cards);
		hideBar();
		message.textContent = noCards();
	});
	way.addEventListener('change', () => {
		message.textContent = '';
		markHeld();
	});
	select.addEventListener('click', startPicking);
	cancel.addEventListener('click', () => {
		stopPicking();
		select.focus();
	});
	addPicked.addEventListener('click', () => {
		const picked = boxes.filter(({ box }) => box.checked && !box.disabled).map(({ cell }) => cell);
		const cards = cardsOf(picked);
		if (!cards.length) {
			hideBar();
			message.textContent = picked.length ? noCards() : L.noneSelected;
			return;
		}
		stopPicking();
		add(cards);
		select.focus();
	});
	close.addEventListener('click', hideBar);
	bar.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') hideBar();
	});
	window.addEventListener('resize', () => {
		if (!bar.hidden) measureBar();
	});
	window.addEventListener('storage', (event) => {
		if (event.key !== STORAGE_KEY && event.key !== null) return;
		const state = read();
		if (barDeck && (typeof state === 'string' || !state.decks.some((deck) => deck.id === barDeck))) hideBar();
		showLine();
	});
	window.addEventListener('pageshow', (event) => {
		if (event.persisted) {
			hideBar();
			typing.checked = true;
			markHeld();
		}
		showLine();
	});

	mount.appendChild(line);
	mount.appendChild(way);
	mount.appendChild(actions);
	mount.appendChild(picking);
	mount.appendChild(phraseForm);
	mount.appendChild(message);
	mount.appendChild(bar);
	showLine();
	mount.hidden = false;
}

const mount = document.getElementById('deck');
const section = document.querySelector<HTMLElement>('section[data-entry]');
if (mount && section) {
	const storage = workingStorage();
	if (storage) start(mount, section, storage);
}
