import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

import { LOADING_SCRIPT } from '../../app/loading';
import { linksOf, readReleases } from '../../app/releases';
import { planPractice } from '../../app/site';
import { ICON_PATHS } from '../../shared/favicon';
import { menu, menuHead } from '../../shared/menu';
import { HOME_ICON } from '../../shared/trail';
import { realDictionary, tempDir } from './helpers';

/** Release 1 as the real dictionary release has it; release 2 with the infinitive of važiuoti changed. */
function releaseFolder(withSecond: boolean): string {
	const dir = tempDir();
	cpSync(join(realDictionary(), 'sentences/verb'), join(dir, '1/verb'), { recursive: true });
	if (withSecond) {
		cpSync(join(dir, '1/verb'), join(dir, '2/verb'), { recursive: true });
		const path = join(dir, '2/verb/vaziuoti.json');
		writeFileSync(path, readFileSync(path, 'utf8').replace(/"važiúoti"/g, '"važiuõti"'));
	}
	return dir;
}

const plan = (releasesDir: string, baseUrl?: string) => {
	const releases = readReleases(releasesDir);
	return planPractice({ css: 'body{}', startScript: 'export{start}', script: 'export{sentences}', deckScript: 'export{decks}', releases, links: linksOf(releases, realDictionary()), baseUrl });
};

describe('every listed release is published unchanged', () => {
	test('a second release adds data/2/ and leaves data/1/ as it was', () => {
		const one = plan(releaseFolder(false));
		const two = plan(releaseFolder(true));
		const dataOf = (files: Map<string, string>, release: string) => [...files].filter(([path]) => path.startsWith(`data/${release}/`));
		expect(dataOf(two, '1')).toEqual(dataOf(one, '1'));
		expect(dataOf(two, '2').map(([path]) => path)).toEqual(['data/2/index.json', 'data/2/verb/eiti.json', 'data/2/verb/gyventi.json', 'data/2/verb/pereiti.json', 'data/2/verb/sedeti.json', 'data/2/verb/vaziuoti.json']);
		expect(two.get('data/2/verb/vaziuoti.json')).toContain('važiuõti');
	});

	test('the index lists the verbs by slug with their stressed infinitives', () => {
		expect(JSON.parse(plan(releaseFolder(false)).get('data/1/index.json')!)).toEqual({
			release: '1',
			verbs: [
				{ slug: 'eiti', baseForm: 'eĩti' },
				{ slug: 'gyventi', baseForm: 'gyvénti' },
				{ slug: 'pereiti', baseForm: 'pereĩti' },
				{ slug: 'sedeti', baseForm: 'sėdė́ti' },
				{ slug: 'vaziuoti', baseForm: 'važiúoti' }
			]
		});
	});

	test('sentence files are published byte for byte', () => {
		const dir = releaseFolder(false);
		expect(plan(dir).get('data/1/verb/eiti.json')).toBe(readFileSync(join(dir, '1/verb/eiti.json'), 'utf8'));
	});

	test('a release folder without a sentence file fails with its name', () => {
		const dir = releaseFolder(false);
		mkdirSync(join(dir, '2/verb'), { recursive: true });
		expect(() => readReleases(dir)).toThrow('Release 2 holds no sentence file');
	});
});

