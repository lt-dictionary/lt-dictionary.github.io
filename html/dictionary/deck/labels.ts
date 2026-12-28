import { ADDING_LABELS } from '../../../shared/decks/labels';

/** Every text the menu of an entry page and its deck controls show. */
export const DECK_LABELS = {
	...ADDING_LABELS,
	menu: 'Kirčiai ir pratybos',
	stress: 'Rodyti kirčius',
	add: 'Pridėti į pratybas',
	select: 'Pasirinkti formas',
	cancel: 'Atšaukti',
	newer: 'Kaladės išsaugotos naujesne pratybų versija. Atnaujinkite puslapį.',
	unreadable: 'Kaladžių šioje naršyklėje perskaityti nepavyko.',
	saveFailed: 'Kaladės išsaugoti nepavyko.',
	study: 'Mokytis',
	phrase: 'Pridėti junginį',
	pronoun: 'Įvardis',
	noPronoun: 'Be įvardžio',
	word: 'Būdvardis arba dalyvis',
	/** The names of the second and third word fields. */
	laterWords: ['Antras būdvardis arba dalyvis', 'Trečias būdvardis arba dalyvis'],
	addWord: 'Pridėti žodį',
	removeWord: 'Pašalinti',
	addPhrases: 'Pridėti junginius',
	phraseNothing: 'Pasirinkite įvardį arba įrašykite būdvardį ar dalyvį.',
	phraseUnknown: 'Tokio būdvardžio ar dalyvio žodyne nėra.',
	phraseRepeated: 'Šis žodis jau įrašytas.',
	phraseNoForms: 'Šiems žodžiams tinkamų formų nėra.',
	phraseLoadFailed: 'Žodžių įkelti nepavyko.'
};
