/**
 * The Lithuanian alphabet: `ą č ę ė į š ų ū ž` are letters of their own, and `y` comes right
 * after `į` rather than near the end. `q w x` are not Lithuanian letters but turn up in
 * loanwords; they sit where the Latin alphabet puts them.
 */
export const ALPHABET = [...'aąbcčdeęėfghiįyjklmnopqrsštuųūvwxzž'];

const RANK = new Map(ALPHABET.map((letter, index) => [letter, index]));

/**
 * Every function here takes an entry's plain text, the base form without stress marks that the
 * dictionary release gives, and ignores letter case.
 */
export function firstLetter(plain: string): string {
	return [...plain.toLowerCase()][0] ?? '';
}

/** The first two letters, or the only one of a one-letter word. */
export function beginning(plain: string): string {
	return [...plain.toLowerCase()].slice(0, 2).join('');
}

// Characters outside the alphabet (digits, hyphens) sort after every letter, by code point,
// so the order never depends on the locale of the machine that builds the site.
function rank(char: string): number {
	return RANK.get(char) ?? ALPHABET.length + char.codePointAt(0)!;
}

export function compareText(a: string, b: string): number {
	const left = [...a];
	const right = [...b];
	for (let i = 0; i < Math.min(left.length, right.length); i++) {
		const difference = rank(left[i]) - rank(right[i]);
		if (difference) return difference;
	}
	return left.length - right.length;
}

const byCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Alphabetical by plain text, then by part of speech, then by the stressed spelling. */
export function compareEntries(a: { key: string; plain: string; baseForm: string }, b: { key: string; plain: string; baseForm: string }): number {
	return compareText(a.plain.toLowerCase(), b.plain.toLowerCase()) || byCodePoint(a.key, b.key) || byCodePoint(a.baseForm, b.baseForm);
}
