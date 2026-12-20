/**
 * Writes every release of releases.json into a folder, from a clone of the dictionary release with
 * its history: `<out>/<name>/verb/<slug>.json` as the release's commit holds `sentences/verb/`.
 * A commit git cannot read fails the build with its release, since an old session link would
 * otherwise open other exercises.
 *
 * Run with:  npm run releases
 * Directly:  node .tmp/releases.mjs <releases.json> <dictionary release clone> <output folder>
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export type ReleaseList = { dictionary: string; releases: { name: string; commit: string; sentences: string; sentence: string }[] };

const SENTENCES = 'sentences/verb';

function git(dir: string, args: string[]): string {
	return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

export function writeReleases(list: ReleaseList, clone: string, out: string): string[] {
	rmSync(out, { recursive: true, force: true });
	return list.releases.map(({ name, commit }) => {
		let paths: string[];
		try {
			paths = git(clone, ['ls-tree', '--name-only', `${commit}:${SENTENCES}`]).split('\n').filter((path) => path.endsWith('.json'));
		} catch {
			throw new Error(`Release ${name}: commit ${commit} of ${list.dictionary} cannot be read, or holds no ${SENTENCES}/`);
		}
		if (!paths.length) throw new Error(`Release ${name}: commit ${commit} holds no sentence file`);
		mkdirSync(join(out, name, 'verb'), { recursive: true });
		for (const path of paths) writeFileSync(join(out, name, 'verb', path), git(clone, ['show', `${commit}:${SENTENCES}/${path}`]));
		return `${name}: ${paths.length} verbs from ${commit.slice(0, 12)}`;
	});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [listArg, cloneArg, outArg] = process.argv.slice(2);
	if (!listArg || !cloneArg || !outArg) {
		console.error('Usage: releases <releases.json> <dictionary release clone> <output folder>');
		process.exit(1);
	}
	const list = JSON.parse(readFileSync(resolve(listArg), 'utf8')) as ReleaseList;
	try {
		for (const line of writeReleases(list, resolve(cloneArg), resolve(outArg))) console.log(line);
	} catch (error) {
		console.error((error as Error).message);
		process.exit(1);
	}
}
