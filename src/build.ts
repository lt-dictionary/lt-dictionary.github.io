/**
 * Writes the static website from the two public releases: the dictionary (lt-dictionary/lt-dictionary)
 * and the categories (lt-dictionary/lt-categories).
 *
 * Run with:  make website-build   (builds the releases first)
 * Directly:  node .tmp/build.mjs <dictionary folder> <categories folder> <output folder> [--base-url=https://...]
 */
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { buildCss } from './css';
import { readReleases } from './release';
import { megabytes, planSite, writeSite } from './site';

const PACKAGE_DIR = resolve(import.meta.dirname, '..');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [dictionaryArg, categoriesArg, outArg, ...flags] = process.argv.slice(2);
	if (!dictionaryArg || !categoriesArg || !outArg) {
		console.error('Usage: build <dictionary folder> <categories folder> <output folder> [--base-url=https://...]');
		process.exit(1);
	}
	const baseUrl = flags.find((flag) => flag.startsWith('--base-url='))?.slice('--base-url='.length) || process.env.WEBSITE_BASE_URL || undefined;
	try {
		const { entries, classification } = readReleases(resolve(dictionaryArg), resolve(categoriesArg));
		const css = buildCss(resolve(PACKAGE_DIR, 'styles/site.css'), PACKAGE_DIR);
		const out = resolve(outArg);
		const result = writeSite(planSite(entries, { css, baseUrl, classification }), out);
		console.log(`Wrote ${relative(process.cwd(), out)}`);
		console.log(`  ${entries.length} entries, ${result.files} files, ${megabytes(result.bytes)}`);
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exit(1);
	}
}
