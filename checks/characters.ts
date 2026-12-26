/** The characters the built site shows, against those its font files hold. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { charactersOf, wholeFont } from '../shared/font-files';
import { FONT_SCRIPTS, FONT_WEIGHTS } from '../shared/fonts';
import { listFiles } from '../shared/write';

/**
 * The characters of a TrueType font up to U+FFFF, from the table `cmap` in its format 4: segments of
 * codes, each with a shift to the glyph's number or a place in a list of numbers, where 0 is no glyph.
 */
export function charactersIn(font: Buffer): Set<number> {
	const tables = Array.from({ length: font.readUInt16BE(4) }, (_, index) => 12 + index * 16);
	const cmap = font.readUInt32BE(tables.find((at) => font.toString('latin1', at, at + 4) === 'cmap')! + 8);
	const subtables = Array.from({ length: font.readUInt16BE(cmap + 2) }, (_, index) => cmap + font.readUInt32BE(cmap + 4 + index * 8 + 4));
	const table = subtables.find((at) => font.readUInt16BE(at) === 4);
	if (table === undefined) throw new Error('The font has no character table of format 4');

	const size = font.readUInt16BE(table + 6);
	const [ends, starts, shifts, offsets] = [14, 16 + size, 16 + 2 * size, 16 + 3 * size].map((at) => table + at);
	const found = new Set<number>();
	for (let segment = 0; segment < size; segment += 2) {
		const start = font.readUInt16BE(starts + segment);
		const offset = font.readUInt16BE(offsets + segment);
		for (let code = start; code <= font.readUInt16BE(ends + segment) && code < 0xffff; code++) {
			const listed = offset && font.readUInt16BE(offsets + segment + offset + 2 * (code - start));
			const glyph = offset && !listed ? 0 : (listed || code) + font.readUInt16BE(shifts + segment);
			if (glyph % 0x10000) found.add(code);
		}
	}
	return found;
}

/** The characters that the site's font files of every weight hold. */
export function servedCharacters(): Set<string> {
	const fonts = FONT_WEIGHTS.map((weight) => charactersIn(wholeFont(weight)));
	return new Set(FONT_SCRIPTS.flatMap(({ range }) => [...charactersOf(range)]).filter((char) => fonts.every((font) => font.has(char.codePointAt(0)!))));
}

/**
 * Each character of the pages and of the data their scripts show that no font file holds, once, with the
 * first file that has it. Letters in scripts are the interface's own words, which the pages have too.
 */
export function charactersWithoutFont(dir: string, served = servedCharacters()): string[] {
	const missing = new Map<string, string>();
	for (const path of listFiles(dir).filter((file) => /\.(html|json)$/.test(file))) {
		for (const char of new Set(readFileSync(join(dir, path), 'utf8'))) if (!/\s/.test(char) && !served.has(char) && !missing.has(char)) missing.set(char, path);
	}
	return [...missing].map(([char, path]) => `${path}: ${char} (U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')})`);
}
