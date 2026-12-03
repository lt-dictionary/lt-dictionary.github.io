import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

import { overBudget } from '../checks/budgets';
import { cleanUp, tempDir } from './helpers';

afterEach(cleanUp);

const ES_CHECK = resolve(__dirname, '../../node_modules/.bin/es-check');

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
