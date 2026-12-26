/**
 * The files of the site's font, cut from the package that holds the whole font. The repository keeps no
 * copy of them: the font's licence asks for a notice, which only the built site carries.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import subsetFont from 'subset-font';

import { SITE_DIR } from './assets';
import { FONT_SCRIPTS, FONT_WEIGHTS, fontFaces, fontPath } from './fonts';
import { fontPackage, type ThirdParty } from './licenses';
import { assetVersion } from './versions';

/** Path from the site's root to content. */
export type FontFiles = Map<string, Uint8Array>;

const PACKAGE = '@expo-google-fonts/noto-sans';
const SOURCES: Record<(typeof FONT_WEIGHTS)[number], string> = { 400: '400Regular/NotoSans_400Regular.ttf', 700: '700Bold/NotoSans_700Bold.ttf' };

/** What the text needs of the font's rules: kerning, marks placed on letters and on marks, and the Lithuanian shapes. */
const FEATURES = ['kern', 'mark', 'mkmk', 'ccmp', 'locl'];

/** The entries with the copyright, the licence and its address. */
const NOTICE_NAMES = [0, 13, 14];

const packageDir = () => dirname(createRequire(join(SITE_DIR, 'package.json')).resolve(`${PACKAGE}/package.json`));

/** The whole font of one weight, as the package holds it. */
export const wholeFont = (weight: (typeof FONT_WEIGHTS)[number]) => readFileSync(join(packageDir(), SOURCES[weight]));

export const fontNotice = (): ThirdParty => fontPackage(packageDir(), 'LICENSE_FONT');

/** Every character of a `unicode-range`. */
export function charactersOf(range: string): string {
	return range
		.split(', ')
		.map((part) => {
			const [from, to = from] = part
				.slice('U+'.length)
				.split('-')
				.map((code) => parseInt(code, 16));
			return Array.from({ length: to - from + 1 }, (_, index) => String.fromCodePoint(from + index)).join('');
		})
		.join('');
}

export async function buildFonts(): Promise<FontFiles> {
	const files: FontFiles = new Map();
	for (const weight of FONT_WEIGHTS) {
		const whole = wholeFont(weight);
		for (const { name, range } of FONT_SCRIPTS) {
			files.set(fontPath(name, weight), await subsetFont(whole, charactersOf(range), { targetFormat: 'woff2', noHinting: true, keepFeatures: FEATURES, preserveNameIds: NOTICE_NAMES }));
		}
	}
	return files;
}

/** The font's rules for a stylesheet from which `root` leads to the site's root, each file with its version. */
export const servedFaces = (files: FontFiles, root: string) => fontFaces((path) => `${root}${path}?v=${assetVersion(files.get(path)!)}`);
