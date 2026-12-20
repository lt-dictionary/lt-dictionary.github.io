import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

import { extractInlineModules, overBudget } from '../../checks/budgets';
import { planSite } from '../../html/dictionary/site';
import { cleanUp, css, realEntries, tempDir } from './helpers';

afterEach(cleanUp);

const ES_CHECK = resolve(__dirname, '../../../node_modules/.bin/es-check');

function site(files: Record<string, string>): string {
	const dir = tempDir('website-check-');
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(join(dir, path, '..'), { recursive: true });
		writeFileSync(join(dir, path), content);
	}
	return dir;
}

/** Random text compresses badly, so its gzip size stays close to its length. */
const incompressible = (bytes: number) => randomBytes(bytes).toString('base64');

describe('page weight budget', () => {
	test('passes small pages', () => {
		const dir = site({ 'site.css': 'body{margin:0}', 'adjective/aiskus.html': '<link rel="stylesheet" href="../site.css"><p>áiškus</p>' });
		expect(overBudget(dir)).toEqual([]);
	});

	test('fails a page over 30 KB with gzip', () => {
		const dir = site({ 'verb/heavy.html': `<p>${incompressible(40 * 1024)}</p>` });
		expect(overBudget(dir)).toEqual([expect.stringMatching(/^verb\/heavy\.html: .* over 30\.0 KB$/)]);
	});

	test('counts the stylesheet a page links into its weight, and fails a stylesheet over 10 KB', () => {
		const dir = site({ 'site.css': `/*${incompressible(24 * 1024)}*/`, 'noun/x.html': `<link rel="stylesheet" href="../site.css"><p>${incompressible(8 * 1024)}</p>` });
		const problems = overBudget(dir);
		expect(problems.some((p) => p.startsWith('site.css:'))).toBe(true);
		expect(problems.some((p) => p.startsWith('noun/x.html:') && p.includes('with its stylesheet'))).toBe(true);
	});

	test('fails a page loading more than 20 KB of scripts', () => {
		const dir = site({ 'app.js': incompressible(22 * 1024), 'index.html': '<script type="module" src="app.js"></script>' });
		expect(overBudget(dir).some((p) => p.includes('of scripts'))).toBe(true);
	});

	test('weighs a page whose script loads one view script per view, the loader with each view script on its own', () => {
		const page = '<script type="module" src="start.js" data-view-sentences="small.js" data-view-decks="big.js"></script>';
		const dir = site({ 'practice/start.js': incompressible(4 * 1024), 'practice/small.js': incompressible(8 * 1024), 'practice/big.js': incompressible(17 * 1024), 'practice/index.html': page });
		expect(overBudget(dir)).toEqual([expect.stringMatching(/^practice\/index\.html \(practice\/big\.js\): .* of scripts, over 20\.0 KB$/)]);
	});

	test('counts an inline module script among the scripts of its page', () => {
		const dir = site({ 'sakiniai/x.html': `<script type="module">${incompressible(22 * 1024)}</script>` });
		expect(overBudget(dir).some((p) => p.startsWith('sakiniai/x.html:') && p.includes('of scripts'))).toBe(true);
	});

	test('writes each distinct inline module script out once, for the language level check', () => {
		const dir = site({ 'a.html': '<script type="module">let a = 1;</script>', 'b.html': '<script type="module">let a = 1;</script><script type="application/json">{}</script>' });
		const out = tempDir('website-inline-');
		expect(extractInlineModules(dir, out)).toBe(1);
		expect(readdirSync(out).map((name) => readFileSync(join(out, name), 'utf8'))).toEqual(['let a = 1;']);
	});
});

describe('search index budget', () => {
	test('fails an incompressible index over 150 KB with gzip, naming the file and its size', () => {
		const dir = site({ 'zodynas/paieska.json': incompressible(151 * 1024) });
		expect(overBudget(dir)).toEqual([expect.stringMatching(/^zodynas\/paieska\.json: 1\d\d\.\d KB with gzip, over 150\.0 KB$/)]);
	});

	test('passes the index of the current release', () => {
		const index = planSite(realEntries(), { css }).get('paieska.json')!;
		expect(overBudget(site({ 'zodynas/paieska.json': index }))).toEqual([]);
	});
});

describe('script language level', () => {
	const esCheck = (dir: string) =>
		spawnSync(ES_CHECK, ['es2017', `${dir}/**/*.js`, '--module', '--checkFeatures', '--looseGlobMatching'], { encoding: 'utf8' });

	test('passes a site with no scripts', () => {
		expect(esCheck(site({ 'index.html': '<p>x</p>' })).status).toBe(0);
	});

	test('passes ECMAScript 2017', () => {
		expect(esCheck(site({ 'app.js': 'export async function f(a) { return Object.entries(await a); }' })).status).toBe(0);
	});

	test('fails optional chaining, which is ECMAScript 2020', () => {
		const result = esCheck(site({ 'app.js': 'export const f = (a) => a?.b;' }));
		expect(result.status).not.toBe(0);
		expect(result.stdout + result.stderr).toContain('app.js');
	});
});
