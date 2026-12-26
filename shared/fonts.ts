/**
 * The site's font, Noto Sans in two weights. It gives a letter the same width with a stress mark as
 * without, so switching the marks moves no text; many system fonts do not. `font-files.ts` cuts the files.
 */
export const FONT_FAMILY = 'Noto Sans';

export const FONT_WEIGHTS = [400, 700] as const;

type Script = {
	name: string;
	/** The characters of the file, as `unicode-range` writes them. Whole blocks, so that a new word needs no new file. */
	range: string;
	/** Whether every page shows the script, so that its files are fetched before the stylesheet asks for them. */
	everywhere: boolean;
};

/**
 * No character may be in two scripts. Browsers draw a letter and its marks from one file only, and a mark
 * listed under Cyrillic too would make them fetch that file for a Lithuanian word.
 */
export const FONT_SCRIPTS: Script[] = [
	{
		name: 'latin',
		range: 'U+20-7E, U+A0-17F, U+2BC, U+300-301, U+303-304, U+307, U+30C, U+323, U+328, U+1E00-1EFF, U+2010-2015, U+2018-201F, U+2022, U+2026, U+2032, U+2039-203A, U+20AC, U+2212',
		everywhere: true
	},
	{ name: 'cyrillic', range: 'U+400-45F, U+490-491', everywhere: false }
];

/** The path of a font file from the site's root. */
export const fontPath = (script: string, weight: number) => `fonts/noto-sans-${script}-${weight}.woff2`;

/**
 * The elements of a page's head that fetch the font early. `root` leads from the page to the site's root,
 * as in `menuHead`. A font is fetched without credentials, so without `crossorigin` the browser would
 * fetch it a second time for the stylesheet.
 */
export function fontLinks(root: string): string {
	return FONT_SCRIPTS.filter(({ everywhere }) => everywhere)
		.flatMap(({ name }) => FONT_WEIGHTS.map((weight) => `<link rel="preload" href="${root}${fontPath(name, weight)}" as="font" type="font/woff2" crossorigin>`))
		.join('\n');
}

/** The stylesheet rules that declare the font; `address` gives the address of a file by its path. */
export function fontFaces(address: (path: string) => string): string {
	return FONT_SCRIPTS.flatMap(({ name, range }) =>
		FONT_WEIGHTS.map(
			(weight) => `@font-face {
	font-family: '${FONT_FAMILY}';
	font-weight: ${weight};
	font-display: swap;
	src: url('${address(fontPath(name, weight))}') format('woff2');
	unicode-range: ${range};
}`
		)
	).join('\n');
}
