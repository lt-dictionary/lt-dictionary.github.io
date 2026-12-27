/**
 * Fails when the search index of the built site (`website/search-index`) or the data of the diminutives
 * generator (`website/diminutives`) is over its budget, or a page references a stylesheet, script or
 * font without its version (`site/hosting`) or shows a character the site's font lacks
 * (`site/appearance`), and writes the inline scripts out for the language level check. Pages are judged
 * by their loading budgets in `lighthouserc.cjs`, not by their size.
 *
 * Run with:  make site-check
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

import { GENERATOR_DATA } from '../html/dictionary/diminutives/data';
import { SEARCH_INDEX_PATH } from '../html/dictionary/search-index';
import { DICTIONARY_PATH } from '../html/portal/site';
import { assetReferences, assetVersion, isAsset, resolveReference } from '../shared/versions';
import { listFiles } from '../shared/write';
import { charactersWithoutFont } from './characters';

/** The files a page fetches whole on the first focus of its field, with the most each may weigh with gzip; past it the file has to be split. */
export const BUDGETS: { name: string; path: string; limit: number }[] = [
	{ name: 'Search index', path: DICTIONARY_PATH + SEARCH_INDEX_PATH, limit: 150 * 1024 },
	{ name: 'Data of the diminutives generator', path: DICTIONARY_PATH + GENERATOR_DATA, limit: 100 * 1024 }
];

const gzipped = (file: string) => gzipSync(readFileSync(file), { level: 9 }).length;

/**
 * The bodies of a page's inline scripts, module or classic, which the language level check reads. Data
 * blocks (`type="application/json"`) are not code, and a script with `src` has no body.
 */
export function inlineScripts(content: string): string[] {
	return [...content.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)]
		.filter(([, attributes = '', body]) => body.trim() !== '' && !/\btype="application\/json"/.test(attributes))
		.map((m) => m[2]);
}

/** The files of BUDGETS that the site has, with their size with gzip. */
function weighed(dir: string) {
	return BUDGETS.filter(({ path }) => existsSync(join(dir, path))).map((budget) => ({ ...budget, size: gzipped(join(dir, budget.path)) }));
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export function overBudget(dir: string): string[] {
	return weighed(dir)
		.filter(({ size, limit }) => size > limit)
		.map(({ path, size, limit }) => `${path}: ${kb(size)} with gzip, over ${kb(limit)}`);
}

/** Writes each distinct inline script of the site into [out] as a file, for the language level check. */
export function extractInlineScripts(dir: string, out: string): number {
	rmSync(out, { recursive: true, force: true });
	mkdirSync(out, { recursive: true });
	const bodies = new Set<string>();
	for (const path of listFiles(dir).filter((p) => p.endsWith('.html'))) for (const body of inlineScripts(readFileSync(join(dir, path), 'utf8'))) bodies.add(body);
	[...bodies].forEach((body, index) => writeFileSync(join(out, `inline-${index + 1}.js`), body));
	return bodies.size;
}

/**
 * Each reference of a built page to a stylesheet, script or font of the site that lacks `?v=` with the hash of
 * the file it names, as `<page>: <reference> ...`. References to other origins and to other files are not checked.
 */
export function unversionedAssets(dir: string): string[] {
	const files = listFiles(dir);
	const versions = new Map(files.filter(isAsset).map((path) => [path, assetVersion(readFileSync(join(dir, path)))]));
	const problems: string[] = [];
	for (const page of files.filter((path) => path.endsWith('.html'))) {
		for (const value of assetReferences(readFileSync(join(dir, page), 'utf8'))) {
			const [path, query] = value.split(/(?=[?#])/);
			const target = resolveReference(page, path);
			const version = target === undefined ? undefined : versions.get(target);
			if (version === undefined || query === `?v=${version}`) continue;
			problems.push(query === undefined ? `${page}: ${value} has no version` : `${page}: ${value} does not carry ?v=${version}, the version of ${target}`);
		}
	}
	return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [dir, inlineOut] = process.argv.slice(2);
	if (!dir) {
		console.error('Usage: budgets <built site folder> [folder for the inline scripts]');
		process.exit(1);
	}
	if (inlineOut) extractInlineScripts(dir, inlineOut);
	const problems = overBudget(dir);
	if (problems.length) {
		console.error(`Over budget:\n${problems.map((p) => `  ${p}`).join('\n')}`);
		process.exit(1);
	}
	const unversioned = unversionedAssets(dir);
	if (unversioned.length) {
		console.error(`Stylesheets, scripts and fonts without their version:\n${unversioned.map((p) => `  ${p}`).join('\n')}`);
		process.exit(1);
	}
	console.log('Every stylesheet, script and font is referenced with its version');
	const characters = charactersWithoutFont(dir);
	if (characters.length) {
		console.error(`Characters that no font file holds:\n${characters.map((p) => `  ${p}`).join('\n')}`);
		process.exit(1);
	}
	console.log('Every character comes from the font of the site');
	for (const { name, size, limit } of weighed(dir)) console.log(`${name} within its budget of ${kb(limit)} at ${kb(size)} with gzip`);
}
