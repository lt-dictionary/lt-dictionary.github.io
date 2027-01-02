import { afterAll, describe, expect, test } from 'vitest';

import { readCases, readSentences, toEntry } from '../../html/dictionary/release';
import { planSite } from '../../html/dictionary/site';
import { FEMININE, MASCULINE } from '../../shared/icons';
import { iconHtml } from '../../shared/icons/render';
import { HOME_ICON } from '../../shared/trail';
import { cleanUp, css, readFixture, realDictionary, realEntries } from './helpers';

afterAll(cleanUp);

const VISIT_COUNTER_PRIVACY = 'https://www.goatcounter.com/help/privacy';

let real: Map<string, string> | undefined;
let fixture: Map<string, string> | undefined;

function pageIn(files: Map<string, string>, path: string): string {
	const content = files.get(path);
	if (!content) throw new Error(`No page at ${path}`);
	return content;
}

/** A word in both spellings, as a page holds it. */
const both = (stressed: string, plain: string) => `<span class="stressed">${stressed}</span><span class="plain"> ${plain}</span>`;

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

const titles = (page: string) => [...page.matchAll(/<h3 id="table-[^"]+">(.*?)<\/h3>/g)].map((m) => m[1]);

describe('addresses', () => {
	test('every entry has a page at its entry key', () => {
		const pages = planSite(realEntries(), { css });
		for (const entry of realEntries()) expect(pages.has(`${entry.key}.html`)).toBe(true);
	});

	test('the adjective kìtas and the pronoun kìtas each have a page', () => {
		expect(pageOf('adjective/kitas.html')).toContain(`>${both('kìtas', 'kitas')}</h1>`);
		expect(pageOf('pronoun/kitas.html')).toContain(`>${both('kìtas', 'kitas')}</h1>`);
	});

	test('the personal pronoun aš has a page with its type and the genitive manę̃s', () => {
		const page = pageOf('pronoun/as.html');
		expect(page).toContain('asmeninis įvardis');
		expect(page).toContain('manę̃s');
	});

	test('the release has no function words, so there is no preposition/po.html and no particle/taip-pat.html', () => {
		pageOf('letters/a.html');
		expect(real!.has('preposition/po.html')).toBe(false);
		expect(real!.has('particle/taip-pat.html')).toBe(false);
	});

	test('a release that holds põ and taĩp pàt has them at preposition/po.html and particle/taip-pat.html', () => {
		expect(fixturePage('preposition/po.html')).toContain(`>${both('põ', 'po')}</h1>`);
		expect(fixturePage('particle/taip-pat.html')).toContain(`>${both('taĩp pàt', 'taip pat')}</h1>`);
	});
});

describe('aiškùs', () => {
	const page = () => pageOf('adjective/aiskus.html');

	test('the heading is the base form in both spellings, with no language mark of its own, and no line under it gives the stressed form', () => {
		expect(page()).toContain(`<div class="word-head">\n<h1 id="content" tabindex="-1">${both('aiškùs', 'aiškus')}</h1>\n</div>\n<p class="facts">būdvardis</p>`);
		expect(page()).not.toContain('Kirčiavimas');
	});

	test('one section Formos holds the genitive in both spellings, and there is no section Kirčiuotos formos', () => {
		const [before, forms, ...more] = page().split('<h2 id="forms">');
		expect(before).not.toContain('<table');
		expect(more).toEqual([]);
		expect(forms.startsWith('Formos</h2>')).toBe(true);
		expect(forms.split('</table>')[0]).toMatch(/<th scope="row"><abbr title="Kilmininkas">K\.<\/abbr><\/th><td[^>]*><span class="stressed">aiškaũs<\/span><span class="plain"> aiškaus<\/span><\/td>/);
		expect(page()).not.toContain('Kirčiuotos formos');
	});

	test('the title, the description, the trail and the translations keep one spelling', () => {
		const own = fixturePage('adjective/aiskus.html');
		expect(own).toContain('<title>aiškus (būdvardis) – lietuvių kalbos žodynas</title>');
		expect(own).toContain('<meta name="description" content="aiškus (aiškùs), lietuvių kalbos būdvardis.');
		expect(own).toContain('<span aria-current="page">aiškus</span>');
		for (const [, translation] of own.matchAll(/<dd lang="[^"]+">(.*?)<\/dd>/g)) expect(translation).not.toContain('<span');
	});

	test('a word with two stresses in its base cell, progà and próga, has both in its heading, and proga once', () => {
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
			participles: [],
			idioms: [],
			derivedNouns: [],
			categories: []
		});
		expect(planSite([proga], { css }).get('noun/proga.html')).toContain(`>${both('progà, próga', 'proga')}</h1>`);
	});

	test('shows four paradigm tables with titles, each once', () => {
		const four = ['Linksniavimas', 'Įvardžiuotinės formos', expect.stringMatching(/^Aukštesnysis laipsnis/), expect.stringMatching(/^Aukščiausiasis laipsnis/)];
		expect(titles(page())).toEqual(four);
	});

	test('names the comparative in its title in both spellings', () => {
		const comparative = titles(page()).filter((title) => title.startsWith('Aukštesnysis laipsnis'));
		expect(comparative).toEqual([expect.stringContaining(both('aiškèsnis', 'aiškesnis'))]);
	});

	test('the declension table has a header per case row and per gender and number column, and the lexicon form aiškùs', () => {
		const declension = page().split('<h2 id="forms">')[1].split('<table class="paradigm-table"')[1].split('</table>')[0];
		expect(declension).toContain('<th scope="col" class="masculine">vyr. vns.</th>');
		expect(declension).toContain('<th scope="col" class="feminine plural">mot. dgs.</th>');
		const names = { 'V.': 'Vardininkas', 'K.': 'Kilmininkas', 'N.': 'Naudininkas', 'G.': 'Galininkas', 'Įn.': 'Įnagininkas', 'Vt.': 'Vietininkas', 'Š.': 'Šauksmininkas' };
		for (const [short, name] of Object.entries(names)) {
			expect(declension).toContain(`<th scope="row"><abbr title="${name}">${short}</abbr></th>`);
		}
		expect(declension).toMatch(/<th scope="row"><abbr title="Vardininkas">V\.<\/abbr><\/th><td data-cell="declension\.masculine\.singular\.nominative" class="masculine"><span class="stressed">aiškùs<\/span>/);
	});

	test('every table has its title in a heading just above its own keyboard-focusable block, which its section heading and the title name, and is named by the title', () => {
		const blocks = [...page().matchAll(/<h3 id="([^"]+)">[^\n]*<\/h3>\n<div class="table-scroll" role="region" aria-labelledby="([^"]+)" tabindex="0">\n<table class="paradigm-table" aria-labelledby="([^"]+)">/g)];
		expect(blocks).toHaveLength(4);
		blocks.forEach(([, id, region, table]) => {
			expect(region).toBe(`forms ${id}`);
			expect(table).toBe(id);
		});
		expect(page()).not.toContain('<caption');
		const ids = [...page().matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test('links back to the home page and to its letter page', () => {
		expect(page()).toContain(`<a href="../../">${HOME_ICON}Pradžia</a>`);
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
		expect(fixturePage('adjective/aiskus.html')).toContain(`<span class="note">vyr. g., vns., vardininkas</span>\n<p>${both('Ryt bus áiškus oras', 'Ryt bus aiškus oras')}</p>`);
	});

	test('shows the translations, then the paradigm tables, then the senses', () => {
		const headings = [...fixturePage('adjective/aiskus.html').matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((m) => m[1]);
		expect(headings.slice(0, 3)).toEqual(['Vertimai', 'Formos', 'Reikšmės']);
	});

	test('výras shows the English and Russian translations the release gives, and no senses section', () => {
		const page = pageOf('noun/vyras.html');
		expect(page).toContain('<h2>Vertimai</h2>');
		expect(page).toContain('<dl class="translations"><dt>anglų</dt><dd lang="en">man, husband</dd><dt>rusų</dt><dd lang="ru">мужчина, муж</dd></dl>');
		expect(page).not.toContain('<h2>Reikšmės</h2>');
	});

	test('abãdas, whose release entry has no translations, has no translation block and no empty heading for one', () => {
		const page = pageOf('noun/abadas.html');
		expect(page).not.toContain('<h2>Vertimai</h2>');
		expect(page).not.toContain('class="translations"');
	});
});

describe('the gender in the line of facts', () => {
	const factsOf = (path: string) => fixturePage(path).match(/<p class="facts">(.*)<\/p>/)![1];
	const fact = (gender: string, icon: string, text: string) => `<span class="gender gender-${gender}">${iconHtml(icon)}${text}</span>`;

	test('of a noun has its sign directly before the text', () => {
		expect(factsOf('noun/suo.html')).toBe(`daiktavardis · ${fact('masculine', MASCULINE, 'vyr. g.')}`);
		expect(factsOf('noun/kate.html')).toBe(`daiktavardis · ${fact('feminine', FEMININE, 'mot. g.')}`);
	});

	test('has a sign that screen readers skip', () => {
		for (const path of ['noun/suo.html', 'noun/kate.html']) expect(factsOf(path).match(/<svg [^>]*>/g), path).toEqual([expect.stringContaining('aria-hidden="true"')]);
	});
});

describe('rỹškinti', () => {
	test('shows a conjugation table by person and tense, and an imperative table', () => {
		const page = pageOf('verb/ryskinti.html');
		expect(titles(page)).toEqual(['Asmenavimas', 'Liepiamoji nuosaka']);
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
		expect(page).toContain(`<li>${both('išrỹškinti', 'išryškinti')}`);
		expect(page).not.toMatch(/<a [^>]*>(<span[^>]*>)?išrỹškinti/);
	});
});

describe('participles and idioms', () => {
	test('uždarýtas links its verb, verb/uzdaryti', () => {
		expect(pageOf('participle/uzdarytas.html')).toContain(`iš <a href="../verb/uzdaryti.html">${both('uždarýti', 'uždaryti')}</a>`);
	});

	test('a participle whose verb has no entry key names the verb as plain text', () => {
		const page = fixturePage('participle/uzimtas.html');
		expect(page).toContain(`iš ${both('užim̃ti', 'užimti')}`);
		expect(page).toContain('neveikiamasis būtojo laiko dalyvis');
	});

	test('uždaryti lists uždarýtas among its participles', () => {
		const page = pageOf('verb/uzdaryti.html');
		expect(page).toContain('<h2>Dalyviai</h2>');
		expect(page).toContain(`<a href="../participle/uzdarytas.html">${both('uždarýtas', 'uždarytas')}</a>`);
	});

	test('sutìkti lists sutìkti Naujúosius metùs under Pastovieji junginiai as a link to its page', () => {
		const page = pageOf('verb/sutikti.html');
		expect(page).toContain('<h2>Pastovieji junginiai</h2>');
		expect(page).toContain(`<a href="../verb/sutikti-naujuosius-metus.html">${both('sutìkti Naujúosius metùs', 'sutikti Naujuosius metus')}</a>`);
	});

	test('rỹškinti, which heads no idiom, has no Pastovieji junginiai section', () => {
		expect(pageOf('verb/ryskinti.html')).not.toContain('<h2>Pastovieji junginiai</h2>');
	});
});

describe('derived nouns', () => {
	test('brūkšnẽlis links its base, noun/bruksnys', () => {
		expect(pageOf('noun/bruksnelis.html')).toContain(`iš <a href="../noun/bruksnys.html">${both('brūkšnỹs', 'brūkšnys')}</a>`);
	});

	test('brūkšnỹs lists brūkšnẽlis under Vediniai as a link to its page', () => {
		const section = pageOf('noun/bruksnys.html').split('<h2>Vediniai</h2>')[1].split('</section>')[0];
		expect(section).toContain(`<a href="../noun/bruksnelis.html">${both('brūkšnẽlis', 'brūkšnelis')}</a>`);
	});

	test('brūkšnẽlis, from which no noun is made, has no Vediniai section', () => {
		expect(pageOf('noun/bruksnelis.html')).not.toContain('<h2>Vediniai</h2>');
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
		expect(page).not.toContain('<table');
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
		pageOf('letters/a.html');
		for (const [path, content] of real!) {
			if (!path.endsWith('.html')) continue;
			expect(content, path).not.toMatch(/not checked/i);
		}
	});
});

describe('sources', () => {
	test('no page of the fixture release carries an attribution or links outside the site, the data repository and the visit counter', () => {
		fixturePage('letters/a.html');
		for (const [path, content] of fixture!) {
			const outside = [...content.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1]).filter((url) => !url.startsWith('https://github.com/lt-dictionary/') && url !== VISIT_COUNTER_PRIVACY);
			expect(outside, path).toEqual([]);
			expect(content, path).not.toContain('class="attribution"');
		}
	});
});

describe('footer', () => {
	test('the Lithuanian footer of výras links the data repository and the visit counter alone, names the MIT licence and tells of the count', () => {
		const footer = pageOf('noun/vyras.html').split('<footer class="site-footer">')[1].split('</footer>')[0];
		expect(footer).toContain('<a href="https://github.com/lt-dictionary/lt-dictionary">');
		expect([...footer.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['https://github.com/lt-dictionary/lt-dictionary', VISIT_COUNTER_PRIVACY]);
		expect(footer).toContain('licencija MIT');
		expect(footer).toContain('Formos sugeneruotos pagal paties projekto taisykles');
		expect(footer.replace(/<[^>]+>/g, '')).toContain('Apsilankymus be slapukų skaičiuoja GoatCounter.');
	});

	test('every page ends with the footer', () => {
		pageOf('letters/a.html');
		for (const [path, content] of real!) if (path.endsWith('.html')) expect(content, path).toMatch(/<\/footer>\n<\/body>\n<\/html>\n$/);
	});
});

describe('language marks', () => {
	test('no page marks Lithuanian text separately: the page itself declares lt', () => {
		for (const path of ['adjective/aiskus.html', 'verb/ryskinti.html', 'preposition/po.html', 'letters/a.html']) {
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

describe('usage sections', () => {
	/** The text of a page's section, from its heading to the next one. */
	const sectionOf = (page: string, heading: string) => {
		const start = page.indexOf(`>${heading}</h2>`);
		if (start < 0) return null;
		const next = page.indexOf('<h2', start + 1);
		return page.slice(start, next < 0 ? undefined : next);
	};

	test('the page of važiúoti lists Priemonė (kuo?) with links to the vehicles, and Kryptis (į ką?) with į as text and links to the cities', () => {
		const section = sectionOf(pageOf('verb/vaziuoti.html'), 'Vartojimas')!;
		expect(section).toContain(`Priemonė <span class="note">(kuo?)</span>: <a href="../noun/automobilis.html">${both('automobiliù', 'automobiliu')}</a>, <a href="../noun/traukinys.html">${both('tráukiniu', 'traukiniu')}</a>, <a href="../noun/autobusas.html">${both('autobusù', 'autobusu')}</a>`);
		const direction = section.split('<li>').find((line) => line.startsWith('Kryptis'))!;
		expect(direction).toContain('(į ką?)');
		expect(direction).not.toContain('>į</a>');
		for (const city of ['vilnius', 'kaunas', 'klaipeda', 'palanga']) expect(direction).toContain(`į <a href="../noun/${city}.html">`);
		expect(section).toContain(`<a href="../noun/gatve.html">${both('gatvè', 'gatve')}</a>`);
	});

	test('the page of gãtvė lists eĩti gatvè, pereĩti gãtvę and važiúoti gatvè with links to the verbs', () => {
		const items = [...sectionOf(pageOf('noun/gatve.html'), 'Vartojama su')!.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);
		expect(items).toEqual([
			`<a href="../verb/eiti.html">${both('eĩti', 'eiti')}</a> ${both('gatvè', 'gatve')}`,
			`<a href="../verb/pereiti.html">${both('pereĩti', 'pereiti')}</a> ${both('gãtvę', 'gatvę')}`,
			`<a href="../verb/vaziuoti.html">${both('važiúoti', 'važiuoti')}</a> ${both('gatvè', 'gatve')}`
		]);
	});

	const slotsOf = (path: string) => [...sectionOf(pageOf(path), 'Vartojimas')!.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);

	test('the page of gyvénti lists the cities and countries under Vieta (kur?), Vìlniuje first', () => {
		const [place] = slotsOf('verb/gyventi.html');
		expect(place).toMatch(/^Vieta <span class="note">\(kur\?\)<\/span>: <a href="\.\.\/noun\/vilnius\.html"><span class="stressed">Vìlniuje<\/span><span class="plain"> Vilniuje<\/span><\/a>, /);
	});

	test('the page of sėdė́ti asks ant ko?, and links grindų̃ only when grindys has a page', () => {
		const ant = both('añt', 'ant');
		const table = `${ant} <a href="../noun/stalas.html">${both('stãlo', 'stalo')}</a>`;
		const floor = both('grindų̃', 'grindų');
		const [place] = slotsOf('verb/sedeti.html');
		expect(place).toMatch(/^Vieta <span class="note">\(ant ko\?\)<\/span>: <span class="stressed">añt<\/span><span class="plain"> ant<\/span> <a /);
		expect(place.endsWith(`${table}, ${ant} <a href="../noun/grindys.html">${floor}</a>`)).toBe(true);

		const sedeti = structuredClone(realEntries().find((entry) => entry.key === 'verb/sedeti')!);
		delete sedeti.display.frame[0].fillers.at(-1)!.entry;
		const page = planSite([sedeti], { css }).get('verb/sedeti.html')!;
		expect(page).toContain(`${table}, ${ant} ${floor}</li>`);
	});

	test('the way of eĩti is labelled Kelias', () => {
		expect(slotsOf('verb/eiti.html')[0]).toMatch(/^Kelias <span class="note">\(kuo\?\)<\/span>: <a href="\.\.\/noun\/gatve\.html"><span class="stressed">gatvè<\/span>/);
	});

	test('the pages of sakýti and výras have neither usage section', () => {
		for (const path of ['verb/sakyti.html', 'noun/vyras.html']) {
			expect(sectionOf(pageOf(path), 'Vartojimas'), path).toBeNull();
			expect(sectionOf(pageOf(path), 'Vartojama su'), path).toBeNull();
		}
	});
});

describe('data of the example window', () => {
	const cases = readCases(realDictionary());
	const sentences = readSentences(realDictionary());
	const files = planSite(realEntries(), { css, cases, sentences, examplesScript: 'export{}' });
	const dataOf = (path: string, from = files) => {
		const found = pageIn(from, path).match(/<script type="application\/json" id="form-examples">(.*?)<\/script>/);
		return found && JSON.parse(found[1]);
	};
	const loads = (path: string) => pageIn(files, path).includes('<script type="module" src="../examples.js"></script>');

	test('the page of gãtvė gives its uses by cell, each with the builder page of its verb', () => {
		expect(files.get('examples.js')).toBe('export{}');
		expect(loads('noun/gatve.html')).toBe(true);
		expect(dataOf('noun/gatve.html').uses).toEqual([
			{ cell: 'declension.singular.instrumental', text: 'eĩti gatvè', role: 'ROUTE', case: 'instrumental', builder: '../sakiniai/eiti.html' },
			{ cell: 'declension.singular.accusative', text: 'pereĩti gãtvę', role: 'PAT', case: 'accusative', builder: '../sakiniai/pereiti.html' },
			{ cell: 'declension.singular.instrumental', text: 'važiúoti gatvè', role: 'ROUTE', case: 'instrumental', builder: '../sakiniai/vaziuoti.html' }
		]);
	});

	test('a use after a preposition names it, and a noun used only in the plural names its plural cell', () => {
		expect(dataOf('noun/stalas.html').uses).toMatchObject([{ cell: 'declension.singular.genitive', text: 'sėdė́ti añt stãlo', preposition: 'añt' }]);
		expect(dataOf('noun/nyderlandai.html').uses).toMatchObject([{ cell: 'declension.plural.locative' }]);
	});

	test('a noun without links gives the phrase of each case and no uses', () => {
		const { phrases, uses } = dataOf('noun/draugas.html');
		expect(uses).toEqual([]);
		expect(phrases).toEqual(Object.fromEntries(cases.cases.map((entry) => [entry.case, entry.phrase])));
		expect(Object.keys(phrases)).toHaveLength(7);
	});

	test('a verb and an adjective neither load the script nor hold its data', () => {
		for (const path of ['verb/eiti.html', 'adjective/aiskus.html']) {
			expect(loads(path), path).toBe(false);
			expect(dataOf(path), path).toBeNull();
		}
	});

	test('a use whose verb has no builder page has no link to one', () => {
		const without = planSite(realEntries(), { css, cases, sentences: [], examplesScript: 'export{}' });
		for (const use of dataOf('noun/gatve.html', without).uses) expect(use).not.toHaveProperty('builder');
	});
});
