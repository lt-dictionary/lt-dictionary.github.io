/**
 * Fails when a built portal page is over the weight budgets it shares with the dictionary website.
 *
 * Run with:  npm run check:static
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGETS = { page: 30 * 1024, stylesheet: 10 * 1024, scripts: 20 * 1024 };

const gzipped = (file: string) => gzipSync(readFileSync(file), { level: 9 }).length;

function listFiles(dir: string, prefix = ''): string[] {
	return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((item) => {
		const path = prefix ? `${prefix}/${item.name}` : item.name;
		return item.isDirectory() ? listFiles(dir, path) : [path];
	});
}

function references(dir: string, path: string, pattern: RegExp): string[] {
	const content = readFileSync(join(dir, path), 'utf8');
	return [...content.matchAll(pattern)].map((m) => relative(dir, normalize(join(dir, dirname(path), decodeURIComponent(m[1])))));
}

export function overBudget(dir: string): string[] {
	const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
	const files = listFiles(dir);
	const problems: string[] = [];
	for (const path of files.filter((p) => p.endsWith('.css'))) {
		const size = gzipped(join(dir, path));
		if (size > BUDGETS.stylesheet) problems.push(`${path}: ${kb(size)} with gzip, over ${kb(BUDGETS.stylesheet)}`);
	}
	for (const path of files.filter((p) => p.endsWith('.html'))) {
		const css = references(dir, path, /<link rel="stylesheet" href="([^"]+)">/g);
		const js = references(dir, path, /<script[^>]*\ssrc="([^"]+)"/g);
		const scripts = js.reduce((sum, file) => sum + gzipped(join(dir, file)), 0);
		const total = gzipped(join(dir, path)) + css.reduce((sum, file) => sum + gzipped(join(dir, file)), 0) + scripts;
		if (total > BUDGETS.page) problems.push(`${path}: ${kb(total)} with its stylesheet and scripts, over ${kb(BUDGETS.page)}`);
		if (scripts > BUDGETS.scripts) problems.push(`${path}: ${kb(scripts)} of scripts, over ${kb(BUDGETS.scripts)}`);
	}
	return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const dir = process.argv[2];
	if (!dir) {
		console.error('Usage: budgets <built portal folder>');
		process.exit(1);
	}
	const problems = overBudget(dir);
	if (problems.length) {
		console.error(`Over budget:\n${problems.map((p) => `  ${p}`).join('\n')}`);
		process.exit(1);
	}
	console.log('Portal pages within the weight budgets');
}
