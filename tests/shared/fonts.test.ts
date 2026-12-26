import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { charactersIn, charactersWithoutFont, servedCharacters } from '../../checks/characters';
import { buildFonts, charactersOf, fontNotice, servedFaces, wholeFont } from '../../shared/font-files';
import { FONT_SCRIPTS, fontLinks } from '../../shared/fonts';
import { assetVersion } from '../../shared/versions';
import { cleanUp, tempDir } from '../dictionary/helpers';

afterAll(cleanUp);

const fonts = await buildFonts();

describe("the site's font files", () => {
	test('are two weights of two scripts, small enough to fetch before the first paint', () => {
		expect([...fonts.keys()]).toEqual(['latin-400', 'cyrillic-400', 'latin-700', 'cyrillic-700'].map((name) => `fonts/noto-sans-${name}.woff2`));
		const size = (script: string) => [...fonts].filter(([path]) => path.includes(script)).reduce((sum, [, content]) => sum + content.length, 0);
		expect(size('latin')).toBeLessThan(45 * 1024);
		expect(size('cyrillic')).toBeLessThan(16 * 1024);
	});

	test('are the same bytes in every build', async () => {
		const again = await buildFonts();
		for (const [path, content] of fonts) expect(Buffer.from(content).equals(Buffer.from(again.get(path)!)), path).toBe(true);
	});

	test('hold every Lithuanian letter with its stress marks, and Russian', () => {
		const served = servedCharacters();
		const words = 'ąčęėįšųūž ĄČĘĖĮŠŲŪŽ ė́ ė̃ ų̃ ū́ ū̃ ą́ ą̃ į́ į̃ ę́ ę̃ r̃ l̃ m̃ ñ ẽ ĩ ỹ ũ ã õ à è ì ò ù „“ – … ясный, отчётливый';
		expect([...words].filter((char) => char !== ' ' && !served.has(char))).toEqual([]);
	});

	test('share no character, so that a Lithuanian word never asks for the Cyrillic files', () => {
		const all = FONT_SCRIPTS.flatMap(({ range }) => [...charactersOf(range)]);
		expect(new Set(all).size).toBe(all.length);
	});

	test('come with the licence of the font, not of the package around it', () => {
		const notice = fontNotice();
		expect(notice.license).toBe('OFL-1.1');
		expect(notice.text).toContain('Copyright 2022 The Noto Project Authors');
		expect(notice.text).toContain('SIL OPEN FONT LICENSE Version 1.1');
	});
});

test('the rules name each file with its version, and the links name the Latin files alone', () => {
	const css = servedFaces(fonts, '../');
	for (const [path, content] of fonts) expect(css).toContain(`url('../${path}?v=${assetVersion(content)}')`);
	expect([...fontLinks('../').matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(['../fonts/noto-sans-latin-400.woff2', '../fonts/noto-sans-latin-700.woff2']);
});

describe('the check of the characters', () => {
	test('reads which characters a font has', () => {
		const found = charactersIn(wholeFont(400));
		expect(['a', 'ė', '\u0303', 'я'].every((char) => found.has(char.codePointAt(0)!))).toBe(true);
		expect(['中', 'ა'].some((char) => found.has(char.codePointAt(0)!))).toBe(false);
	});

	test('names a character no font file holds and a page that has it', () => {
		const dir = tempDir('site-characters-');
		mkdirSync(join(dir, 'noun'));
		writeFileSync(join(dir, 'noun/gatve.html'), '<p lang="lt">gãtvė</p>\n<p lang="zh">街</p>');
		writeFileSync(join(dir, 'index.html'), '<p>gatvė</p>');
		expect(charactersWithoutFont(dir)).toEqual(['noun/gatve.html: 街 (U+8857)']);
	});
});
