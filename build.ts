/**
 * Writes the whole site: the portal at the root, the dictionary website in zodynas/ and the practice
 * app in practice/, from the public dictionary release (lt-dictionary/lt-dictionary), the public
 * categories release (lt-dictionary/lt-categories) and the practice releases `npm run releases` wrote.
 *
 * Run with:  make site-build
 * Directly:  node .tmp/build.mjs <dictionary folder> <categories folder> <practice releases folder> <output folder> [--base-url=https://...]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import browserslist from 'browserslist';
import { buildSync } from 'esbuild';
import { browserslistToTargets, bundle } from 'lightningcss';

import { linksOf, readReleases } from './app/releases';
import { planPractice } from './app/site';
import { categoryPath, type Classification, published } from './html/dictionary/categories';
import { readCases, readReleases as readDictionary, readSentences } from './html/dictionary/release';
import { planSite } from './html/dictionary/site';
import { planPortal } from './html/portal/site';
import { LOGO_PATH, type MenuTopic, MENU_SCRIPT_PATH } from './shared/menu';
import { versionAssets } from './shared/versions';
import { megabytes, writeSite } from './shared/write';

/** This file runs from site/ under the tests and from site/.tmp/ as the bundle `npm run build` makes. */
const SITE_DIR = [import.meta.dirname, resolve(import.meta.dirname, '..')].find((dir) => existsSync(join(dir, 'html')))!;

/** Where each part of the site is served, relative to the site's root. */
export const DICTIONARY_DIR = 'zodynas/';
export const PRACTICE_DIR = 'practice/';

/** The scheme whose categories the menu lists under Žodynas → Temos. */
const TOPIC_SCHEME = 'topic';

/** The published categories of the topic scheme, in their order, with paths relative to the site's root. */
export function menuTopics(classification: Classification): MenuTopic[] {
	return published(classification)
		.categories.filter((category) => category.scheme === TOPIC_SCHEME)
		.map((category) => ({ name: category.name, path: DICTIONARY_DIR + categoryPath(category.scheme, category.id) }));
}

/** A stylesheet of `styles/` with its imports inlined, prefixed and lowered for the browsers `package.json` declares, and minified. */
export function buildCss(name: string): string {
	const targets = browserslistToTargets(browserslist(undefined, { path: SITE_DIR }));
	return bundle({ filename: join(SITE_DIR, 'styles', name), minify: true, targets }).code.toString();
}

/** A browser script in ECMAScript 2017, as a module or as a classic script (`iife`); `dictionaryDir` gives `lt-sentence` from `sentence/` of that release. */
export function buildScript(entry: string, dictionaryDir?: string, format: 'esm' | 'iife' = 'esm'): string {
	const result = buildSync({
		entryPoints: [join(SITE_DIR, entry)],
		alias: dictionaryDir ? { 'lt-sentence': join(dictionaryDir, 'sentence/index.ts') } : {},
		bundle: true,
		format,
		target: 'es2017',
		minify: true,
		jsx: 'automatic',
		jsxImportSource: 'preact',
		write: false,
		logLevel: 'warning'
	});
	// write: false always returns the output in memory.
	return result.outputFiles![0].text;
}

/**
 * The builder pages' script, with the same engine as the pages, so pages and script compose alike.
 * A classic script, because the page runs it where it stands, before the footer is parsed: run later, it
 * adds the controls after the first paint and shifts the footer down past Lighthouse's limit of 0.1.
 */
export const builderScript = (dictionaryDir: string) => buildScript('html/dictionary/builder/script.ts', dictionaryDir, 'iife');

export type SiteSources = { dictionary: string; categories: string; releases: string; baseUrl?: string };

/** Every file of the whole site, path to content, with every page's stylesheets and scripts referenced with their version. */
export function planWholeSite({ dictionary, categories, releases: releasesDir, baseUrl }: SiteSources): Map<string, string> {
	const base = baseUrl?.replace(/\/?$/, '/');
	const files = new Map<string, string>();
	const add = (prefix: string, part: Map<string, string>) => {
		for (const [path, content] of part) files.set(prefix + path, content);
	};

	const { entries, classification } = readDictionary(dictionary, categories);
	const topics = menuTopics(classification);

	add(
		'',
		planPortal({
			topics,
			css: buildCss('portal.css'),
			script: buildScript('html/portal/search.ts'),
			sessionsScript: buildScript('html/portal/sessions.ts'),
			baseUrl: base
		})
	);

	const sentences = readSentences(dictionary);
	add(
		DICTIONARY_DIR,
		planSite(entries, {
			css: buildCss('dictionary.css'),
			baseUrl: base && base + DICTIONARY_DIR,
			classification,
			topics,
			sentences,
			builderScript: sentences.length ? builderScript(dictionary) : undefined,
			deckScript: buildScript('html/dictionary/deck/script.ts'),
			cases: readCases(dictionary),
			casesScript: buildScript('html/dictionary/cases/tooltip.ts'),
			examplesScript: buildScript('html/dictionary/examples/script.ts', dictionary)
		})
	);

	const releases = readReleases(releasesDir);
	add(
		PRACTICE_DIR,
		planPractice({
			css: buildCss('practice.css'),
			startScript: buildScript('app/start.ts'),
			script: buildScript('app/sentences/main.ts', dictionary),
			deckScript: buildScript('app/decks/main.tsx', dictionary),
			releases,
			links: linksOf(releases, dictionary),
			topics,
			baseUrl: base && base + PRACTICE_DIR
		})
	);
	files.set(LOGO_PATH, readFileSync(join(SITE_DIR, 'shared/logo.svg'), 'utf8'));
	files.set(MENU_SCRIPT_PATH, buildScript('shared/menu-script.ts'));
	return versionAssets(files);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [dictionaryArg, categoriesArg, releasesArg, outArg, ...flags] = process.argv.slice(2);
	if (!dictionaryArg || !categoriesArg || !releasesArg || !outArg) {
		console.error('Usage: build <dictionary folder> <categories folder> <practice releases folder> <output folder> [--base-url=https://...]');
		process.exit(1);
	}
	const baseUrl = flags.find((flag) => flag.startsWith('--base-url='))?.slice('--base-url='.length) || process.env.SITE_BASE_URL || undefined;
	try {
		const out = resolve(outArg);
		const files = planWholeSite({ dictionary: resolve(dictionaryArg), categories: resolve(categoriesArg), releases: resolve(releasesArg), baseUrl });
		const result = writeSite(files, out);
		console.log(`Wrote ${relative(process.cwd(), out)}: ${result.files} files, ${megabytes(result.bytes)}`);
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	}
}
