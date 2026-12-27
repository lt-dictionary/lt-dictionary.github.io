import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, test } from 'vitest';

import { NO_CLASSIFICATION } from '../../html/dictionary/categories';
import type { ConjugationReference } from '../../html/dictionary/data';
import { homeIndex } from '../../html/dictionary/home-index';
import { conjugationPage } from '../../html/dictionary/pages/conjugation';
import { readConjugation } from '../../html/dictionary/release';
import { planSite } from '../../html/dictionary/site';
import { ARROW_RIGHT } from '../../shared/icons';
import { iconHtml } from '../../shared/icons/render';
import { cleanUp, css, fixtureRelease, readFixture, realDictionary } from './helpers';

afterAll(cleanUp);

const reference = (): ConjugationReference => readConjugation(realDictionary());

describe('reading the conjugation reference', () => {
	test('an invalid file fails the build, naming the file and the path', () => {
		const { dictionary } = fixtureRelease();
		mkdirSync(join(dictionary, 'grammar'), { recursive: true });
		const broken = JSON.parse(readFileSync(join(realDictionary(), 'grammar/conjugation.json'), 'utf8'));
		delete broken.present[1].endings;
		writeFileSync(join(dictionary, 'grammar/conjugation.json'), JSON.stringify(broken));
		expect(() => readConjugation(dictionary)).toThrow(/grammar\/conjugation\.json\/present\/1 must have required property 'endings'/);
	});

	test('a release without the file fails, naming it', () => {
		expect(() => readConjugation(fixtureRelease().dictionary)).toThrow(/grammar\/conjugation\.json/);
	});
});

