/**
 * The third-party packages whose code ends up in the site's scripts and stylesheets, or whose font it serves, and their notices.
 * The repository is under a licence of its own and holds no copy of them; the built site does.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const LICENSES_PATH = 'licenses.txt';

/** Licences that ask for nothing or only for their notice to be kept, which `licenses.txt` does. */
const ALLOWED = ['0BSD', 'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause'];

/** Asks the same of whoever passes the font on, and nothing of the pages that use it, so it is allowed for fonts and not for code. */
const FONT_LICENSE = 'OFL-1.1';

export type ThirdParty = { name: string; version: string; license: string; text: string };

const PACKAGE = /^(.*(?:^|[\\/])node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/;

/** The packages the files `paths` come from, by name. Throws on a licence the site may not carry. */
export function packagesOf(paths: string[], root = process.cwd()): ThirdParty[] {
	const dirs = new Set<string>();
	for (const path of paths) {
		const match = PACKAGE.exec(resolve(root, path));
		if (match) dirs.add(match[1]);
	}
	return [...dirs].map(readPackage).sort((a, b) => (a.name < b.name ? -1 : 1));
}

type Manifest = { name: string; version: string; license: string };

function readManifest(dir: string): Manifest {
	const { name, version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Omit<Manifest, 'license'> & { license?: unknown };
	if (typeof license !== 'string') throw new Error(`${name} ${version} states no licence, so it cannot be on the site`);
	return { name, version, license };
}

function readPackage(dir: string): ThirdParty {
	const { name, version, license } = readManifest(dir);
	if (!ALLOWED.includes(license)) throw new Error(`${name} ${version} is under ${license}; the site may hold only code under ${ALLOWED.join(', ')}`);
	const file = readdirSync(dir).find((entry) => /^licen[cs]e(\.|$)/i.test(entry));
	if (!file) throw new Error(`${name} ${version} has no licence file to show on the site`);
	return { name, version, license, text: readFileSync(join(dir, file), 'utf8').trim() };
}

/**
 * The package in `dir`, of which the site takes a font alone. Such a package may put its own scripts under
 * another licence (`MIT AND OFL-1.1`); `file` holds the font's.
 */
export function fontPackage(dir: string, file: string): ThirdParty {
	const { name, version, license } = readManifest(dir);
	if (!license.split(' AND ').includes(FONT_LICENSE)) throw new Error(`${name} ${version} is under ${license}; the site may hold only fonts under ${FONT_LICENSE}`);
	return { name, version, license: FONT_LICENSE, text: readFileSync(join(dir, file), 'utf8').trim() };
}

/** The comment a script or stylesheet that holds the packages' code begins with; `!` keeps it through minifying. */
export function notice(packages: ThirdParty[]): string {
	if (!packages.length) return '';
	return `/*! ${packages.map(({ name, version, license }) => `${name} ${version} (${license})`).join(', ')}, see /${LICENSES_PATH} */\n`;
}

/** `licenses.txt`: every package once, in the order of their names. */
export function licensesText(packages: ThirdParty[]): string {
	const byName = new Map(packages.map((item) => [`${item.name} ${item.version}`, item]));
	const sections = [...byName.keys()].sort().map((key) => `${key} (${byName.get(key)!.license})\n\n${byName.get(key)!.text}\n`);
	return `Third-party code in the scripts and stylesheets of this site, and its font.\n\n${sections.join('\n----\n\n')}`;
}