describe('the page', () => {
	const files = plan(releaseFolder(true));
	const html = files.get('index.html')!;

	test('is the only page: no other HTML file, and none of the former deck pages', () => {
		expect([...files.keys()].filter((path) => path.endsWith('.html'))).toEqual(['index.html']);
		for (const path of ['decks.html', 'deck.html', 'deck.js', 'pratybos.js']) expect(files.has(path), path).toBe(false);
	});

	test('without scripts it says once that the exercises and the decks need JavaScript, and links to the builder pages', () => {
		expect(html.match(/reikia JavaScript/g)).toEqual(['reikia JavaScript']);
		expect(html).toContain('<div id="no-script">\n<p>Pratyboms ir kaladėms reikia JavaScript.</p>');
		expect(html).toContain('<a href="../zodynas/sakiniai/">Sakinių konstruktorius</a>');
		expect(html).toMatch(/<form id="nustatymai"[^>]* hidden/);
	});

	test('holds both views hidden until the script of one shows it', () => {
		expect(html).toContain('<div id="sentences" hidden>');
		expect(html).toContain('<div id="deck-view" hidden>');
		expect(html).toContain('<div id="deck-page"></div>');
		expect(html).toContain('<p id="intro">Kaladės laikomos tik šioje naršyklėje.');
	});

	test('the form names the newest release and lists its verbs, all checked, with 10 exercises chosen', () => {
		expect(html).toContain('data-release="2"');
		expect(html).toContain('value="4" checked> <span lang="lt">važiuõti</span>');
		expect(html).toContain('type="radio" name="kiekis" value="10" checked>');
		expect(html).not.toMatch(/value="(5|20)" checked/);
	});

	test('loads start.js, which names the script of each view, besides the menu’s scheme script and module, and declares Lithuanian', () => {
		expect(html).toContain('<script type="module" src="start.js" blocking="render" data-view-sentences="sentences.js" data-view-decks="decks.js"></script>');
		expect(html).toContain(menuHead('../'));
		expect(html.match(/<script/g)).toHaveLength(4);
		expect(files.get('start.js')).toBe('export{start}');
		expect(files.get('sentences.js')).toBe('export{sentences}');
		expect(files.get('decks.js')).toBe('export{decks}');
		expect(html).toContain('<html lang="lt">');
	});

	test('starts loading the view right after start.js and before the stylesheet, which an inline script would wait for', () => {
		expect(html).toContain(`data-view-decks="decks.js"></script>\n<script>${LOADING_SCRIPT}</script>\n<link rel="stylesheet" href="site.css">`);
	});

	test('holds the bar, the line for screen readers and the text for a failure, which its stylesheet hides', () => {
		expect(html).toContain('<div id="loading-bar" class="loading-bar" role="progressbar" aria-label="Įkeliama…"></div>');
		expect(html).toContain('<p id="loading-status" class="visually-hidden" role="status"></p>');
		expect(html).toMatch(/<div id="load-failed" class="load-failed" role="alert">\n<p>Puslapio įkelti nepavyko\.<\/p>\n<button type="button" id="retry"[^>]*>Bandyti dar kartą<\/button>/);
	});

	test('shows the site menu after the skip link, then the trail Pradžia / Pratybos before main, which the deck script rewrites by its id', () => {
		expect(html).toContain(
			`<a class="skip" href="#content">Pereiti prie turinio</a>\n${menu('../', [])}\n<nav id="trail" aria-label="Naršymo kelias"><ol class="crumbs"><li><a href="../">${HOME_ICON}Pradžia</a></li><li><span aria-current="page">Pratybos</span></li></ol></nav>\n<main>`
		);
		expect([...html.matchAll(/<nav[^>]* aria-label="([^"]+)"/g)].map((m) => m[1])).toEqual(['Svetainės meniu', 'Naršymo kelias']);
	});

	test('its foot links neither to the home page, which the trail links to, nor to the former index of the dictionary', () => {
		const foot = html.slice(html.lastIndexOf('<p class="links">'));
		expect(html).not.toContain('href="../zodynas/"');
		expect(foot).not.toContain('Pradžia');
	});

	test('the sentence view links to the deck list at its foot, and the deck view links nowhere', () => {
		expect(html).toContain('<a href="#/decks">Kaladės</a>');
		expect(html.match(/<p class="links">/g)).toHaveLength(1);
		expect(html).not.toContain('<a href="./">');
	});
});

describe('the manifest of the installed app', () => {
	const files = plan(releaseFolder(false));

	test('opens the deck list in a window of its own, with the whole site in it', () => {
		const manifest = JSON.parse(files.get('app.webmanifest')!);
		expect(manifest).toMatchObject({ id: '/practice/', name: 'lt-dictionary', display: 'standalone' });
		const at = 'https://lt-dictionary.github.io/practice/app.webmanifest';
		expect(new URL(manifest.start_url, at).href).toBe('https://lt-dictionary.github.io/practice/#/decks');
		expect(new URL(manifest.scope, at).href).toBe('https://lt-dictionary.github.io/');
	});

	test('names icons of the site’s root in the sizes they have', () => {
		const { icons } = JSON.parse(files.get('app.webmanifest')!) as { icons: { src: string; sizes: string }[] };
		expect(icons.map(({ sizes }) => sizes)).toEqual(['192x192', '512x512']);
		for (const { src, sizes } of icons) {
			const name = src.replace('../', '');
			expect(ICON_PATHS).toContain(name);
			const png = readFileSync(join(import.meta.dirname, '../../shared/favicon', name));
			// A PNG file states its width and height at bytes 16 and 20.
			expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
		}
	});

	test('is not named by the page, whose first showing it would delay: start.js names it later', () => expect(files.get('index.html')).not.toContain('manifest'));
});

describe('links and sitemap', () => {
	test('the links file maps the lemmas of the releases to entry keys of the newest dictionary release', () => {
		const links = JSON.parse(plan(releaseFolder(false)).get('data/links.json')!) as Record<string, string>;
		expect(Object.values(links)).toEqual(expect.arrayContaining(['noun/miskas', 'verb/vaziuoti', 'noun/gatve']));
		// Time words have no entry in the release, so they get no link.
		expect(Object.values(links).some((key) => key.startsWith('adverb/'))).toBe(false);
	});

	test('the sitemap lists the page and no session address', () => {
		const files = plan(releaseFolder(false), 'https://lt-dictionary.github.io/practice/');
		expect(files.get('sitemap.xml')).toContain('<loc>https://lt-dictionary.github.io/practice/</loc>');
		expect(files.get('sitemap.xml')).not.toContain('#');
		expect(plan(releaseFolder(false)).has('sitemap.xml')).toBe(false);
	});
});
