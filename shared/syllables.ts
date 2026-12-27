/**
 * The syllables of a stressed form. Which letters carry a syllable repeats the rule the released
 * forms are stressed by, which the site may not import; a test holds the two equal over every
 * released form.
 */
const VOWELS = 'aąeęėiįyouųū';
const DIPHTHONGS = ['ai', 'au', 'ei', 'eu', 'ui', 'ie', 'uo'];
const BACK_VOWELS = 'aąouųū';
const DOUBLE_CONSONANTS = ['ch', 'dz', 'dž'];
const STRESS_MARK = /[\u0300\u0301\u0303]/;
const GRAVE = '\u0300';

/** `plain` and `marked`: the same syllables without and with the stress mark. `stressed`: the place of the stressed one. */
export type Syllables = { plain: string[]; marked: string[]; stressed: number };

type Letter = { text: string; base: string; mark: string };
/** The first and the last letter of a syllable's vowel or diphthong. */
type Nucleus = [number, number];

function lettersOf(form: string): Letter[] {
	const clusters = form.normalize('NFD').match(/[^\u0300-\u036f][\u0300-\u036f]*/g) ?? [];
	return clusters.map((cluster) => {
		const text = cluster.replace(STRESS_MARK, '').normalize('NFC');
		return { text, base: text.toLowerCase(), mark: STRESS_MARK.exec(cluster)?.[0] ?? '' };
	});
}

function nucleiOf(letters: Letter[]): Nucleus[] {
	const isVowel = (i: number) => i < letters.length && VOWELS.includes(letters[i].base);
	const nuclei: Nucleus[] = [];
	for (let i = 0; i < letters.length; i++) {
		if (!isVowel(i)) continue;
		const pair = letters[i].base + (letters[i + 1]?.base ?? '');
		// Before a back vowel an i only softens the consonant: kiaušìnis, važiúoti.
		if (letters[i].base === 'i' && isVowel(i + 1) && BACK_VOWELS.includes(letters[i + 1].base)) continue;
		// After a prefix, e and u are two syllables: te-uždaro, ne-užimtas, te-uostė.
		const apart = pair === 'eu' && ((i === 1 && letters[0].base === 't') || ['ž', 'o'].includes(letters[i + 2]?.base));
		// A grave never stands on the second letter of a diphthong, so there it marks two syllables: paìmti.
		if (DIPHTHONGS.includes(pair) && !apart && letters[i + 1].mark !== GRAVE) nuclei.push([i, ++i]);
		else nuclei.push([i, i]);
	}
	return nuclei;
}

/** `s š z ž` rise to the other consonants, and those to `l m n r v j`. */
const rank = (consonant: string) => ('sšzž'.includes(consonant) ? 0 : 'lmnrvj'.includes(consonant) ? 2 : 1);

/** Where the next syllable begins between two vowels: at the longest ending of the consonants that rises. */
function boundary(letters: Letter[], [, before]: Nucleus, [after]: Nucleus): number {
	const consonants: { index: number; rank: number }[] = [];
	for (let i = before + 1; i < after; i++) {
		if (letters[i].base === 'i') continue;
		const double = i + 1 < after && DOUBLE_CONSONANTS.includes(letters[i].base + letters[i + 1].base);
		consonants.push({ index: i, rank: double ? 1 : rank(letters[i].base) });
		if (double) i++;
	}
	if (!consonants.length) return before + 1;
	let first = consonants.length - 1;
	while (first > 0 && consonants[first - 1].rank < consonants[first].rank) first--;
	return consonants[first].index;
}

/** Null for a phrase and for a form without exactly one stress mark on a syllable. */
export function syllablesOf(form: string): Syllables | null {
	if (/\s/.test(form)) return null;
	const letters = lettersOf(form);
	const nuclei = nucleiOf(letters);
	const marks = letters.map((_, i) => i).filter((i) => letters[i].mark);
	if (marks.length !== 1) return null;
	const starts = nuclei.map((nucleus, n) => (n ? boundary(letters, nuclei[n - 1], nucleus) : 0));
	const cut = (textOf: (letter: Letter) => string) => starts.map((start, n) => letters.slice(start, starts[n + 1]).map(textOf).join('').normalize('NFC'));
	const stressed = starts.filter((start) => start <= marks[0]).length - 1;
	// The mark of a syllable such as er̃ stands on its sonorant, never on a consonant before its vowel.
	if (stressed < 0 || marks[0] < nuclei[stressed][0]) return null;
	return { plain: cut(({ text }) => text), marked: cut(({ text, mark }) => text.normalize('NFD') + mark), stressed };
}
