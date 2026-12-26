/** The site's stylesheets, compiled, and the notices of the third-party code that scripts and stylesheets hold. */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import browserslist from 'browserslist';
import { browserslistToTargets, bundle, transform } from 'lightningcss';
import { compile } from 'sass';

import { notice, packagesOf, type ThirdParty } from './licenses';

/** The code runs from site/shared/ under the tests and from site/.tmp/ in the bundles the npm scripts make. */
export const SITE_DIR = resolve(import.meta.dirname, '..');

/** A script or stylesheet as the site serves it, its notice included, and the packages whose code it holds. */
export type Asset = { code: string; packages: ThirdParty[] };

export const asset = (code: string, files: string[]): Asset => {
	const packages = packagesOf(files);
	return { code: notice(packages) + code, packages };
};

/** The folder packages are installed in: beside this package in the public repository, at the root of the monorepo here. */
const modulesDir = () => dirname(dirname(createRequire(join(SITE_DIR, 'package.json')).resolve('bootstrap/package.json')));

/**
 * A stylesheet of `styles/` with its imports inlined, prefixed and lowered for the browsers `package.json`
 * declares, and minified. The part of Bootstrap comes first, so that the site's rules win over it at equal
 * specificity: cascade layers, which would say so outright, are newer than the target browsers. `faces`
 * are the rules that declare the site's font, which differ by where the stylesheet is served.
 */
export function buildCss(name: string, bootstrapPart: string, faces: string): Asset {
	// Bootstrap 5 is written with Sass's @import and old colour functions, which Sass 1 only warns about.
	const bootstrap = compile(join(SITE_DIR, 'styles/bootstrap', bootstrapPart), { loadPaths: [modulesDir()], quietDeps: true, silenceDeprecations: ['import'] });
	const own = bundle({ filename: join(SITE_DIR, 'styles', name) }).code.toString();
	const targets = browserslistToTargets(browserslist(undefined, { path: SITE_DIR }));
	const { code } = transform({ filename: name, code: Buffer.from(`${faces}\n${bootstrap.css}\n${own}`), minify: true, targets });
	return asset(
		code.toString(),
		bootstrap.loadedUrls.map((url) => fileURLToPath(url))
	);
}
