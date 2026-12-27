import { describe, expect, test } from 'vitest';

import { href, html, page } from '../../html/dictionary/html';
import { menuHead } from '../../shared/menu';
import { HOME_ICON } from '../../shared/trail';

describe('escaping', () => {
	test('escapes interpolated text', () => {
		expect(html`<p title="${'"a"'}">${'<b> & </b>'}</p>`.value).toBe('<p title="&quot;a&quot;">&lt;b&gt; &amp; &lt;/b&gt;</p>');
	});

	test('keeps already-built markup as it is', () => {
		expect(html`<p>${html`<b>${'x & y'}</b>`}</p>`.value).toBe('<p><b>x &amp; y</b></p>');
	});

	test('renders lists, and nothing for null, undefined and false', () => {
		expect(html`${['a', html`<i>b</i>`, null, undefined, false]}`.value).toBe('a<i>b</i>');
	});
});

describe('relative links', () => {
	test.each([
		['cases.html', ''],
		['adjective/aiskus.html', '../'],
		['letters/p/pa.html', '../../']
	])('from %s the stylesheet is %ssite.css', (path, prefix) => {
		expect(page({ path, title: 't', description: 'd', here: 'x', main: html`` })).toContain(`<link rel="stylesheet" href="${prefix}site.css">`);
	});

	test('percent-encodes Lithuanian letters in each segment', () => {
		expect(href('cases.html', 'letters/š.html')).toBe('letters/%C5%A1.html');
	});
});

describe('page shell', () => {
	const shell = page({ path: 'adjective/aiskus.html', title: 'áiškus', description: 'd', crumbs: [{ text: 'A', path: 'letters/a.html' }], here: 'aiškus', main: html`<h1>x</h1>` });

	test('declares Lithuanian, the viewport and the title', () => {
		expect(shell).toContain('<html lang="lt">');
		expect(shell).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
		expect(shell).toContain('<title>áiškus</title>');
	});

	test('applies the saved colour scheme first in the head and loads the menu module from the site root', () => {
		expect(shell).toContain(`<meta charset="utf-8">\n${menuHead('../../')}\n<meta name="viewport"`);
	});

	test('starts the body with a skip link, then the slot planSite fills with the menu, then the trail from the home page to the page itself', () => {
		expect(shell).toMatch(/<body>\n<a class="skip" href="#content">Pereiti prie turinio<\/a>\n<!--menu-->\n<nav aria-label="Naršymo kelias">/);
		expect(shell).toContain(
			`<ol class="crumbs"><li><a href="../../">${HOME_ICON}Pradžia</a></li><li><a href="../letters/a.html">A</a></li><li><span aria-current="page">aiškus</span></li></ol>`
		);
		expect(shell).not.toContain('Rodyklė');
	});

	test('on a page at the top of the dictionary, Pradžia leads one folder up', () => {
		const cases = page({ path: 'cases.html', title: 't', description: 'd', here: 'Linksniai', main: html`` });
		expect(cases).toContain(`<ol class="crumbs"><li><a href="../">${HOME_ICON}Pradžia</a></li><li><span aria-current="page">Linksniai</span></li></ol>`);
	});

	test('ends with a Lithuanian footer that credits the data and tells of the visit count, and links nowhere else', () => {
		const footer = shell.slice(shell.indexOf('<footer'));
		expect(footer).toContain('Duomenys: <a href="https://github.com/lt-dictionary/lt-dictionary">lt-dictionary</a>, licencija MIT.');
		expect(footer).toContain('pagal paties projekto taisykles');
		expect([...footer.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['https://github.com/lt-dictionary/lt-dictionary', 'https://www.goatcounter.com/help/privacy']);
	});

	test('has no canonical link unless the site address is known', () => {
		expect(shell).not.toContain('rel="canonical"');
		const known = page({ path: 'adjective/aiskus.html', title: 't', description: 'd', here: 'x', main: html``, baseUrl: 'https://example.org/repo/' });
		expect(known).toContain('<link rel="canonical" href="https://example.org/repo/adjective/aiskus.html">');
	});
});
