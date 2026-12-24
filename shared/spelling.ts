/** Lower case without stress marks (grave, acute, tilde); `ą č ę ė į š ų ū ž` are letters of their own and stay. */
export const plainSpelling = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[\u0300\u0301\u0303]/g, '')
		.normalize('NFC')
		.toLowerCase();
