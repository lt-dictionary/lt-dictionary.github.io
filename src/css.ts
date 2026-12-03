import { readFileSync } from 'node:fs';

import browserslist from 'browserslist';
import { browserslistToTargets, transform } from 'lightningcss';

/** The stylesheet, prefixed and lowered for the browsers `website/package.json` declares, and minified. */
export function buildCss(source: string, packageDir: string): string {
	const targets = browserslistToTargets(browserslist(undefined, { path: packageDir }));
	const { code } = transform({ filename: 'site.css', code: readFileSync(source), minify: true, targets });
	return code.toString();
}
