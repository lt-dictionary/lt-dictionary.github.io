import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { Entry } from './data';

import { beginning, compareEntries, compareText, firstLetter } from './alphabet';
import { categoryPath, type Classification, NO_CLASSIFICATION, published, schemePath } from './categories';
import { missingLabels } from './labels';
import { categoryPage, schemePage } from './pages/categories';
import { type CategoryLine, entryPage, entryPath } from './pages/entry';
import { beginningPage, beginningPath, indexPage, type Letter, LETTER_LIMIT, letterPage, letterPath, upper } from './pages/index';
import { notFoundPage } from './pages/not-found';
import { robotsTxt, sitemapFiles } from './sitemap';

export type { Entry } from './data';

/** GitHub Pages refuses sites over 1 GB; failing at 800 MB leaves time to act. */
export const SIZE_LIMIT = 800 * 1024 * 1024;

export function groupByLetter(entries: Entry[], limit = LETTER_LIMIT): Letter<Entry>[] {
	const byLetter = new Map<string, Entry[]>();
	for (const entry of [...entries].sort(compareEntries)) {
		const letter = firstLetter(entry.plain);
		byLetter.set(letter, [...(byLetter.get(letter) ?? []), entry]);
	}
	return [...byLetter.entries()]
		.sort(([a], [b]) => compareText(a, b))
		.map(([letter, list]) => {
			const result: Letter<Entry> = { letter, path: letterPath(letter), entries: list };
			if (list.length > limit) {
				const byBeginning = new Map<string, Entry[]>();
				for (const entry of list) {
					const text = beginning(entry.plain);
					byBeginning.set(text, [...(byBeginning.get(text) ?? []), entry]);
				}
				result.beginnings = [...byBeginning.entries()].map(([text, group]) => ({
					text,
					path: beginningPath(letter, text),
					entries: group
				}));
			}
			return result;
		});
}

export type SiteOptions = { css: string; baseUrl?: string; letterLimit?: number; sitemapLimit?: number; classification?: Classification };

/** Every file of the site, path to content. */
export function planSite(
	entries: Entry[],
	{ css, baseUrl, letterLimit, sitemapLimit, classification = NO_CLASSIFICATION }: SiteOptions
): Map<string, string> {
	const missing = missingLabels(entries);
	if (missing.length) throw new Error(`No English text for these label keys: ${missing.join(', ')}`);

	const files = new Map<string, string>();
	const letters = groupByLetter(entries, letterLimit);
	const shown = published(classification);
	const schemeById = new Map(shown.schemes.map((scheme) => [scheme.id, scheme]));
	const categoryById = new Map(shown.categories.map((category) => [category.id, category]));
	const linesOf = (display: Entry['display']): CategoryLine[] => {
		const lines: CategoryLine[] = [];
		for (const ref of display.categories ?? []) {
			const category = categoryById.get(ref.id);
			if (!category) continue;
			let line = lines.find((l) => l.scheme === ref.scheme);
			if (!line) lines.push((line = { scheme: ref.scheme, name: schemeById.get(ref.scheme)!.name, links: [] }));
			line.links.push({ text: category.name, path: categoryPath(category.scheme, category.id) });
		}
		return lines;
	};

	files.set('index.html', indexPage(letters, baseUrl, shown.schemes.map((scheme) => ({ text: scheme.name, path: schemePath(scheme.id) }))));
	files.set('404.html', notFoundPage(css, baseUrl));
	files.set('site.css', css);
	files.set('.nojekyll', '');
	files.set('robots.txt', robotsTxt(baseUrl));

	const titleOf = (entry: Entry) => `${entry.key.split('/')[0]} ${entry.plain}`;
	const titleCount = new Map<string, number>();
	for (const entry of entries) titleCount.set(titleOf(entry), (titleCount.get(titleOf(entry)) ?? 0) + 1);

	for (const letter of letters) {
		files.set(letter.path, letterPage(letter, baseUrl));
		const letterCrumb = { text: upper(letter.letter), path: letter.path };
		const groups = letter.beginnings ?? [{ text: '', path: letter.path, entries: letter.entries }];
		for (const group of groups) {
			if (letter.beginnings) files.set(group.path, beginningPage(letter, group, baseUrl));
			const listing = letter.beginnings ? [letterCrumb, { text: upper(group.text), path: group.path }] : [letterCrumb];
			for (const entry of group.entries) {
				const sharesTitle = titleCount.get(titleOf(entry))! > 1;
				files.set(entryPath(entry.key), entryPage({ key: entry.key, display: entry.display, listing, baseUrl, categories: linesOf(entry.display), sharesTitle }));
			}
		}
	}

	const displays = new Map(entries.map((entry) => [entry.key, entry.display]));
	for (const scheme of shown.schemes) {
		const categories = shown.categories.filter((category) => category.scheme === scheme.id);
		files.set(schemePath(scheme.id), schemePage(scheme, categories, baseUrl));
		for (const category of categories) files.set(categoryPath(scheme.id, category.id), categoryPage(category, scheme, displays, baseUrl));
	}

	if (baseUrl) {
		const pages = [...files.keys()].filter((path) => path.endsWith('.html') && path !== '404.html');
		for (const [path, content] of sitemapFiles(baseUrl, pages, sitemapLimit)) files.set(path, content);
	}
	return files;
}

export type WriteResult = { files: number; bytes: number };

/**
 * Writes the site next to `out` and swaps it in only when every file is written and the total
 * is under the limit, so a failed build leaves the last good site in place.
 */
export function writeSite(files: Map<string, string>, out: string, sizeLimit = SIZE_LIMIT): WriteResult {
	const staging = `${out}.staging`;
	const previous = `${out}.previous`;
	rmSync(staging, { recursive: true, force: true });
	rmSync(previous, { recursive: true, force: true });

	let bytes = 0;
	try {
		for (const [path, content] of files) {
			const target = join(staging, path);
			mkdirSync(dirname(target), { recursive: true });
			writeFileSync(target, content);
			bytes += Buffer.byteLength(content);
		}
		if (bytes > sizeLimit) {
			throw new Error(`The site is ${megabytes(bytes)}, over the ${megabytes(sizeLimit)} limit; ${out} was not touched`);
		}
	} catch (error) {
		rmSync(staging, { recursive: true, force: true });
		throw error;
	}

	if (existsSync(out)) renameSync(out, previous);
	renameSync(staging, out);
	rmSync(previous, { recursive: true, force: true });
	return { files: files.size, bytes };
}

export function megabytes(bytes: number): string {
	return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/** Files under `dir`, recursively, as paths relative to it. */
export function listFiles(dir: string, prefix = ''): string[] {
	return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((item) => {
		const path = prefix ? `${prefix}/${item.name}` : item.name;
		return item.isDirectory() ? listFiles(dir, path) : [path];
	});
}
