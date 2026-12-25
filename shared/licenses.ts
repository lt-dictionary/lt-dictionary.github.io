/**
 * The third-party packages whose code ends up in the site's scripts and stylesheets, and their notices.
 * The repository is under a licence of its own and holds no copy of them; the built site does.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const LICENSES_PATH = 'licenses.txt';

/** Licences that ask for nothing or only for their notice to be kept, which `licenses.txt` does. */
const ALLOWED = ['0BSD', 'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause'];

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

function readPackage(dir: string): ThirdParty {
	const { name, version, license } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { name: string; version: string; license?: unknown };
	if (typeof license !== 'string') throw new Error(`${name} ${version} states no licence, so its code cannot be on the site`);
	if (!ALLOWED.includes(license)) throw new Error(`${name} ${version} is under ${license}; the site may hold only code under ${ALLOWED.join(', ')}`);
	const file = readdirSync(dir).find((entry) => /^licen[cs]e(\.|$)/i.test(entry));
	if (!file) throw new Error(`${name} ${version} has no licence file to show on the site`);
	return { name, version, license, text: readFileSync(join(dir, file), 'utf8').trim() };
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
	return `Third-party code in the scripts and stylesheets of this site.\n\n${sections.join('\n----\n\n')}`;
}
