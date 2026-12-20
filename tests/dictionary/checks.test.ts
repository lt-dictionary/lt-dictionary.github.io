import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

import { extractInlineScripts, overBudget } from '../../checks/budgets';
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

describe('inline scripts', () => {
	test('writes each distinct inline script out once, module or classic, for the language level check', () => {
		const dir = site({
			'a.html': '<script type="module">let a = 1;</script><script>var b = 2;</script>',
			'b.html': '<script type="module">let a = 1;</script><script type="application/json" id="d">{}</script><script type="module" src="x.js"></script>'
		});
		const out = tempDir('website-inline-');
		expect(extractInlineScripts(dir, out)).toBe(2);
		expect(readdirSync(out).sort().map((name) => readFileSync(join(out, name), 'utf8'))).toEqual(['let a = 1;', 'var b = 2;']);
	});

	test('writes out the scripts of a built builder page: the colour scheme script and the builder’s classic script', () => {
		const page = '<head><script>try{}catch(e){}</script>\n<script type="module" src="../../menu.js"></script><script type="application/json" id="duomenys">{"a":1}</script></head><div id="konstruktorius"></div><script>(()=>{})();</script>';
		const out = tempDir('website-inline-');
		expect(extractInlineScripts(site({ 'sakiniai/v.html': page }), out)).toBe(2);
	});
});

describe('search index budget', () => {
	test('fails an incompressible index over 150 KB with gzip, naming the file and its size', () => {
		const dir = site({ 'zodynas/paieska.json': incompressible(151 * 1024) });
		expect(overBudget(dir)).toEqual([expect.stringMatching(/^zodynas\/paieska\.json: 1\d\d\.\d KB with gzip, over 150\.0 KB$/)]);
	});

	test('does not weigh pages, stylesheets or scripts: a heavy page passes', () => {
		const dir = site({ 'verb/heavy.html': `<p>${incompressible(40 * 1024)}</p>`, 'app.js': incompressible(22 * 1024), 'site.css': `/*${incompressible(24 * 1024)}*/` });
		expect(overBudget(dir)).toEqual([]);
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
