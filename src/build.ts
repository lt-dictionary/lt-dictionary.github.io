/**
 * Writes the portal: the home page of https://lt-dictionary.github.io/, next to the dictionary
 * website at zodynas/.
 *
 * Run with:  npm run build            (WEBSITE_BASE_URL gives the published address)
 * Directly:  node .tmp/build.mjs <output folder> [--base-url=https://...]
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import browserslist from 'browserslist';
import { buildSync } from 'esbuild';
import { browserslistToTargets, transform } from 'lightningcss';

import { planPortal } from './site';

const PACKAGE_DIR = resolve(import.meta.dirname, '..');

/** The stylesheet, prefixed and lowered for the browsers `package.json` declares, and minified. */
export function buildCss(source: string, packageDir: string): string {
	const targets = browserslistToTargets(browserslist(undefined, { path: packageDir }));
	return transform({ filename: 'site.css', code: readFileSync(source), minify: true, targets }).code.toString();
}

/** A script of the home page, the search or the session list, as one ECMAScript 2017 module. */
export function buildScript(entry: string): string {
	const result = buildSync({ entryPoints: [entry], bundle: true, format: 'esm', target: 'es2017', minify: true, write: false, logLevel: 'warning' });
	return result.outputFiles[0].text;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [outArg, ...flags] = process.argv.slice(2);
	if (!outArg) {
		console.error('Usage: build <output folder> [--base-url=https://...]');
		process.exit(1);
	}
	const baseUrl = flags.find((flag) => flag.startsWith('--base-url='))?.slice('--base-url='.length) || process.env.WEBSITE_BASE_URL || undefined;
	const out = resolve(outArg);
	const files = planPortal({
		css: buildCss(join(PACKAGE_DIR, 'styles/site.css'), PACKAGE_DIR),
		script: buildScript(join(PACKAGE_DIR, 'src/search.ts')),
		sessionsScript: buildScript(join(PACKAGE_DIR, 'src/sessions.ts')),
		baseUrl
	});
	rmSync(out, { recursive: true, force: true });
	for (const [path, content] of files) {
		mkdirSync(dirname(join(out, path)), { recursive: true });
		writeFileSync(join(out, path), content);
	}
	console.log(`Wrote ${relative(process.cwd(), out)}, ${files.size} files`);
}
