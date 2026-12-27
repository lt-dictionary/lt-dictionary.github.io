import { describe, expect, test } from 'vitest';

import { HOME_ICON, trail } from '../../shared/trail';

describe('the breadcrumb trail', () => {
	test('links every step but the last, which is the current page', () => {
		expect(trail([{ text: 'Pradžia', href: '../../' }, { text: 'Sakinių konstruktorius', href: '../sakiniai/index.html' }, { text: 'važiúoti' }])).toBe(
			`<nav aria-label="Naršymo kelias"><ol class="crumbs"><li><a href="../../">${HOME_ICON}Pradžia</a></li><li><a href="../sakiniai/index.html">Sakinių konstruktorius</a></li><li><span aria-current="page">važiúoti</span></li></ol></nav>`
		);
	});

	test('escapes the text and the addresses, so a deck name cannot add markup', () => {
		const html = trail([{ text: 'Pradžia', href: '../' }, { text: 'Kaladės', href: '#/decks?a="b"&c' }, { text: '<b>A & "B"</b>' }]);
		expect(html).toContain('<a href="#/decks?a=&quot;b&quot;&amp;c">Kaladės</a>');
		expect(html).toContain('<span aria-current="page">&lt;b&gt;A &amp; &quot;B&quot;&lt;/b&gt;</span>');
	});

	test('marks a step with its language and the trail with an id when given', () => {
		const html = trail([{ text: 'Pradžia', href: '../' }, { text: 'gatvė', lang: 'lt' }], 'trail');
		expect(html).toMatch(/^<nav id="trail" aria-label="Naršymo kelias">/);
		expect(html).toContain('<span aria-current="page" lang="lt">gatvė</span>');
	});

	test('a single step is the current page alone', () => {
		expect(trail([{ text: 'Pratybos' }])).toBe('<nav aria-label="Naršymo kelias"><ol class="crumbs"><li><span aria-current="page">Pratybos</span></li></ol></nav>');
	});
});
