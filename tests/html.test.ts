import { describe, expect, test } from 'vitest';

import { href, html, page } from '../src/html';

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
		['index.html', ''],
		['adjective/aiskus.html', '../'],
		['letters/p/pa.html', '../../']
	])('from %s the stylesheet is %ssite.css', (path, prefix) => {
		expect(page({ path, title: 't', description: 'd', main: html`` })).toContain(`<link rel="stylesheet" href="${prefix}site.css">`);
	});

	test('percent-encodes Lithuanian letters in each segment', () => {
		expect(href('index.html', 'letters/š.html')).toBe('letters/%C5%A1.html');
	});
});

describe('page shell', () => {
	const shell = page({ path: 'adjective/aiskus.html', title: 'áiškus', description: 'd', crumbs: [], main: html`<h1>x</h1>` });

	test('declares English, the viewport and the title', () => {
		expect(shell).toContain('<html lang="en">');
		expect(shell).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
		expect(shell).toContain('<title>áiškus</title>');
	});

	test('starts the body with a skip link and links back to the index', () => {
		expect(shell).toMatch(/<body>\n<a class="skip" href="#content">Skip to content<\/a>/);
		expect(shell).toContain('<a href="../index.html">Index</a>');
	});

	test('has no canonical link unless the site address is known', () => {
		expect(shell).not.toContain('rel="canonical"');
		const known = page({ path: 'adjective/aiskus.html', title: 't', description: 'd', main: html``, baseUrl: 'https://example.org/repo/' });
		expect(known).toContain('<link rel="canonical" href="https://example.org/repo/adjective/aiskus.html">');
	});
});
