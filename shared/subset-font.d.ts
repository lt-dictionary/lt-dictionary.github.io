declare module 'subset-font' {
	type Options = { targetFormat?: 'sfnt' | 'truetype' | 'woff' | 'woff2'; noHinting?: boolean; keepFeatures?: string[]; preserveNameIds?: number[] };
	export default function subsetFont(font: Uint8Array, text: string, options?: Options): Promise<Uint8Array>;
}
