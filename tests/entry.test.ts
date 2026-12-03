import { afterAll, describe, expect, test } from 'vitest';

import { planSite } from '../src/site';
import { cleanUp, css, readFixture, realEntries } from './helpers';

afterAll(cleanUp);

let real: Map<string, string> | undefined;
let fixture: Map<string, string> | undefined;

function pageIn(files: Map<string, string>, path: string): string {
	const content = files.get(path);
	if (!content) throw new Error(`No page at ${path}`);
	return content;
}

/** A page of the site built from the real release. */
const pageOf = (path: string) => pageIn((real ??= planSite(realEntries(), { css })), path);

/** A page of the site built from the fixture release, which has translations, senses and function words. */
const fixturePage = (path: string) => {
	if (!fixture) {
		const { entries, classification } = readFixture();
		fixture = planSite(entries, { css, classification });
	}
	return pageIn(fixture, path);
};

const captions = (page: string) => [...page.matchAll(/<caption id="[^"]+">(.*?)<\/caption>/g)].map((m) => m[1]);

describe('addresses', () => {
	test('every entry has a page at its entry key', () => {
		const pages = planSite(realEntries(), { css });
		for (const entry of realEntries()) expect(pages.has(`${entry.key}.html`)).toBe(true);
	});

	test('the adjective kìtas has a page and the pronoun kitas, which the release leaves out, has none', () => {
		expect(pageOf('adjective/kitas.html')).toContain('>kìtas</h1>');
		expect(real!.has('pronoun/kitas.html')).toBe(false);
	});

	test('the release has no function words, so there is no preposition/po.html and no particle/taip-pat.html', () => {
		pageOf('index.html');
		expect(real!.has('preposition/po.html')).toBe(false);
		expect(real!.has('particle/taip-pat.html')).toBe(false);
	});

	test('a release that holds põ and taĩp pàt has them at preposition/po.html and particle/taip-pat.html', () => {
		expect(fixturePage('preposition/po.html')).toContain('>põ</h1>');
		expect(fixturePage('particle/taip-pat.html')).toContain('>taĩp pàt</h1>');
	});
});

describe('aiškùs', () => {
	const page = () => pageOf('adjective/aiskus.html');

	test('the heading is the stressed base form the release gives, marked as Lithuanian', () => {
		expect(page()).toContain('<h1 id="content" tabindex="-1" lang="lt">aiškùs</h1>');
		expect(page()).toContain('<p class="facts">adjective</p>');
	});

	test('shows four paradigm tables with captions', () => {
		expect(captions(page())).toEqual([
			'Declension',
			'Pronominal (definite) forms',
			expect.stringMatching(/^Comparative/),
			expect.stringMatching(/^Superlative/)
		]);
	});

	test('the declension table has a header per case row and per gender and number column, and the lexicon form aiškùs', () => {
		const declension = page().split('<table>')[1].split('</table>')[0];
		expect(declension).toContain('<th scope="col">Masculine singular</th>');
		expect(declension).toContain('<th scope="col">Feminine plural</th>');
		for (const name of ['Nominative', 'Genitive', 'Dative', 'Accusative', 'Instrumental', 'Locative', 'Vocative']) {
			expect(declension).toContain(`<th scope="row">${name}</th>`);
		}
		expect(declension).toMatch(/<th scope="row">Nominative<\/th><td lang="lt">aiškùs<\/td>/);
	});

	test('every table scrolls in its own keyboard-focusable block labelled by its caption', () => {
		const blocks = [...page().matchAll(/<div class="table-scroll" role="region" aria-labelledby="([^"]+)" tabindex="0">\n<table>\n<caption id="([^"]+)">/g)];
		expect(blocks).toHaveLength(4);
		for (const [, labelledBy, id] of blocks) expect(labelledBy).toBe(id);
	});

	test('links back to the index and to its letter page', () => {
		expect(page()).toContain('<a href="../index.html">Index</a>');
		expect(page()).toContain('<a href="../letters/a.html" lang="lt">A</a>');
	});

	test('has no section with nothing in it', () => {
		expect(page()).not.toMatch(/<h2>[^<]+<\/h2>\n<ul><\/ul>/);
	});
});

describe('translations and senses', () => {
	test('a release with Russian, English and German translations of aiškùs shows a block per language, each marked with its language', () => {
		const page = fixturePage('adjective/aiskus.html');
		expect(page).toMatch(/<dt>Russian<\/dt><dd lang="ru">ясный/);
		expect(page).toMatch(/<dt>English<\/dt><dd lang="en">clear/);
		expect(page).toMatch(/<dt>German<\/dt><dd lang="de">klar/);
	});

	test('an entry with English and no German translation has no German block', () => {
		const page = fixturePage('adverb/rytoj.html');
		expect(page).toContain('<dt>English</dt>');
		expect(page).not.toContain('<dt>German</dt>');
	});

	test('labels the first sense example with its form in English', () => {
		expect(fixturePage('adjective/aiskus.html')).toContain('<span class="note">masculine, singular, nominative</span>\n<p lang="lt">Ryt bus áiškus oras</p>');
	});

	test('shows the translations, then the paradigm tables, then the senses', () => {
		const headings = [...fixturePage('adjective/aiskus.html').matchAll(/<h2>([^<]+)<\/h2>/g)].map((m) => m[1]);
		expect(headings.slice(0, 3)).toEqual(['Translations', 'Forms', 'Senses']);
	});

	test('výras, built from a release without translations and senses, has no translation block and no senses section', () => {
		const page = pageOf('noun/vyras.html');
		expect(page).not.toContain('<h2>Translations</h2>');
		expect(page).not.toContain('class="translations"');
		expect(page).not.toContain('<h2>Senses</h2>');
	});
});

describe('rỹškinti', () => {
	test('shows a conjugation table by person and tense, and an imperative table', () => {
		const page = pageOf('verb/ryskinti.html');
		expect(captions(page)).toEqual(['Conjugation', 'Imperative']);
		expect(page).toContain('<th scope="col">Present</th>');
		expect(page).toContain('<th scope="row"><span lang="lt">aš</span> <span class="note">1st person singular</span></th>');
	});

	test('a release that gives the synonym aiškinti with its key links it to its page', () => {
		expect(fixturePage('verb/ryskinti.html')).toContain('<a href="../verb/aiskinti.html" lang="lt">aiškinti</a>');
	});

	test('a synonym without a key, išrỹškinti, is plain text', () => {
		const page = fixturePage('verb/ryskinti.html');
		expect(page).toContain('<span lang="lt">išrỹškinti</span>');
		expect(page).not.toMatch(/<a [^>]*>išrỹškinti<\/a>/);
	});
});

describe('participles and idioms', () => {
	test('uždarýtas links its verb, verb/uzdaryti', () => {
		expect(pageOf('participle/uzdarytas.html')).toMatch(/from <a href="\.\.\/verb\/uzdaryti\.html" lang="lt">uždar[^<]*<\/a>/);
	});

	test('a participle whose verb has no entry key names the verb as plain text', () => {
		const page = fixturePage('participle/uzimtas.html');
		expect(page).toContain('from <span lang="lt">užim̃ti</span>');
		expect(page).toContain('past passive participle');
	});

	test('uždaryti lists uždarýtas among its participles', () => {
		const page = pageOf('verb/uzdaryti.html');
		expect(page).toContain('<h2>Participles</h2>');
		expect(page).toMatch(/<a href="\.\.\/participle\/uzdarytas\.html" lang="lt">uždar[^<]*tas<\/a>/);
	});

	test('sutìkti lists sutìkti Naujúosius metùs under Idioms as a link to its page', () => {
		const page = pageOf('verb/sutikti.html');
		expect(page).toContain('<h2>Idioms</h2>');
		expect(page).toContain('<a href="../verb/sutikti-naujuosius-metus.html" lang="lt">sutìkti Naujúosius metùs</a>');
	});

	test('rỹškinti, which heads no idiom, has no Idioms section', () => {
		expect(pageOf('verb/ryskinti.html')).not.toContain('<h2>Idioms</h2>');
	});
});

describe('function words', () => {
	test('the header of põ names the preposition and its governed cases in English with their questions', () => {
		expect(fixturePage('preposition/po.html')).toContain(
			'<p class="facts">preposition · governs genitive (<span lang="lt">ko?</span>), accusative (<span lang="lt">ką?</span>), instrumental (<span lang="lt">kuo?</span>)</p>'
		);
	});

	test('the sense "after" of põ shows + genitive (ko?) and the sense "under" + instrumental (kuo?)', () => {
		const senses = fixturePage('preposition/po.html').split('<ol class="senses">')[1].split('</ol>')[0].split('<li>').slice(1);
		const after = senses.find((s) => s.includes('>after<'))!;
		const under = senses.find((s) => s.includes('>under<'))!;
		expect(after).toContain('<p class="note">+ genitive (<span lang="lt">ko?</span>)</p>');
		expect(under).toContain('<p class="note">+ instrumental (<span lang="lt">kuo?</span>)</p>');
	});

	test('the page of taĩp pàt has no paradigm table and no empty example label', () => {
		const page = fixturePage('particle/taip-pat.html');
		expect(page).not.toContain('<table>');
		expect(page).not.toContain('<span class="note"></span>');
	});
});

describe('unverified entries and sources', () => {
	test('the page of rytój, which the release marks unverified, says so under its heading', () => {
		expect(fixturePage('adverb/rytoj.html')).toMatch(/<\/h1>\n<p class="facts">[^\n]*<\/p>\n<p class="unverified">Translations not checked<\/p>/);
	});

	test('the letter page listing rytój marks its line not checked', () => {
		expect(fixturePage('letters/r.html')).toMatch(/>rytój<\/a> <span class="note">adverb<\/span> <span class="note unverified">not checked<\/span><\/li>/);
	});

	test('no page of the real release says Translations not checked, and no letter page carries not checked', () => {
		pageOf('index.html');
		for (const [path, content] of real!) {
			if (!path.endsWith('.html')) continue;
			expect(content, path).not.toContain('Translations not checked');
			expect(content, path).not.toContain('>not checked</span>');
		}
	});

	test('no page of the fixture release carries an attribution or links outside the site and the data repository', () => {
		fixturePage('index.html');
		for (const [path, content] of fixture!) {
			const outside = [...content.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1]).filter((url) => !url.startsWith('https://github.com/lt-dictionary/'));
			expect(outside, path).toEqual([]);
			expect(content, path).not.toContain('class="attribution"');
		}
	});
});

describe('the forms not checked mark', () => {
	test('an entry the release marks as not checked says so under its heading', () => {
		expect(fixturePage('adjective/aiskus.html')).toMatch(/<\/h1>\n<p class="facts">[^\n]*<\/p>\n<p class="unverified">Forms not checked by a person<\/p>/);
	});

	test('an entry the release marks as checked carries no mark', () => {
		expect(fixturePage('noun/kate.html')).not.toContain('Forms not checked by a person');
	});
});

describe('footer', () => {
	test('the page of výras links the data repository and nothing else, and names CC0 1.0', () => {
		const footer = pageOf('noun/vyras.html').split('<footer class="site-footer">')[1].split('</footer>')[0];
		expect(footer).toContain('<a href="https://github.com/lt-dictionary/lt-dictionary">');
		expect([...footer.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['https://github.com/lt-dictionary/lt-dictionary']);
		expect(footer).toContain('CC0 1.0');
		expect(footer).toContain("generated by the project's own rules");
	});

	test('every page ends with the footer', () => {
		pageOf('index.html');
		for (const [path, content] of real!) if (path.endsWith('.html')) expect(content, path).toMatch(/<\/footer>\n<\/body>\n<\/html>\n$/);
	});
});
