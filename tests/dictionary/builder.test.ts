import { cpSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { builderScript } from '../../build';
import { NO_CLASSIFICATION } from '../../html/dictionary/categories';
import type { SentenceFile } from '../../html/dictionary/data';
import { homeIndex } from '../../html/dictionary/home-index';
import { DATA_ID, exampleSentences } from '../../html/dictionary/pages/builder';
import { readSentences } from '../../html/dictionary/release';
import { planSite } from '../../html/dictionary/site';
import { cleanUp, css, realDictionary, realEntries, tempDir } from './helpers';

afterAll(cleanUp);

const sentences = readSentences(realDictionary());
let site: Map<string, string> | undefined;
const files = () => (site ??= planSite(realEntries(), { css, sentences }));
const pageOf = (path: string) => {
	const content = files().get(path);
	if (!content) throw new Error(`No page at ${path}`);
	return content;
};
const fileOf = (verb: string) => sentences.find((file) => file.verb === verb)!;

describe('a builder page for every verb with sentence parts', () => {
	test('the page of važiúoti without JavaScript is headed, lists five sentences with a form of važiúoti, and has no controls', () => {
		const page = pageOf('sakiniai/vaziuoti.html');
		expect(page).toContain('>važiúoti: sakinių konstruktorius</h1>');
		const items = [...page.match(/<ol class="sentences">(.*?)<\/ol>/s)![1].matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);
		expect(items).toHaveLength(5);
		const file = fileOf('verb/vaziuoti');
		const verbForms = Object.values(file.lemmas[file.parts.frame.verb.id].cells).reduce<string[]>((all, list) => all.concat(list), []);
		for (const sentence of items) {
			expect(sentence).toMatch(/^\p{Lu}.*\.$/u);
			expect(verbForms.some((form) => sentence.split(/[ .]/).includes(form)), sentence).toBe(true);
		}
		const withoutDataAndMenu = page.replace(new RegExp(`<script type="application/json" id="${DATA_ID}">.*?</script>`, 's'), '').replace(/<nav class="menu".*?<\/nav>/s, '');
		expect(withoutDataAndMenu).not.toMatch(/<select|<button|<input/);
	});

	test('the five sentences are the same in every build', () => {
		expect(exampleSentences(fileOf('verb/vaziuoti'))).toEqual(exampleSentences(fileOf('verb/vaziuoti')));
	});

	test('the page carries its data inline in its head, and its script inline right after the builder’s root, as a classic script that runs before the footer is parsed', () => {
		const page = planSite(realEntries(), { css, sentences, builderScript: 'document.title="</script>";' }).get('sakiniai/vaziuoti.html')!;
		expect(page).toContain(`<script type="application/json" id="${DATA_ID}">`);
		expect(page).toContain('<div id="konstruktorius"></div>\n<script>document.title="<\\/script>";</script>\n</main>');
		expect([...page.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1])).toEqual(['../../menu.js']);
	});

	test('sakýti, a verb without a frame, has no builder page', () => {
		expect(files().has('sakiniai/sakyti.html')).toBe(false);
	});

	test('a sentence that cannot be composed fails the build and names the verb', () => {
		const broken = JSON.parse(JSON.stringify(fileOf('verb/eiti'))) as SentenceFile;
		for (const lemma of Object.values(broken.lemmas)) for (const path of Object.keys(lemma.cells)) if (path.startsWith('conjugation.')) delete lemma.cells[path];
		expect(() => planSite(realEntries(), { css, sentences: [broken] })).toThrow(/verb\/eiti/);
	});
});

describe('index of the builder pages', () => {
	test('lists the verbs with a frame in alphabetical order, each linking to its page', () => {
		const page = pageOf('sakiniai/index.html');
		expect(page).toContain('>Sakinių konstruktorius</h1>');
		const list = page.match(/<ul class="entries">(.*?)<\/ul>/s)![1];
		expect([...list.matchAll(/<li><a href="([^"]+)">([^<]+)<\/a><\/li>/g)].map((m) => [m[1], m[2]])).toEqual([
			['../sakiniai/eiti.html', 'eĩti'],
			['../sakiniai/gyventi.html', 'gyvénti'],
			['../sakiniai/pereiti.html', 'pereĩti'],
			['../sakiniai/sedeti.html', 'sėdė́ti'],
			['../sakiniai/vaziuoti.html', 'važiúoti']
		]);
	});

	test('the home page gets its address', () => {
		expect(homeIndex({ entries: realEntries(), classification: NO_CLASSIFICATION, sentences: [fileOf('verb/eiti')] }, 'zodynas/').buildersPath).toBe('zodynas/sakiniai/index.html');
	});

	test('a site without sentence files has no builder pages, and the home page gets no address', () => {
		const plain = planSite(realEntries(), { css });
		expect([...plain.keys()].filter((path) => path.startsWith('sakiniai/'))).toEqual([]);
		expect(homeIndex({ entries: realEntries(), classification: NO_CLASSIFICATION, sentences: [] }, 'zodynas/').buildersPath).toBeUndefined();
	});
});

describe('link from a verb page to its builder page', () => {
	test('the section Vartojimas of važiúoti ends with a link to ../sakiniai/vaziuoti.html', () => {
		const page = pageOf('verb/vaziuoti.html');
		const start = page.indexOf('>Vartojimas</h2>');
		const end = page.indexOf('</section>', start);
		expect(page.slice(start, end).trimEnd()).toMatch(/<p><a href="\.\.\/sakiniai\/vaziuoti\.html">Sakinių konstruktorius<\/a><\/p>$/);
	});

	test('a verb without a builder page has no such link', () => {
		expect(pageOf('verb/sakyti.html')).not.toContain('sakiniai/');
	});
});

describe('the builder script', () => {
	test('takes the engine from sentence/ of the dictionary release it is given', () => {
		const release = tempDir('website-sentence-');
		cpSync(join(realDictionary(), 'sentence'), join(release, 'sentence'), { recursive: true });
		expect(builderScript(release).code.length).toBeGreaterThan(1000);
		rmSync(join(release, 'sentence'), { recursive: true });
		expect(() => builderScript(release)).toThrow();
	});
});
