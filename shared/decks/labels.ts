/** The texts of adding cards, which the entry pages and the page of a deck both show. */
import type { Way } from './ways';

export const WAY_NAMES: Record<Way, string> = {
	typing: 'Įrašyti',
	inBoxes: 'Įrašyti į langelius',
	choosing: 'Pasirinkti iš variantų',
	markingStress: 'Pažymėti kirtį'
};

export const ADDING_LABELS = {
	way: 'Kaip atsakyti',
	addSelected: 'Pridėti pasirinktas',
	noneSelected: 'Pasirinkite bent vieną formą.',
	noOptions: 'Šių formų variantų sudaryti negalima.',
	oneSyllable: 'Šios formos turi tik vieną skiemenį.',
	close: 'Uždaryti'
};

/** `kortelė`, `kortelės` or `kortelių`, as Lithuanian counts them: 1 kortelė, 2 kortelės, 10 kortelių, 21 kortelė. */
export function cardCount(count: number): string {
	const tens = count % 100;
	const ones = count % 10;
	if (ones === 1 && tens !== 11) return `${count} kortelė`;
	if (ones >= 2 && (tens < 11 || tens > 19)) return `${count} kortelės`;
	return `${count} kortelių`;
}

export const quoted = (name: string) => `„${name}“`;
export const added = (count: number, name: string) => `Pridėta ${cardCount(count)} į kaladę ${quoted(name)}`;
export const allHeld = (name: string) => `Visos šios formos jau yra kaladėje ${quoted(name)}`;
export const full = (name: string, limit: number) => `Kaladė ${quoted(name)} pilna: joje gali būti ne daugiau kaip ${cardCount(limit)}. Nieko nepridėta.`;
/** Why none of the chosen forms can have a card, for the two ways of answering that not every form allows. */
export const noCards = (way: Way) => (way === 'markingStress' ? ADDING_LABELS.oneSyllable : ADDING_LABELS.noOptions);
