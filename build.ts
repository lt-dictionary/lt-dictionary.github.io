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

import { buildSync } from 'esbuild';

import { linksOf, readReleases } from './app/releases';
import { planPractice } from './app/site';
import { categoryPath, type Classification, published } from './html/dictionary/categories';
import { homeIndex } from './html/dictionary/home-index';
import { readCases, readConjugation, readDiminutives, readReleases as readDictionary, readSentences } from './html/dictionary/release';
import { planSite } from './html/dictionary/site';
import { planPortal, rootPath } from './html/portal/site';
import { type Asset, asset, buildCss, SITE_DIR } from './shared/assets';
import { ICON_PATHS } from './shared/favicon';
import { buildFonts, type FontFiles, fontNotice, servedFaces } from './shared/font-files';
import { LICENSES_PATH, licensesText, type ThirdParty } from './shared/licenses';
import { LOGO_PATH, type MenuTopic, MENU_SCRIPT_PATH } from './shared/menu';
import { versionAssets } from './shared/versions';
import { megabytes, type SiteFiles, writeSite } from './shared/write';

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

/** A browser script in ECMAScript 2017, as a module or as a classic script (`iife`); `dictionaryDir` gives `lt-sentence` from `sentence/` of that release. */
export function buildScript(entry: string, dictionaryDir?: string, format: 'esm' | 'iife' = 'esm'): Asset {
	const result = buildSync({
		entryPoints: [join(SITE_DIR, entry)],
		alias: dictionaryDir ? { 'lt-sentence': join(dictionaryDir, 'sentence/index.ts') } : {},
		bundle: true,
		format,
		target: 'es2017',
		minify: true,
		jsx: 'automatic',
		jsxImportSource: 'preact',
		loader: { '.svg': 'text' },
		write: false,
		metafile: true,
		logLevel: 'warning'
	});
	// write: false always returns the output in memory.
	const [output] = Object.values(result.metafile!.outputs);
	return asset(
		result.outputFiles![0].text,
		Object.keys(output.inputs).filter((path) => output.inputs[path].bytesInOutput > 0)
	);
}

/**
 * The builder pages' script, with the same engine as the pages, so pages and script compose alike.
 * A classic script, because the page runs it where it stands, before the footer is parsed: run later, it
 * adds the controls after the first paint and shifts the footer down past Lighthouse's limit of 0.1.
 */
export const builderScript = (dictionaryDir: string) => buildScript('html/dictionary/builder/script.ts', dictionaryDir, 'iife');

export type SiteSources = { dictionary: string; categories: string; releases: string; fonts: FontFiles; baseUrl?: string };

/** Every file of the whole site, path to content, with every page's stylesheets, scripts and fonts referenced with their version. */
export function planWholeSite({ dictionary, categories, releases: releasesDir, fonts, baseUrl }: SiteSources): SiteFiles {
	const base = baseUrl?.replace(/\/?$/, '/');
	const files: SiteFiles = new Map();
	const add = (prefix: string, part: Map<string, string>) => {
		for (const [path, content] of part) files.set(prefix + path, content);
	};

	const packages: ThirdParty[] = [fontNotice()];
	const codeOf = (built: Asset) => {
		packages.push(...built.packages);
		return built.code;
	};

	const { entries, classification } = readDictionary(dictionary, categories);
	const sentences = readSentences(dictionary);
	const cases = readCases(dictionary);
	const conjugation = readConjugation(dictionary);
	const diminutives = readDiminutives(dictionary);
	const topics = menuTopics(classification);

	add(
		'',
		planPortal({
			topics,
			index: homeIndex({ entries, classification, sentences, cases, conjugation, diminutives }, DICTIONARY_DIR),
			css: codeOf(buildCss('portal.css', 'controls.scss', servedFaces(fonts, ''))),
			notFoundCss: codeOf(buildCss('portal.css', 'controls.scss', servedFaces(fonts, rootPath(base)))),
			script: codeOf(buildScript('html/portal/search.ts')),
			sessionsScript: codeOf(buildScript('html/portal/sessions.ts', undefined, 'iife')),
			baseUrl: base
		})
	);

	add(
		DICTIONARY_DIR,
		planSite(entries, {
			css: codeOf(buildCss('dictionary.css', 'controls.scss', servedFaces(fonts, '../'))),
			baseUrl: base && base + DICTIONARY_DIR,
			classification,
			topics,
			sentences,
			builderScript: sentences.length ? codeOf(builderScript(dictionary)) : undefined,
			deckScript: codeOf(buildScript('html/dictionary/deck/script.ts')),
			cases,
			conjugation,
			diminutives,
			diminutivesScript: codeOf(buildScript('html/dictionary/diminutives/script.ts')),
			casesScript: codeOf(buildScript('html/dictionary/cases/tooltip.ts')),
			examplesScript: codeOf(buildScript('html/dictionary/examples/script.ts', dictionary))
		})
	);

	const releases = readReleases(releasesDir);
	add(
		PRACTICE_DIR,
		planPractice({
			css: codeOf(buildCss('practice.css', 'controls.scss', servedFaces(fonts, '../'))),
			startScript: codeOf(buildScript('app/start.ts')),
			script: codeOf(buildScript('app/sentences/main.ts', dictionary)),
			deckScript: codeOf(buildScript('app/decks/main.tsx', dictionary)),
			releases,
			links: linksOf(releases, dictionary),
			topics,
			baseUrl: base && base + PRACTICE_DIR
		})
	);
	files.set(LOGO_PATH, readFileSync(join(SITE_DIR, 'shared/logo.svg'), 'utf8'));
	for (const path of ICON_PATHS) files.set(path, readFileSync(join(SITE_DIR, 'shared/favicon', path)));
	for (const [path, content] of fonts) files.set(path, content);
	files.set(MENU_SCRIPT_PATH, codeOf(buildScript('shared/menu-script.ts')));
	files.set(LICENSES_PATH, licensesText(packages));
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
		const files = planWholeSite({ dictionary: resolve(dictionaryArg), categories: resolve(categoriesArg), releases: resolve(releasesArg), fonts: await buildFonts(), baseUrl });
		const result = writeSite(files, out);
		console.log(`Wrote ${relative(process.cwd(), out)}: ${result.files} files, ${megabytes(result.bytes)}`);
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	}
}
