/**
 * Fails when the search index of the built site is over its budget (`website/search-index`), and writes
 * the inline scripts out for the language level check. Pages are judged by their loading
 * budgets in `lighthouserc.cjs`, not by their size.
 *
 * Run with:  make site-check
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

import { SEARCH_INDEX_PATH } from '../html/dictionary/search-index';
import { DICTIONARY_PATH } from '../html/portal/site';
import { listFiles } from '../shared/write';

export const BUDGETS = {
	/** The portal fetches the whole index on the search field's first focus; past this it has to be split. */
	searchIndex: 150 * 1024
};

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

/** The size of the search index with gzip, or undefined when the site has none. */
export function searchIndexSize(dir: string): number | undefined {
	const file = join(dir, DICTIONARY_PATH + SEARCH_INDEX_PATH);
	return existsSync(file) ? gzipped(file) : undefined;
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export function overBudget(dir: string): string[] {
	const size = searchIndexSize(dir);
	return size !== undefined && size > BUDGETS.searchIndex ? [`${DICTIONARY_PATH + SEARCH_INDEX_PATH}: ${kb(size)} with gzip, over ${kb(BUDGETS.searchIndex)}`] : [];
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
	const size = searchIndexSize(dir);
	console.log(size === undefined ? 'No search index to weigh' : `Search index within budget at ${kb(size)} with gzip`);
}
