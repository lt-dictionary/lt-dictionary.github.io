/**
 * Reads the two public releases: the dictionary (entries/, schema/) and the categories
 * (schemes/, categories/). Every entry file is validated against the dictionary release's own
 * schema, so a file the website cannot render fails the build with its name.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import Ajv2020 from 'ajv/dist/2020.js';

import { classify, type Classification } from './categories';
import type { CaseReference, ConjugationReference, Diminutives, Display, Entry, ReleaseCategory, ReleaseEntry, ReleaseScheme, SentenceFile } from './data';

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
		frame: [],
		usedIn: [],
		...entry
	};
	return { key: entry.key, baseForm: entry.baseForm, plain: entry.plain, display };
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

/**
 * The sentence files of the dictionary release, each validated against the release's own schema. A
 * release without `sentences/` gives none, so the site has no builder pages.
 */
export function readSentences(dir: string): SentenceFile[] {
	const sentencesDir = join(dir, 'sentences');
	if (!existsSync(sentencesDir)) return [];
	const validate = new Ajv2020({ strict: true, allErrors: true }).compile(readJson(join(dir, 'schema/sentences.schema.json')) as object);
	const problems: string[] = [];
	const files: SentenceFile[] = [];
	for (const path of jsonFiles(sentencesDir)) {
		const json = readJson(join(sentencesDir, path));
		if (!validate(json)) for (const error of validate.errors ?? []) problems.push(`sentences/${path}${error.instancePath} ${error.message}`);
		else if (`${(json as SentenceFile).verb}.json` !== path) problems.push(`sentences/${path} declares the verb ${(json as SentenceFile).verb}`);
		else files.push(json as SentenceFile);
	}
	if (problems.length) throw new Error(`The dictionary release at ${dir} has sentence files the website cannot read:\n${problems.map((p) => `  ${p}`).join('\n')}`);
	return files;
}

/** A file of the release's grammar/, validated against the release's own schema. */
function readReference(dir: string, name: string, what: string): unknown {
	const file = join(dir, `grammar/${name}.json`);
	const schema = join(dir, `schema/${name}.schema.json`);
	if (!existsSync(file) || !existsSync(schema)) throw new Error(`The dictionary release at ${dir} has no ${what}: it needs grammar/${name}.json and schema/${name}.schema.json`);
	const validate = new Ajv2020({ strict: true, allErrors: true }).compile(readJson(schema) as object);
	const json = readJson(file);
	if (!validate(json)) {
		const problems = (validate.errors ?? []).map((error) => `  grammar/${name}.json${error.instancePath} ${error.message}`);
		throw new Error(`The dictionary release at ${dir} has a ${what} the website cannot read:\n${problems.join('\n')}`);
	}
	return json;
}

export const readCases = (dir: string) => readReference(dir, 'cases', 'case reference') as CaseReference;
export const readConjugation = (dir: string) => readReference(dir, 'conjugation', 'conjugation reference') as ConjugationReference;
export const readDiminutives = (dir: string) => ({ reference: readReference(dir, 'diminutives', 'list of diminutives'), formed: readReference(dir, 'formed-diminutives', 'list of formed diminutives') }) as Diminutives;

/** Both releases: the entries, and the classification whose membership and order come from the entries. */
export function readReleases(dictionaryDir: string, categoriesDir: string): { entries: Entry[]; classification: Classification } {
	const entries = readDictionary(dictionaryDir);
	return { entries, classification: readClassification(categoriesDir, entries) };
}
