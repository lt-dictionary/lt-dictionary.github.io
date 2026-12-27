import { describe, expect, test } from 'vitest';

import { visitAddress } from '../../shared/visit-count';

const SITE = 'https://lt-dictionary.github.io';

/** The parameters of the counting request, or null when nothing is sent. */
function sent(url: string, { referrer = '', notFound = false } = {}): Record<string, string> | null {
	const address = visitAddress({ url, referrer, notFound });
	if (address === null) return null;
	const { origin, pathname, searchParams } = new URL(address);
	expect(origin + pathname).toBe('https://ilya-s.goatcounter.com/count');
	return Object.fromEntries(searchParams);
}

describe('the visit count', () => {
	test.each([
		['an entry page', '/zodynas/noun/gatve.html', '/zodynas/noun/gatve.html'],
		['a letter page with a Lithuanian letter', '/zodynas/letters/%C5%A1.html', '/zodynas/letters/š.html'],
		['the home page', '/', '/'],
		['the home page by its file name', '/index.html', '/'],
		['the index of a folder', '/zodynas/sakiniai/index.html', '/zodynas/sakiniai/'],
		['a deck page, without the id of the deck', '/practice/#/decks/k3x9q2', '/practice/'],
		['an address with a query', '/zodynas/noun/gatve.html?q=labas', '/zodynas/noun/gatve.html']
	])('sends only the path of %s', (_, address, path) => {
		expect(sent(SITE + address)).toEqual({ p: path });
	});

	test('sends the address of another site the reader came from', () => {
		expect(sent(`${SITE}/zodynas/noun/gatve.html`, { referrer: 'https://www.google.com/' })).toEqual({ p: '/zodynas/noun/gatve.html', r: 'https://www.google.com/' });
	});

	test('sends no address of the site itself as the one the reader came from', () => {
		expect(sent(`${SITE}/zodynas/noun/gatve.html`, { referrer: `${SITE}/` })).toEqual({ p: '/zodynas/noun/gatve.html' });
	});

	test.each(['http://localhost:4180/zodynas/noun/gatve.html', 'https://example.org/', 'https://lt-dictionary.github.io.example.org/'])('sends nothing from %s', (url) => {
		expect(sent(url)).toBeNull();
	});

	test('sends nothing from the not-found page', () => {
		expect(sent(`${SITE}/nera.html`, { notFound: true })).toBeNull();
	});
});
