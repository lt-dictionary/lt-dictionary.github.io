import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { buildSync } from 'esbuild';

import { realDictionary } from './dictionary/helpers';

const SITE_DIR = resolve(__dirname, '..');
const scripts = (JSON.parse(readFileSync(resolve(SITE_DIR, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts;

/** Each esbuild bundle an npm script makes: its entry, externals and aliases, with the dictionary folder filled in. */
function bundles(): { script: string; entry: string; external: string[]; alias: Record<string, string> }[] {
	const result: { script: string; entry: string; external: string[]; alias: Record<string, string> }[] = [];
	for (const [script, command] of Object.entries(scripts)) {
		for (const part of command.split('&&').map((p) => p.trim())) {
			const words = part.replace(/\$\{SITE_DICTIONARY:-[^}]+\}/g, realDictionary()).split(/\s+/);
			if (words[0] !== 'esbuild' || !words.includes('--bundle')) continue;
			const external = words.filter((w) => w.startsWith('--external:')).map((w) => w.slice('--external:'.length));
			const alias = Object.fromEntries(
				words.filter((w) => w.startsWith('--alias:')).map((w) => w.slice('--alias:'.length).split('=') as [string, string])
			);
			result.push({ script, entry: words[1], external, alias });
		}
	}
	return result;
}

// The public repository lt-dictionary/lt-dictionary.github.io has no packages/ folder and no workspace
// link to lt-sentence: a bundle that reaches packages/ builds here and fails there.
describe('every esbuild bundle of the site takes lt-sentence from the dictionary release', () => {
	test('the package scripts bundle build.ts, budgets.ts, the kit page and releases.ts', () => {
		expect(bundles().map((b) => b.entry).sort()).toEqual(['app/scripts/releases.ts', 'build.ts', 'checks/budgets.ts', 'checks/kit/page.ts']);
	});

	test.each(bundles())('$script ($entry) reads no file under packages/', ({ entry, external, alias }) => {
		const result = buildSync({ absWorkingDir: SITE_DIR, entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', external, alias, metafile: true, write: false, logLevel: 'silent' });
		expect(Object.keys(result.metafile.inputs).filter((path) => /(^|\/)packages\//.test(path))).toEqual([]);
	});

	test('the practice script takes the engine from sentence/ of the release', () => {
		const result = buildSync({
			absWorkingDir: SITE_DIR,
			entryPoints: ['app/sentences/main.ts'],
			bundle: true,
			format: 'esm',
			alias: { 'lt-sentence': resolve(realDictionary(), 'sentence/index.ts') },
			metafile: true,
			write: false,
			logLevel: 'silent'
		});
		const inputs = Object.keys(result.metafile.inputs);
		expect(inputs.filter((path) => /(^|\/)packages\//.test(path))).toEqual([]);
		expect(inputs.some((path) => path.endsWith('sentence/session.ts'))).toBe(true);
	});
});
