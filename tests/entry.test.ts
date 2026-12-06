import { afterAll, describe, expect, test } from 'vitest';

import { toEntry } from '../src/release';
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
		expect(pageOf('adjective/kitas.html')).toContain('>kitas</h1>\n<p class="stress">Kirčiavimas: kìtas</p>');
		expect(real!.has('pronoun/kitas.html')).toBe(false);
	});

	test('the release has no function words, so there is no preposition/po.html and no particle/taip-pat.html', () => {
		pageOf('index.html');
		expect(real!.has('preposition/po.html')).toBe(false);
		expect(real!.has('particle/taip-pat.html')).toBe(false);
	});

	test('a release that holds põ and taĩp pàt has them at preposition/po.html and particle/taip-pat.html', () => {
		expect(fixturePage('preposition/po.html')).toContain('>po</h1>');
		expect(fixturePage('particle/taip-pat.html')).toContain('>taip pat</h1>');
	});
});

describe('aiškùs', () => {
	const page = () => pageOf('adjective/aiskus.html');

	test('the heading is the base form without stress marks, with no language mark of its own, and the line under it gives the stressed form', () => {
		expect(page()).toContain('<h1 id="content" tabindex="-1">aiškus</h1>\n<p class="stress">Kirčiavimas: aiškùs</p>\n<p class="facts">būdvardis</p>');
	});

	test('the section Formos comes first with aiškaus in its declension table, and Kirčiuotos formos below it has aiškaũs in the same cell', () => {
		const [before, plain, stressed] = page().split(/<h2 id="forms-(?:plain|stressed)">/);
		expect(before).not.toContain('<table>');
		expect(plain.startsWith('Formos</h2>')).toBe(true);
		expect(stressed.startsWith('Kirčiuotos formos</h2>')).toBe(true);
		const genitive = (section: string) => section.split('</table>')[0].match(/<th scope="row">Kilmininkas<\/th><td>([^<]+)<\/td>/)![1];
		expect([genitive(plain), genitive(stressed)]).toEqual(['aiškaus', 'aiškaũs']);
		expect(page()).not.toContain('Formos be kirčio ženklų');
	});

	test('a word with two stresses in its base cell, progà and próga, shows both on the line under the heading proga', () => {
		const proga = toEntry({
			key: 'noun/proga',
			id: 'p',
			pos: 'noun',
			baseForm: 'progà',
			plain: 'proga',
			stressedForms: ['progà', 'próga'],
			plainForms: ['proga'],
			facts: [],
			tables: [],
			plainTables: [],
			participles: [],
			idioms: [],
			categories: []
		});
		expect(planSite([proga], { css }).get('noun/proga.html')).toContain('>proga</h1>\n<p class="stress">Kirčiavimas: progà, próga</p>');
	});

	test('shows four paradigm tables with captions in each of its two sections', () => {
		const four = ['Linksniavimas', 'Įvardžiuotinės formos', expect.stringMatching(/^Aukštesnysis laipsnis/), expect.stringMatching(/^Aukščiausiasis laipsnis/)];
		expect(captions(page())).toEqual([...four, ...four]);
	});

	test('names the comparative aiškesnis in the plain caption and aiškèsnis in the stressed one', () => {
		const comparative = captions(page()).filter((caption) => caption.startsWith('Aukštesnysis laipsnis'));
		expect(comparative).toEqual([expect.stringContaining('aiškesnis'), expect.stringContaining('aiškèsnis')]);
	});

	test('the declension table has a header per case row and per gender and number column, and the lexicon form aiškùs', () => {
		const declension = page().split('<h2 id="forms-stressed">')[1].split('<table>')[1].split('</table>')[0];
		expect(declension).toContain('<th scope="col">vyr. vns.</th>');
		expect(declension).toContain('<th scope="col">mot. dgs.</th>');
		for (const name of ['Vardininkas', 'Kilmininkas', 'Naudininkas', 'Galininkas', 'Įnagininkas', 'Vietininkas', 'Šauksmininkas']) {
			expect(declension).toContain(`<th scope="row">${name}</th>`);
		}
		expect(declension).toMatch(/<th scope="row">Vardininkas<\/th><td>aiškùs<\/td>/);
	});

	test('every table scrolls in its own keyboard-focusable block labelled by its section heading and its caption, and no id repeats', () => {
		const blocks = [...page().matchAll(/<div class="table-scroll" role="region" aria-labelledby="([^"]+)" tabindex="0">\n<table>\n<caption id="([^"]+)">/g)];
		expect(blocks).toHaveLength(8);
		blocks.forEach(([, labelledBy, id], index) => expect(labelledBy).toBe(`${index < 4 ? 'forms-plain' : 'forms-stressed'} ${id}`));
		const ids = [...page().matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test('links back to the index and to its letter page', () => {
		expect(page()).toContain('<a href="../index.html">Rodyklė</a>');
		expect(page()).toContain('<a href="../letters/a.html">A</a>');
	});

	test('has no section with nothing in it', () => {
		expect(page()).not.toMatch(/<h2>[^<]+<\/h2>\n<ul><\/ul>/);
	});
});

describe('translations and senses', () => {
	test('a release with Russian, English and German translations of aiškùs shows a block per language, each marked with its language', () => {
		const page = fixturePage('adjective/aiskus.html');
		expect(page).toMatch(/<dt>rusų<\/dt><dd lang="ru">ясный/);
		expect(page).toMatch(/<dt>anglų<\/dt><dd lang="en">clear/);
		expect(page).toMatch(/<dt>vokiečių<\/dt><dd lang="de">klar/);
	});

	test('an entry with English and no German translation has no German block', () => {
		const page = fixturePage('adverb/rytoj.html');
		expect(page).toContain('<dt>anglų</dt>');
		expect(page).not.toContain('<dt>vokiečių</dt>');
	});

	test('labels the first sense example with its form in Lithuanian', () => {
		expect(fixturePage('adjective/aiskus.html')).toContain('<span class="note">vyr. g., vns., vardininkas</span>\n<p>Ryt bus áiškus oras</p>');
	});

	test('shows the translations, then the paradigm tables, then the senses', () => {
		const headings = [...fixturePage('adjective/aiskus.html').matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((m) => m[1]);
		expect(headings.slice(0, 4)).toEqual(['Vertimai', 'Formos', 'Kirčiuotos formos', 'Reikšmės']);
	});

	test('výras shows the English and Russian translations the release gives, and no senses section', () => {
		const page = pageOf('noun/vyras.html');
		expect(page).toContain('<h2>Vertimai</h2>');
		expect(page).toContain('<dl class="translations"><dt>anglų</dt><dd lang="en">man, husband</dd><dt>rusų</dt><dd lang="ru">мужчина, муж</dd></dl>');
		expect(page).not.toContain('<h2>Reikšmės</h2>');
	});

	test('stotìs, whose release entry has no translations, has no translation block and no empty heading for one', () => {
		const page = pageOf('noun/stotis.html');
		expect(page).not.toContain('<h2>Vertimai</h2>');
		expect(page).not.toContain('class="translations"');
	});
});

describe('rỹškinti', () => {
	test('shows a conjugation table by person and tense, and an imperative table', () => {
		const page = pageOf('verb/ryskinti.html');
		expect(captions(page)).toEqual(['Asmenavimas', 'Liepiamoji nuosaka', 'Asmenavimas', 'Liepiamoji nuosaka']);
		expect(page).toContain('<th scope="col">Esamasis</th>');
		for (const [pronoun, person] of [['aš', '1 asm. vns.'], ['tu', '2 asm. vns.'], ['jis / ji', '3 asm. vns.'], ['mes', '1 asm. dgs.'], ['jūs', '2 asm. dgs.'], ['jie / jos', '3 asm. dgs.']]) {
			expect(page).toContain(`<th scope="row">${pronoun} <span class="note">${person}</span></th>`);
		}
	});

	test('a release that gives the synonym aiškinti with its key links it to its page', () => {
		expect(fixturePage('verb/ryskinti.html')).toContain('<a href="../verb/aiskinti.html">aiškinti</a>');
	});

	test('a synonym without a key, išrỹškinti, is plain text', () => {
		const page = fixturePage('verb/ryskinti.html');
		expect(page).toContain('<li>išrỹškinti');
		expect(page).not.toMatch(/<a [^>]*>išrỹškinti<\/a>/);
	});
});

describe('participles and idioms', () => {
	test('uždarýtas links its verb, verb/uzdaryti', () => {
		expect(pageOf('participle/uzdarytas.html')).toMatch(/iš <a href="\.\.\/verb\/uzdaryti\.html">uždar[^<]*<\/a>/);
	});

	test('a participle whose verb has no entry key names the verb as plain text', () => {
		const page = fixturePage('participle/uzimtas.html');
		expect(page).toContain('iš užim̃ti');
		expect(page).toContain('neveikiamasis būtojo laiko dalyvis');
	});

	test('uždaryti lists uždarýtas among its participles', () => {
		const page = pageOf('verb/uzdaryti.html');
		expect(page).toContain('<h2>Dalyviai</h2>');
		expect(page).toMatch(/<a href="\.\.\/participle\/uzdarytas\.html">uždar[^<]*tas<\/a>/);
	});

	test('sutìkti lists sutìkti Naujúosius metùs under Pastovieji junginiai as a link to its page', () => {
		const page = pageOf('verb/sutikti.html');
		expect(page).toContain('<h2>Pastovieji junginiai</h2>');
		expect(page).toContain('<a href="../verb/sutikti-naujuosius-metus.html">sutìkti Naujúosius metùs</a>');
	});

	test('rỹškinti, which heads no idiom, has no Pastovieji junginiai section', () => {
		expect(pageOf('verb/ryskinti.html')).not.toContain('<h2>Pastovieji junginiai</h2>');
	});
});

describe('function words', () => {
	test('the header of põ names the preposition and its governed cases in Lithuanian with their questions', () => {
		expect(fixturePage('preposition/po.html')).toContain('<p class="facts">prielinksnis · valdo kilmininkas (ko?), galininkas (ką?), įnagininkas (kuo?)</p>');
	});

	test('the sense "after" of põ shows + kilmininkas (ko?) and the sense "under" + įnagininkas (kuo?)', () => {
		const senses = fixturePage('preposition/po.html').split('<ol class="senses">')[1].split('</ol>')[0].split('<li>').slice(1);
		const after = senses.find((s) => s.includes('>after<'))!;
		const under = senses.find((s) => s.includes('>under<'))!;
		expect(after).toContain('<p class="note">+ kilmininkas (ko?)</p>');
		expect(under).toContain('<p class="note">+ įnagininkas (kuo?)</p>');
	});

	test('the page of taĩp pàt has no paradigm table and no empty example label', () => {
		const page = fixturePage('particle/taip-pat.html');
		expect(page).not.toContain('<table>');
		expect(page).not.toContain('<span class="note"></span>');
	});
});

// The review status of the data is kept in ROADMAP.md of the monorepo, not on the pages.
describe('no review mark', () => {
	test('the pages of rytój and áiškus and the letter pages a and r carry no review mark', () => {
		for (const path of ['adverb/rytoj.html', 'adjective/aiskus.html', 'letters/a.html', 'letters/r.html']) {
			const page = fixturePage(path);
			expect(page, path).not.toMatch(/not checked/i);
			expect(page, path).not.toContain('class="unverified"');
			expect(page, path).not.toContain('note unverified');
		}
	});

	test('no page of the real release carries a review mark', () => {
		pageOf('index.html');
		for (const [path, content] of real!) {
			if (!path.endsWith('.html')) continue;
			expect(content, path).not.toMatch(/not checked/i);
		}
	});
});

describe('sources', () => {
	test('no page of the fixture release carries an attribution or links outside the site and the data repository', () => {
		fixturePage('index.html');
		for (const [path, content] of fixture!) {
			const outside = [...content.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1]).filter((url) => !url.startsWith('https://github.com/lt-dictionary/'));
			expect(outside, path).toEqual([]);
			expect(content, path).not.toContain('class="attribution"');
		}
	});
});

describe('footer', () => {
	test('the Lithuanian footer of výras links the data repository and nothing else and names CC0 1.0', () => {
		const footer = pageOf('noun/vyras.html').split('<footer class="site-footer">')[1].split('</footer>')[0];
		expect(footer).toContain('<a href="https://github.com/lt-dictionary/lt-dictionary">');
		expect([...footer.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['https://github.com/lt-dictionary/lt-dictionary']);
		expect(footer).toContain('CC0 1.0');
		expect(footer).toContain('Formos sugeneruotos pagal paties projekto taisykles');
	});

	test('every page ends with the footer', () => {
		pageOf('index.html');
		for (const [path, content] of real!) if (path.endsWith('.html')) expect(content, path).toMatch(/<\/footer>\n<\/body>\n<\/html>\n$/);
	});
});

describe('language marks', () => {
	test('no page marks Lithuanian text separately: the page itself declares lt', () => {
		for (const path of ['adjective/aiskus.html', 'verb/ryskinti.html', 'preposition/po.html', 'letters/a.html', 'index.html']) {
			const page = fixturePage(path);
			expect(page, path).toContain('<html lang="lt">');
			expect(page.slice(page.indexOf('<body>')), path).not.toContain('lang="lt"');
		}
	});

	test('translations and glosses keep the mark of their own language', () => {
		const page = fixturePage('adjective/aiskus.html');
		for (const code of ['ru', 'en', 'de']) expect(page).toContain(`<dd lang="${code}">`);
		expect(page).toMatch(/<abbr title="anglų">EN<\/abbr><\/dt><dd lang="en">/);
	});
});
