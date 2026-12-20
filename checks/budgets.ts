/**
 * Fails when a built page of the site is over the weight budgets of `website/browser-support`, which
 * the portal and the practice app share with the dictionary website.
 *
 * Run with:  make site-check
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

import { SEARCH_INDEX_PATH } from '../html/dictionary/search-index';
import { DICTIONARY_PATH } from '../html/portal/site';
import { listFiles } from '../shared/write';

export const BUDGETS = {
	page: 30 * 1024,
	stylesheet: 10 * 1024,
	scripts: 20 * 1024,
	/** The portal fetches the whole index on the search field's first focus; past this it has to be split. */
	searchIndex: 150 * 1024
};

export type PageWeight = { path: string; total: number; scripts: number };

const gzipped = (file: string) => gzipSync(readFileSync(file), { level: 9 }).length;
const gzippedText = (text: string) => gzipSync(Buffer.from(text), { level: 9 }).length;

/** The bodies of a page's inline module scripts, which count among its scripts. */
export function inlineModules(content: string): string[] {
	return [...content.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
}

/** Site paths a page loads, resolved from its relative references. */
function references(dir: string, path: string, pattern: RegExp): string[] {
	const content = readFileSync(join(dir, path), 'utf8');
	return [...content.matchAll(pattern)].map((m) => relative(dir, normalize(join(dir, dirname(path), decodeURIComponent(m[1])))));
}

export function weigh(dir: string): { pages: PageWeight[]; stylesheets: { path: string; size: number }[] } {
	const files = listFiles(dir);
	const stylesheets = files.filter((path) => path.endsWith('.css')).map((path) => ({ path, size: gzipped(join(dir, path)) }));
	const pages = files
		.filter((path) => path.endsWith('.html'))
		.flatMap((path) => {
			const css = references(dir, path, /<link rel="stylesheet" href="([^"]+)">/g);
			const js = references(dir, path, /<script[^>]*\ssrc="([^"]+)"/g);
			const inline = inlineModules(readFileSync(join(dir, path), 'utf8'));
			const scripts = js.reduce((sum, file) => sum + gzipped(join(dir, file)), 0) + inline.reduce((sum, body) => sum + gzippedText(body), 0);
			const total = gzipped(join(dir, path)) + css.reduce((sum, file) => sum + gzipped(join(dir, file)), 0) + scripts;
			const views = references(dir, path, /\sdata-view-[a-z]+="([^"]+)"/g);
			if (!views.length) return [{ path, total, scripts }];
			// The page's script loads one view's script, chosen by the address: each view is weighed on its own.
			return views.map((view) => {
				const size = gzipped(join(dir, view));
				return { path: `${path} (${view})`, total: total + size, scripts: scripts + size };
			});
		});
	return { pages, stylesheets };
}

export function overBudget(dir: string): string[] {
	const { pages, stylesheets } = weigh(dir);
	const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
	return [
		...stylesheets.filter((s) => s.size > BUDGETS.stylesheet).map((s) => `${s.path}: ${kb(s.size)} with gzip, over ${kb(BUDGETS.stylesheet)}`),
		...pages.filter((p) => p.total > BUDGETS.page).map((p) => `${p.path}: ${kb(p.total)} with its stylesheet and scripts, over ${kb(BUDGETS.page)}`),
		...pages.filter((p) => p.scripts > BUDGETS.scripts).map((p) => `${p.path}: ${kb(p.scripts)} of scripts, over ${kb(BUDGETS.scripts)}`),
		...searchIndexProblems(dir, kb)
	];
}

function searchIndexProblems(dir: string, kb: (bytes: number) => string): string[] {
	const path = DICTIONARY_PATH + SEARCH_INDEX_PATH;
	const file = join(dir, path);
	if (!existsSync(file)) return [];
	const size = gzipped(file);
	return size > BUDGETS.searchIndex ? [`${path}: ${kb(size)} with gzip, over ${kb(BUDGETS.searchIndex)}`] : [];
}

/** Writes each distinct inline module script of the site into [out] as a file, for the language level check. */
export function extractInlineModules(dir: string, out: string): number {
	rmSync(out, { recursive: true, force: true });
	mkdirSync(out, { recursive: true });
	const bodies = new Set<string>();
	for (const path of listFiles(dir).filter((p) => p.endsWith('.html'))) for (const body of inlineModules(readFileSync(join(dir, path), 'utf8'))) bodies.add(body);
	[...bodies].forEach((body, index) => writeFileSync(join(out, `inline-${index + 1}.js`), body));
	return bodies.size;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [dir, inlineOut] = process.argv.slice(2);
	if (!dir) {
		console.error('Usage: budgets <built site folder> [folder for the inline module scripts]');
		process.exit(1);
	}
	if (inlineOut) extractInlineModules(dir, inlineOut);
	const problems = overBudget(dir);
	const heaviest = weigh(dir).pages.sort((a, b) => b.total - a.total)[0];
	if (problems.length) {
		console.error(`Over budget:\n${problems.map((p) => `  ${p}`).join('\n')}`);
		process.exit(1);
	}
	console.log(`Page weight within budget; heaviest is ${heaviest.path} at ${(heaviest.total / 1024).toFixed(1)} KB with gzip`);
}
