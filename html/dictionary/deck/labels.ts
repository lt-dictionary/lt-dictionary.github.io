/** Every text the deck controls of an entry page show. */
export const DECK_LABELS = {
	add: 'Pridėti į pratybas',
	select: 'Pasirinkti formas',
	addSelected: 'Pridėti pasirinktas',
	cancel: 'Atšaukti',
	way: 'Kaip atsakyti',
	typing: 'Įrašyti',
	inBoxes: 'Įrašyti į langelius',
	choosing: 'Pasirinkti iš variantų',
	markingStress: 'Pažymėti kirtį',
	noOptions: 'Šių formų variantų sudaryti negalima.',
	oneSyllable: 'Šios formos turi tik vieną skiemenį.',
	noDeck: 'Kaladžių dar nėra: pirmas pridėjimas sukurs kaladę.',
	newer: 'Kaladės išsaugotos naujesne pratybų versija. Atnaujinkite puslapį.',
	unreadable: 'Kaladžių šioje naršyklėje perskaityti nepavyko.',
	saveFailed: 'Kaladės išsaugoti nepavyko.',
	noneSelected: 'Pasirinkite bent vieną formą.',
	study: 'Mokytis',
	close: 'Uždaryti',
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

/** `kortelė`, `kortelės` or `kortelių`, as Lithuanian counts them: 1 kortelė, 2 kortelės, 10 kortelių, 21 kortelė. */
export function cards(count: number): string {
	const tens = count % 100;
	const ones = count % 10;
	if (ones === 1 && tens !== 11) return `${count} kortelė`;
	if (ones >= 2 && (tens < 11 || tens > 19)) return `${count} kortelės`;
	return `${count} kortelių`;
}

export const quoted = (name: string) => `„${name}“`;
export const deckLine = (name: string, count: number) => `Kaladė ${quoted(name)}: ${cards(count)}`;
export const added = (count: number, name: string) => `Pridėta ${cards(count)} į kaladę ${quoted(name)}`;
export const allHeld = (name: string) => `Visos šios formos jau yra kaladėje ${quoted(name)}`;
export const full = (name: string, limit: number) => `Kaladė ${quoted(name)} pilna: joje gali būti ne daugiau kaip ${cards(limit)}. Nieko nepridėta.`;
