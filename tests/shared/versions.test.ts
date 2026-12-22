import { describe, expect, test } from 'vitest';

import { assetReferences, assetVersion, resolveReference, versionAssets } from '../../shared/versions';

describe('the version of a file', () => {
	test('is the first 8 hexadecimal characters of the SHA-256 of its content', () => {
		// SHA-256 of "abc" is ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad.
		expect(assetVersion('abc')).toBe('ba7816bf');
	});

	test('is the same for the same content and differs when one byte changes', () => {
		expect(assetVersion('body{color:red}')).toBe(assetVersion('body{color:red}'));
		expect(assetVersion('body{color:red}')).not.toBe(assetVersion('body{color:rgd}'));
	});
});

describe('resolving a reference', () => {
	test.each([
		['zodynas/noun/gatve.html', '../site.css', 'zodynas/site.css'],
		['zodynas/noun/gatve.html', '../../menu.js', 'menu.js'],
		['practice/index.html', 'start.js', 'practice/start.js'],
		['404.html', '/menu.js', 'menu.js'],
		['index.html', 'search.js', 'search.js']
	])('from %s, %s names %s', (page, value, path) => {
		expect(resolveReference(page, value)).toBe(path);
	});

	test.each([
		['an address of another origin', 'https://github.com/lt-dictionary/lt-dictionary'],
		['an address without a scheme', '//example.org/a.js'],
		['a value with a query', '../site.css?v=1'],
		['a fragment', '#content'],
		['a path out of the site', '../../../x.js'],
		['an empty value', '']
	])('names nothing for %s', (_, value) => {
		expect(resolveReference('zodynas/noun/gatve.html', value)).toBeUndefined();
	});
});

test('the references of a page are its href, src and data-view-* values', () => {
	const page = '<link rel="stylesheet" href="site.css"><a href="#content">x</a><script type="module" src="start.js" data-view-sentences="sentences.js" data-view-decks="decks.js"></script>';
	expect(assetReferences(page)).toEqual(['site.css', '#content', 'start.js', 'sentences.js', 'decks.js']);
});

describe('versioning the site', () => {
	const css = 'body{}';
	const menu = 'export{}';
	const v = assetVersion;
	const site = () =>
		new Map([
			['menu.js', menu],
			['logo.svg', '<svg/>'],
			['404.html', '<script type="module" src="/menu.js"></script>'],
			['zodynas/site.css', css],
			['zodynas/decks.js', 'export{decks}'],
			['zodynas/paieska.json', '{}'],
			[
				'zodynas/noun/gatve.html',
				'<link rel="stylesheet" href="../site.css"><script type="module" src="../../menu.js"></script><script type="module" src="../decks.js"></script><img src="../../logo.svg"><a href="https://lt-dictionary.github.io/">x</a><a href="../paieska.json">y</a><link href="../site.css?v=keep">'
			],
			['practice/site.css', 'main{}'],
			['practice/start.js', 'export{start}'],
			['practice/sentences.js', 'export{sentences}'],
			['practice/decks.js', 'export{decks2}'],
			['practice/index.html', '<link rel="stylesheet" href="site.css"><script type="module" src="start.js" data-view-sentences="sentences.js" data-view-decks="decks.js"></script>']
		]);

	test('adds the version of each stylesheet and script a page names, relative or root-absolute', () => {
		const files = versionAssets(site());
		expect(files.get('zodynas/noun/gatve.html')).toContain(`href="../site.css?v=${v(css)}"`);
		expect(files.get('zodynas/noun/gatve.html')).toContain(`src="../../menu.js?v=${v(menu)}"`);
		expect(files.get('zodynas/noun/gatve.html')).toContain(`src="../decks.js?v=${v('export{decks}')}"`);
		expect(files.get('404.html')).toBe(`<script type="module" src="/menu.js?v=${v(menu)}"></script>`);
	});

	test('versions the practice page’s view scripts in its data-view-* attributes', () => {
		expect(versionAssets(site()).get('practice/index.html')).toBe(
			`<link rel="stylesheet" href="site.css?v=${v('main{}')}"><script type="module" src="start.js?v=${v('export{start}')}" data-view-sentences="sentences.js?v=${v('export{sentences}')}" data-view-decks="decks.js?v=${v('export{decks2}')}"></script>`
		);
	});

	test('leaves other origins, other files and values with a query alone', () => {
		const page = versionAssets(site()).get('zodynas/noun/gatve.html')!;
		for (const kept of ['src="../../logo.svg"', 'href="https://lt-dictionary.github.io/"', 'href="../paieska.json"', 'href="../site.css?v=keep"']) expect(page).toContain(kept);
	});

	test('leaves every file but the pages unchanged', () => {
		const before = site();
		const after = versionAssets(before);
		expect([...after.keys()]).toEqual([...before.keys()]);
		for (const [path, content] of before) if (!path.endsWith('.html')) expect(after.get(path), path).toBe(content);
	});
});
