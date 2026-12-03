/**
 * Reads the two public releases: the dictionary (entries/, schema/) and the categories
 * (schemes/, categories/). Every entry file is validated against the dictionary release's own
 * schema, so a file the website cannot render fails the build with its name.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import Ajv2020 from 'ajv/dist/2020.js';

import { classify, type Classification } from './categories';
import type { Display, Entry, ReleaseCategory, ReleaseEntry, ReleaseScheme } from './data';

function jsonFiles(dir: string, prefix = ''): string[] {
	return readdirSync(join(dir, prefix))
		.sort()
		.flatMap((name) => {
			const path = prefix ? `${prefix}/${name}` : name;
			if (statSync(join(dir, path)).isDirectory()) return jsonFiles(dir, path);
			return path.endsWith('.json') ? [path] : [];
		});
}

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));

/** Fills the usage fields a release leaves out with empty values, so pages need not check for them. */
export function toEntry(entry: ReleaseEntry): Entry {
	const display: Display = {
		translations: {},
		senses: [],
		examples: [],
		phrases: [],
		collocations: [],
		synonyms: [],
		antonyms: [],
		unverified: false,
		...entry
	};
	return { key: entry.key, baseForm: entry.baseForm, plain: entry.plain, unverified: display.unverified, checked: entry.checked, display };
}

export function readDictionary(dir: string): Entry[] {
	const entriesDir = join(dir, 'entries');
	const schemaFile = join(dir, 'schema/entry.schema.json');
	if (!existsSync(entriesDir) || !existsSync(schemaFile)) throw new Error(`No dictionary release at ${dir}: it needs entries/ and schema/entry.schema.json`);
	const validate = new Ajv2020({ strict: true, allErrors: true }).compile(readJson(schemaFile) as object);
	const problems: string[] = [];
	const entries: Entry[] = [];
	for (const path of jsonFiles(entriesDir)) {
		const json = readJson(join(entriesDir, path));
		if (!validate(json)) {
			for (const error of validate.errors ?? []) problems.push(`entries/${path}${error.instancePath} ${error.message}`);
			continue;
		}
		const entry = json as ReleaseEntry;
		if (`${entry.key}.json` !== path) problems.push(`entries/${path} declares the key ${entry.key}`);
		else entries.push(toEntry(entry));
	}
	if (problems.length) throw new Error(`The dictionary release at ${dir} has files the website cannot read:\n${problems.map((p) => `  ${p}`).join('\n')}`);
	return entries;
}

export function readClassification(dir: string, entries: Entry[]): Classification {
	if (!existsSync(join(dir, 'schemes')) || !existsSync(join(dir, 'categories'))) throw new Error(`No categories release at ${dir}: it needs schemes/ and categories/`);
	const schemes = jsonFiles(join(dir, 'schemes')).map((path) => readJson(join(dir, 'schemes', path)) as ReleaseScheme);
	const categories = jsonFiles(join(dir, 'categories')).map((path) => readJson(join(dir, 'categories', path)) as ReleaseCategory);
	return classify(schemes, categories, entries);
}

/** Both releases: the entries, and the classification whose membership and order come from the entries. */
export function readReleases(dictionaryDir: string, categoriesDir: string): { entries: Entry[]; classification: Classification } {
	const entries = readDictionary(dictionaryDir);
	return { entries, classification: readClassification(categoriesDir, entries) };
}