describe('the conjugation page', () => {
	const page = conjugationPage(reference());
	const text = (markup: string) => markup.replace(/<[^>]+>/g, '');
	const tableOf = (id: string) => {
		const start = page.indexOf(`<h2 id="${id}">`);
		return page.slice(start, page.indexOf('</table>', start));
	};
	const rowNames = (id: string) => [...tableOf(id).matchAll(/<th scope="row">(.*?)<\/th>/g)].map((m) => text(m[1]));
	/** The cells of a row as text, an ending and its forms joined by a bar: `-u / -iu | gyvenù, skalbiù`. */
	const cells = (id: string, row: string) => {
		const line = tableOf(id)
			.split('\n')
			.find((l) => l.includes('<th scope="row">') && text(l.slice(0, l.indexOf('</th>'))) === row)!;
		return [...line.matchAll(/<td>(.*?)<\/td>/g)].map((m) => text(m[1].replace('<span class="example">', ' | ')));
	};
	const headers = (id: string) => [...tableOf(id).matchAll(/<th scope="col(?:group)?"[^>]*>(.*?)<\/th>/g)].map((m) => text(m[1].replace('<span class="example">', ' | ')));

	test('has five tables under their headings, and no sentence before the first', () => {
		expect(page).toContain('<h1 id="content" tabindex="-1">Asmenavimas</h1>\n<h2 id="principal-parts">');
		expect([...page.matchAll(/<h2 id="[a-z-]+">([^<]+)<\/h2>/g)].map((m) => m[1])).toEqual(['Pagrindinės formos', 'Esamasis laikas', 'Būtasis kartinis laikas', 'Formos iš bendraties', 'Priebalsių pokyčiai']);
		expect(page.match(/<table /g)).toHaveLength(5);
	});

	test('the principal parts have a row per example verb', () => {
		expect(headers('principal-parts')).toEqual(['Bendratis', 'Esamasis laikas', 'Būtasis kartinis laikas']);
		expect(rowNames('principal-parts').map((verb) => [verb, ...cells('principal-parts', verb)])).toEqual([
			['gyvénti', 'gyvẽna', 'gyvẽno'],
			['skal̃bti', 'skal̃bia', 'skal̃bė'],
			['mylė́ti', 'mýli', 'mylė́jo'],
			['val̃gyti', 'val̃go', 'val̃gė']
		]);
	});

	test('the tables of endings have five rows, the third person in one', () => {
		for (const id of ['present', 'past', 'infinitive']) expect(rowNames(id), id).toEqual(['aš', 'tu', 'jis, ji, jie, jos', 'mes', 'jūs']);
		expect(cells('present', 'jis, ji, jie, jos')[0]).toBe('-a / -ia | gyvẽna, skal̃bia');
	});

	test('the present has the columns -a / -ia, -i and -o, an ending two types share once', () => {
		expect(headers('present')).toEqual(['-a / -ia | gyvénti, skal̃bti', '-i | mylė́ti', '-o | val̃gyti']);
		expect(cells('present', 'aš')).toEqual(['-u / -iu | gyvenù, skalbiù', '-iu | mýliu', '-au | valgaũ']);
		expect(cells('present', 'tu')[0]).toBe('-i | gyvenì, skalbì');
	});

	test('the past keeps -o and -ė in columns of their own', () => {
		expect(headers('past')).toEqual(['-o | gyvénti, mylė́ti', '-ė | skal̃bti, val̃gyti']);
		expect(cells('past', 'mes')).toEqual(['-ome | gyvẽnome, mylė́jome', '-ėme | skal̃bėme, val̃gėme']);
	});

	test('the forms made from the infinitive stand in one table, under the example with -ti set off', () => {
		expect(headers('infinitive')).toEqual(['gyvén-ti', 'Būtasis dažninis laikas', 'Būsimasis laikas', 'Tariamoji nuosaka', 'Liepiamoji nuosaka']);
		expect(cells('infinitive', 'tu')).toEqual(['-davai | gyvéndavai', '-si | gyvénsi', '-tum | gyvéntum', '-k | gyvénk']);
	});

	test('a person without an imperative has a dash, read as nėra', () => {
		for (const row of ['aš', 'jis, ji, jie, jos']) expect(cells('infinitive', row)[3], row).toBe('—nėra');
		expect(tableOf('infinitive')).toContain('<span aria-hidden="true">—</span><span class="visually-hidden">nėra</span>');
	});

	test('a cell shows the main ending and form without their shorter variants', () => {
		expect(cells('infinitive', 'mes')[2]).toBe('-tumėme | gyvéntumėme');
		expect(page).not.toMatch(/-tumėm\b(?!e)|-tume\b/);
	});

	test('the consonant changes say where they happen and show an example, the arrow read as virsta', () => {
		expect(rowNames('changes')).toEqual(['t virsta č', 'd virsta dž', 's + s virsta s', 'š + s virsta š', 'ž + s virsta š', 'k + k virsta k', 'g + k virsta k']);
		expect(cells('changes', 't virsta č')).toEqual(['prieš -iu, -iau', 'skaĩtė virsta skaičiaũ']);
		expect(cells('changes', 'ž + s virsta š')).toEqual(['būsimasis laikas', 'vèžti virsta vèšiu']);
		expect(cells('changes', 'k + k virsta k')).toEqual(['liepiamoji nuosaka', 'láukti virsta láukite']);
		expect(tableOf('changes')).toContain(`t ${iconHtml(ARROW_RIGHT)}<span class="visually-hidden">virsta</span> č`);
	});

	test('example verbs link to their entries, and are plain text without one', () => {
		expect(tableOf('present')).toContain('<a href="verb/skalbti.html">skal̃bti</a>');
		expect(tableOf('infinitive')).toContain('<a href="verb/gyventi.html">gyvén-ti</a>');
		expect(tableOf('changes')).toContain('<a href="verb/vezti.html">vèžti</a> <svg');
		const bare: ConjugationReference = JSON.parse(JSON.stringify(reference(), (key, value) => (key === 'entry' ? undefined : value)));
		expect(conjugationPage(bare)).not.toContain('href="verb/');
	});
});

test('the site has the page and the home page its path only when the release has the reference', () => {
	const { entries } = readFixture();
	const release = { entries, classification: NO_CLASSIFICATION, sentences: [] };
	expect(planSite(entries, { css, conjugation: reference() }).has('conjugation.html')).toBe(true);
	expect(planSite(entries, { css }).has('conjugation.html')).toBe(false);
	expect(homeIndex({ ...release, conjugation: reference() }, 'zodynas/').conjugationPath).toBe('zodynas/conjugation.html');
	expect(homeIndex(release, 'zodynas/').conjugationPath).toBeUndefined();
});
