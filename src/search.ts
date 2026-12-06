/**
 * The search field of the home page. The page holds its markup hidden; this script shows it, so a
 * browser without module scripts keeps the plain page with its link to the dictionary.
 */
import { countText, readIndex, type SearchIndex, type SearchRecord, suggest } from './match';
import { PARTS_OF_SPEECH } from './parts-of-speech';

const INDEX_URL = 'zodynas/paieska.json';
const DICTIONARY = 'zodynas/';

export const MESSAGES = {
	none: 'Nieko nerasta',
	unavailable: 'Paieška šiuo metu neveikia. Žodžius galite rasti žodyno rodyklėje.'
};

function start(): void {
	const box = document.getElementById('search');
	const input = document.getElementById('search-input') as HTMLInputElement | null;
	const list = document.getElementById('search-list');
	const status = document.getElementById('search-status');
	if (!box || !input || !list || !status) return;
	box.hidden = false;

	let loading: Promise<SearchIndex> | undefined;
	let options: HTMLAnchorElement[] = [];
	let active = -1;
	let shown = 0;

	// Fetched on the first focus and kept, so later focuses and every keystroke reuse one request.
	const load = () =>
		(loading = loading || fetch(INDEX_URL).then((response) => {
			if (!response.ok) throw new Error(`${INDEX_URL}: ${response.status}`);
			return response.json();
		}).then(readIndex));

	const close = () => {
		list.hidden = true;
		input.setAttribute('aria-expanded', 'false');
		input.removeAttribute('aria-activedescendant');
		active = -1;
	};

	const highlight = (index: number) => {
		if (options[active]) options[active].setAttribute('aria-selected', 'false');
		active = index;
		if (options[active]) {
			options[active].setAttribute('aria-selected', 'true');
			input.setAttribute('aria-activedescendant', options[active].id);
			options[active].scrollIntoView({ block: 'nearest' });
		} else input.removeAttribute('aria-activedescendant');
	};

	const option = (record: SearchRecord, index: number): HTMLAnchorElement => {
		const link = document.createElement('a');
		link.id = `search-option-${index}`;
		link.href = DICTIONARY + record.u;
		link.setAttribute('role', 'option');
		link.setAttribute('aria-selected', 'false');
		link.tabIndex = -1;
		const word = document.createElement('span');
		word.className = 'word';
		word.textContent = record.f;
		const pos = document.createElement('span');
		pos.className = 'pos';
		pos.textContent = PARTS_OF_SPEECH[record.p] || record.p;
		link.appendChild(word);
		link.appendChild(document.createTextNode(' '));
		link.appendChild(pos);
		return link;
	};

	const say = (text: string) => {
		if (status.textContent !== text) status.textContent = text;
	};

	const update = () => {
		const query = input.value;
		const request = ++shown;
		if (!query.trim()) {
			list.textContent = '';
			options = [];
			close();
			say('');
			return;
		}
		load().then(
			(index) => {
				if (request !== shown) return;
				const found = suggest(index, query);
				list.textContent = '';
				options = found.map(option);
				for (const link of options) list.appendChild(link);
				active = -1;
				input.removeAttribute('aria-activedescendant');
				if (options.length) {
					list.hidden = false;
					input.setAttribute('aria-expanded', 'true');
					say(countText(options.length));
				} else {
					close();
					say(MESSAGES.none);
				}
			},
			() => {
				if (request !== shown) return;
				close();
				say(MESSAGES.unavailable);
			}
		);
	};

	input.addEventListener('focus', () => {
		load().catch(() => say(MESSAGES.unavailable));
	});
	input.addEventListener('input', update);
	input.addEventListener('keydown', (event) => {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!options.length) return;
			event.preventDefault();
			if (list.hidden) {
				list.hidden = false;
				input.setAttribute('aria-expanded', 'true');
			}
			// Past the last option, or above the first, the highlight returns to the field itself.
			const next = active + (event.key === 'ArrowDown' ? 1 : -1);
			highlight(next >= options.length ? -1 : next < -1 ? options.length - 1 : next);
		} else if (event.key === 'Enter') {
			const chosen = options[active] || (options.length && !list.hidden ? options[0] : undefined);
			if (chosen) {
				event.preventDefault();
				window.location.href = chosen.href;
			}
		} else if (event.key === 'Escape') {
			if (!list.hidden) {
				event.preventDefault();
				close();
			} else if (input.value) {
				input.value = '';
				update();
			}
		}
	});
	input.addEventListener('blur', () => {
		// A click on an option lands after the blur; closing later lets it follow the link.
		setTimeout(() => {
			if (document.activeElement !== input) close();
		}, 200);
	});
}

start();
