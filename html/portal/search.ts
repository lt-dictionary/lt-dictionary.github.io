/**
 * The search field of the home page. The page keeps its room from the first paint
 * (SEARCH_PLACE_SCRIPT), except in a browser without module scripts, which does not run this script.
 */
import { searchField } from '../../shared/search-field';
import { readIndex, type SearchIndex } from '../../shared/search/match';

const INDEX_URL = 'zodynas/paieska.json';
const DICTIONARY = 'zodynas/';

let index: Promise<SearchIndex> | undefined;

// Fetched on the first focus and kept, so later focuses and every keystroke reuse one request.
const load = () =>
	(index = index || fetch(INDEX_URL).then((response) => {
		if (!response.ok) throw new Error(`${INDEX_URL}: ${response.status}`);
		return response.json();
	}).then(readIndex));

const place = document.getElementById('search');
if (place) {
	const field = searchField({
		id: 'search-input',
		label: 'Ieškoti žodyne',
		crossLabel: 'Išvalyti paiešką',
		messages: { none: 'Nieko nerasta', unavailable: 'Paieška šiuo metu neveikia. Žodžius galite rasti pagal pirmąją raidę.' },
		load,
		choice: { href: (record) => DICTIONARY + record.u }
	});
	place.appendChild(field.element);
}
