import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** GitHub Pages refuses sites over 1 GB; failing at 800 MB leaves time to act. */
export const SIZE_LIMIT = 800 * 1024 * 1024;

/** Every file of the site, path to content: text, or the bytes of a file that is not text. */
export type SiteFiles = Map<string, string | Uint8Array>;

export type WriteResult = { files: number; bytes: number };

/**
 * Writes the whole site next to `out` and swaps it in only when every file is written and the total
 * is under the limit, so a failed build leaves the last good site in place.
 */
export function writeSite(files: SiteFiles, out: string, sizeLimit = SIZE_LIMIT): WriteResult {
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
