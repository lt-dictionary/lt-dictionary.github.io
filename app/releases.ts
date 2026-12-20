/**
 * Reads the data releases the practice app is built from: one folder per release, named by its
 * number, holding `verb/<slug>.json` as the dictionary release's `sentences/verb/` held them.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type SentenceFile = {
	verb: string;
	parts: { frame: { verb: { id: string; label: string } } };
	lemmas: Record<string, { plain: string; gender?: string; cells: Record<string, string[]> }>;
};

export type ReleaseVerb = { slug: string; baseForm: string; text: string };
export type Release = { name: string; verbs: ReleaseVerb[] };

/** A release's verb list as `data/<release>/index.json` holds it: sorted by slug, a fixed order for its whole life. */
export type ReleaseIndex = { release: string; verbs: { slug: string; baseForm: string }[] };

const byNumber = (a: string, b: string) => Number(a) - Number(b);

export function readReleases(dir: string): Release[] {
	if (!existsSync(dir)) throw new Error(`No release folder ${dir}; write it with npm run releases`);
	const names = readdirSync(dir).filter((name) => /^[1-9][0-9]*$/.test(name)).sort(byNumber);
	if (!names.length) throw new Error(`${dir} holds no release`);
	return names.map((name) => {
		const verbDir = join(dir, name, 'verb');
		const slugs = readdirSync(verbDir).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -'.json'.length)).sort();
		if (!slugs.length) throw new Error(`Release ${name} holds no sentence file`);
		return {
			name,
			verbs: slugs.map((slug) => {
				const text = readFileSync(join(verbDir, `${slug}.json`), 'utf8');
				const file = JSON.parse(text) as SentenceFile;
				const verb = file.lemmas[file.parts.frame.verb.id];
				const baseForm = verb && verb.cells['conjugation.infinitive'] ? verb.cells['conjugation.infinitive'][0] : undefined;
				if (!baseForm) throw new Error(`Release ${name}, ${slug}: no infinitive of the verb`);
				return { slug, baseForm, text };
			})
		};
	});
}

export const indexOf = (release: Release): ReleaseIndex => ({ release: release.name, verbs: release.verbs.map(({ slug, baseForm }) => ({ slug, baseForm })) });

/**
 * The links file: every lemma of any release that has an entry in the newest dictionary release,
 * to that entry's key, read from `<dictionary>/entries/<pos>/<slug>.json`.
 */
export function linksOf(releases: Release[], dictionaryDir: string): Record<string, string> {
	const wanted = new Set<string>();
	for (const release of releases) for (const verb of release.verbs) for (const id of Object.keys((JSON.parse(verb.text) as SentenceFile).lemmas)) wanted.add(id);
	const entries = join(dictionaryDir, 'entries');
	const links: Record<string, string> = {};
	for (const pos of readdirSync(entries).sort()) {
		for (const name of readdirSync(join(entries, pos)).sort()) {
			const entry = JSON.parse(readFileSync(join(entries, pos, name), 'utf8')) as { id: string; key: string };
			if (wanted.has(entry.id)) links[entry.id] = entry.key;
		}
	}
	return Object.keys(links)
		.sort()
		.reduce<Record<string, string>>((sorted, id) => ((sorted[id] = links[id]), sorted), {});
}
