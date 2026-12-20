import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

import { type ReleaseList, writeReleases } from '../../app/scripts/releases';
import { tempDir } from './helpers';

// The node image has no git: the publication installs it, and these tests need it too.
const hasGit = spawnSync('git', ['--version']).status === 0;

const git = (dir: string, ...args: string[]) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

/** A dictionary release clone with two commits: release 2 changes the sentence file of važiuoti. */
function dictionaryClone() {
	const dir = tempDir('practice-dictionary-');
	git(dir, 'init', '--quiet');
	git(dir, 'config', 'user.email', 'test@example.invalid');
	git(dir, 'config', 'user.name', 'test');
	mkdirSync(join(dir, 'sentences/verb'), { recursive: true });
	writeFileSync(join(dir, 'sentences/verb/eiti.json'), '{"verb":"verb/eiti","first":true}\n');
	writeFileSync(join(dir, 'sentences/verb/vaziuoti.json'), '{"verb":"verb/vaziuoti","first":true}\n');
	writeFileSync(join(dir, 'README.md'), 'release\n');
	git(dir, 'add', '--all');
	git(dir, 'commit', '--quiet', '-m', 'first');
	const first = git(dir, 'rev-parse', 'HEAD');
	writeFileSync(join(dir, 'sentences/verb/vaziuoti.json'), '{"verb":"verb/vaziuoti","first":false}\n');
	git(dir, 'commit', '--quiet', '-am', 'second');
	const second = git(dir, 'rev-parse', 'HEAD');
	return { dir, first, second };
}

const list = (...commits: string[]): ReleaseList => ({
	dictionary: 'lt-dictionary/lt-dictionary',
	releases: commits.map((commit, i) => ({ name: String(i + 1), commit, sentences: 'tree', sentence: 'tree' }))
});

describe.skipIf(!hasGit)('writing the listed releases', () => {
	test('each release holds the sentence files of its own commit', () => {
		const { dir, first, second } = dictionaryClone();
		const out = tempDir();
		writeReleases(list(first, second), dir, out);
		expect(readdirSync(join(out, '1/verb')).sort()).toEqual(['eiti.json', 'vaziuoti.json']);
		expect(readFileSync(join(out, '1/verb/vaziuoti.json'), 'utf8')).toBe('{"verb":"verb/vaziuoti","first":true}\n');
		expect(readFileSync(join(out, '2/verb/vaziuoti.json'), 'utf8')).toBe('{"verb":"verb/vaziuoti","first":false}\n');
	});

	test('release 1 has the same files whether or not release 2 is listed', () => {
		const { dir, first, second } = dictionaryClone();
		const alone = tempDir();
		const both = tempDir();
		writeReleases(list(first), dir, alone);
		writeReleases(list(first, second), dir, both);
		for (const name of readdirSync(join(alone, '1/verb'))) expect(readFileSync(join(both, '1/verb', name), 'utf8')).toBe(readFileSync(join(alone, '1/verb', name), 'utf8'));
	});

	test('a commit the clone does not have fails with its release and commit', () => {
		const { dir, first } = dictionaryClone();
		const missing = 'f'.repeat(40);
		expect(() => writeReleases(list(first, missing), dir, tempDir())).toThrow(`Release 2: commit ${missing} of lt-dictionary/lt-dictionary cannot be read`);
	});
});
