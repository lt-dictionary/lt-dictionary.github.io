import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll } from 'vitest';

/**
 * The real dictionary release: `make public-build` writes it in the monorepo, and the public
 * practice repository checks it out into data/. SITE_DICTIONARY overrides both.
 */
export function realDictionary(): string {
	const candidates = [process.env.SITE_DICTIONARY, resolve(__dirname, '../../../.tmp/public/lt-dictionary'), resolve(__dirname, '../../data/lt-dictionary')];
	const found = candidates.find((dir): dir is string => !!dir && existsSync(dir));
	if (!found) throw new Error('No lt-dictionary release: run make public-build, or set SITE_DICTIONARY');
	return found;
}

const dirs: string[] = [];

export function tempDir(prefix = 'practice-'): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	dirs.push(dir);
	return dir;
}

afterAll(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
