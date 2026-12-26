// The rules the search index is written with and a query is matched by; tools/tests/search-keys.test.ts
// holds them equal to removeStress and foldToAscii of packages/lt-dictionary/src/orthography.ts.

/** Lower case, stress marks (grave, acute, tilde) removed, `ą č ę ė į š ų ū ž` kept. */
export function lithuanianKey(text: string): string {
	return text.normalize('NFD').replace(/[̀́̃]/g, '').normalize('NFC').toLowerCase();
}

/** Lower case with every combining mark removed, so `ž` becomes `z`. */
export function asciiKey(text: string): string {
	return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
