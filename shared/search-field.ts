import { FIELD, iconButton, iconImage } from './controls';
import { CLOSE, SEARCH } from './icons';
import { PARTS_OF_SPEECH } from './parts-of-speech';
import { countText, type SearchIndex, type SearchRecord, suggest } from './search/match';

type SearchFieldOptions = {
	id: string;
	/** What the field searches: its placeholder, and its name for screen readers. */
	label: string;
	crossLabel: string;
	messages: { none: string; unavailable: string };
	/** Called on every focus and every change of the text, so it has to keep the index it fetched. */
	load: () => Promise<SearchIndex>;
	/** The records the field may suggest; every one when absent. */
	accept?: (record: SearchRecord) => boolean;
	/** A suggestion is a link to an address, or calls back with its record. */
	choice: { href: (record: SearchRecord) => string } | { choose: (record: SearchRecord) => void };
	/** With it the cross, always shown, and Escape close the field; without it they clear the text. */
	onClose?: () => void;
};

export type SearchField = {
	element: HTMLElement;
	focus(): void;
	/** For a page that keeps the field after a choice: puts its text in the field and closes the list. */
	setChoice(text: string): void;
};

/**
 * A combobox: the input keeps the focus, and the arrow keys and the mouse move one highlight through
 * the suggestions. The frame is drawn by the element around the input, so that no browser's own look
 * of a field shows (styles/components/search-field.css).
 */
export function searchField({ id, label, crossLabel, messages, load, accept, choice, onClose }: SearchFieldOptions): SearchField {
	const input = document.createElement('input');
	const attributes: Record<string, string> = {
		id,
		// Not `search`, for which some browsers draw a cross and a shape of their own.
		type: 'text',
		enterkeyhint: 'search',
		role: 'combobox',
		placeholder: label,
		'aria-label': label,
		'aria-autocomplete': 'list',
		'aria-expanded': 'false',
		'aria-controls': `${id}-list`,
		autocomplete: 'off',
		autocapitalize: 'none',
		spellcheck: 'false'
	};
	for (const name of Object.keys(attributes)) input.setAttribute(name, attributes[name]);

	const cross = iconButton(CLOSE, crossLabel);
	cross.classList.add('search-cross');
	cross.hidden = !onClose;

	const frame = document.createElement('div');
	frame.className = `${FIELD} search-field`;
	frame.append(iconImage(SEARCH), input, cross);

	const list = document.createElement('div');
	list.id = `${id}-list`;
	list.className = 'suggestions';
	list.setAttribute('role', 'listbox');
	list.setAttribute('aria-label', label);
	list.hidden = true;

	const status = document.createElement('div');
	status.className = 'search-status visually-hidden';
	status.setAttribute('role', 'status');
	status.setAttribute('aria-live', 'polite');

	const element = document.createElement('div');
	element.className = 'search-box';
	element.append(frame, list, status);

	let options: HTMLElement[] = [];
	let active = -1;
	let request = 0;
	let pointer: { x: number; y: number } | null = null;

	const highlight = (index: number) => {
		if (options[active]) options[active].setAttribute('aria-selected', 'false');
		active = index;
		if (options[active]) {
			options[active].setAttribute('aria-selected', 'true');
			input.setAttribute('aria-activedescendant', options[active].id);
		} else input.removeAttribute('aria-activedescendant');
	};

	const show = (open: boolean) => {
		list.hidden = !open;
		input.setAttribute('aria-expanded', String(open));
		pointer = null;
		highlight(-1);
	};

	/** The number of suggestions is only announced; a message is shown too. */
	const say = (text: string, shown: boolean) => {
		status.classList.toggle('visually-hidden', !shown);
		if (status.textContent !== text) status.textContent = text;
	};

	const option = (record: SearchRecord, index: number): HTMLElement => {
		const node = document.createElement('href' in choice ? 'a' : 'div');
		if ('href' in choice) {
			(node as HTMLAnchorElement).href = choice.href(record);
			node.tabIndex = -1;
		} else node.addEventListener('click', () => choice.choose(record));
		node.id = `${id}-option-${index}`;
		node.setAttribute('role', 'option');
		node.setAttribute('aria-selected', 'false');
		const word = document.createElement('span');
		word.className = 'word';
		word.textContent = record.f;
		const pos = document.createElement('span');
		pos.className = 'pos';
		pos.textContent = PARTS_OF_SPEECH[record.p] || record.p;
		node.append(word, ' ', pos);
		return node;
	};

	const suggestAll = (records: SearchRecord[]) => {
		options = records.map(option);
		list.textContent = '';
		list.append(...options);
		show(options.length > 0);
	};

	const update = () => {
		const query = input.value;
		const current = ++request;
		cross.hidden = !onClose && !query;
		if (!query.trim()) {
			suggestAll([]);
			say('', false);
			return;
		}
		load().then(
			(index) => {
				if (current !== request) return;
				const found = suggest(index, query, accept);
				suggestAll(found);
				say(found.length ? countText(found.length) : messages.none, !found.length);
			},
			() => {
				if (current !== request) return;
				suggestAll([]);
				say(messages.unavailable, true);
			}
		);
	};

	const clear = () => {
		input.value = '';
		update();
		input.focus();
	};

	const setChoice = (text: string) => {
		// A search still under way must not open the list again.
		request++;
		input.value = text;
		cross.hidden = !onClose && !text;
		suggestAll([]);
		say('', false);
	};

	input.addEventListener('focus', () => {
		load().catch(() => say(messages.unavailable, true));
	});
	input.addEventListener('input', update);
	input.addEventListener('blur', () => {
		// Leaving for another window blurs the input too, but it stays the active element.
		if (document.activeElement !== input) show(false);
	});
	input.addEventListener('keydown', (event) => {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!options.length) return;
			event.preventDefault();
			if (list.hidden) show(true);
			// Past the last option, or above the first, the highlight returns to the field itself.
			const next = active + (event.key === 'ArrowDown' ? 1 : -1);
			highlight(next >= options.length ? -1 : next < -1 ? options.length - 1 : next);
			if (options[active]) options[active].scrollIntoView({ block: 'nearest' });
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (!list.hidden) (options[active] || options[0]).click();
		} else if (event.key === 'Escape') {
			event.preventDefault();
			if (onClose) onClose();
			else if (!list.hidden) show(false);
			else if (input.value) clear();
		}
	});
	cross.addEventListener('click', onClose || clear);

	frame.addEventListener('mousedown', (event) => {
		if (event.target === input) return;
		event.preventDefault();
		if (!cross.contains(event.target as Node)) input.focus();
	});
	// Keeps the focus in the input, whose loss would close the list before the click.
	list.addEventListener('mousedown', (event) => event.preventDefault());
	list.addEventListener('mousemove', ({ clientX: x, clientY: y, target }) => {
		// A browser may report a move when the list opens or scrolls under a mouse that lies still. It
		// must not highlight, or Enter would choose what the reader has not pointed at.
		const moved = pointer && (pointer.x !== x || pointer.y !== y);
		pointer = { x, y };
		if (!moved) return;
		const index = options.findIndex((node) => node.contains(target as Node));
		if (index >= 0 && index !== active) highlight(index);
	});

	return { element, focus: () => input.focus(), setChoice };
}
