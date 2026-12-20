// The same two rules the dictionary website writes its index with, copied because this repository is
// built alone; a test where both are developed holds them equal to the dictionary's own rules.

/** Lower case, stress marks (grave, acute, tilde) removed, `ą č ę ė į š ų ū ž` kept. */
export function lithuanianKey(text: string): string {
	return text.normalize('NFD').replace(/[̀́̃]/g, '').normalize('NFC').toLowerCase();
}

/** Lower case with every combining mark removed, so `ž` becomes `z`. */
export function asciiKey(text: string): string {
	return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
