import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import type { Classification } from '../../html/dictionary/categories';
import type { Entry } from '../../html/dictionary/data';
import { readReleases } from '../../html/dictionary/release';

/** Hand-written releases with the usage fields the real release does not have yet; they borrow its schema. */
export const FIXTURE = resolve(__dirname, 'fixtures/release');

/**
 * The real releases: `make public-build` writes them in the monorepo, and the public website
 * repository checks them out into data/. SITE_DICTIONARY and SITE_CATEGORIES override both.
 */
function releaseDir(name: 'lt-dictionary' | 'lt-categories', variable: string): string {
	const candidates = [process.env[variable], resolve(__dirname, '../../../.tmp/public', name), resolve(__dirname, '../../data', name)];
	const found = candidates.find((dir): dir is string => !!dir && existsSync(dir));
	if (!found) throw new Error(`No ${name} release: run make public-build, or set ${variable}`);
	return found;
}

export const realDictionary = () => releaseDir('lt-dictionary', 'SITE_DICTIONARY');
export const realCategories = () => releaseDir('lt-categories', 'SITE_CATEGORIES');

const dirs: string[] = [];

export function tempDir(prefix = 'website-'): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	dirs.push(dir);
	return dir;
}

export function cleanUp(): void {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/** A copy of the fixture releases, with the real release's schema and `edits` applied to their files. */
export function fixtureRelease(edits: Record<string, (json: any) => any> = {}): { dictionary: string; categories: string } {
	const root = tempDir('website-release-');
	cpSync(FIXTURE, root, { recursive: true });
	cpSync(join(realDictionary(), 'schema'), join(root, 'lt-dictionary/schema'), { recursive: true });
	for (const [file, edit] of Object.entries(edits)) {
		const path = join(root, file);
		writeFileSync(path, JSON.stringify(edit(JSON.parse(readFileSync(path, 'utf8')))));
	}
	return { dictionary: join(root, 'lt-dictionary'), categories: join(root, 'lt-categories') };
}

export function readFixture(edits: Record<string, (json: any) => any> = {}): { entries: Entry[]; classification: Classification } {
	const { dictionary, categories } = fixtureRelease(edits);
	return readReleases(dictionary, categories);
}

let real: { entries: Entry[]; classification: Classification } | undefined;

function readReal() {
	return (real ??= readReleases(realDictionary(), realCategories()));
}

/** Every entry of the real dictionary release, read once per test file. */
export function realEntries(): Entry[] {
	return readReal().entries;
}

export function realClassification(): Classification {
	return readReal().classification;
}

export const css = 'body{margin:0}';
