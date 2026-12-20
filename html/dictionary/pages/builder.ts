import { composeSeries, text } from 'lt-sentence';

import { formsOf } from '../builder/forms';
import type { SentenceFile } from '../data';
import { BUILDER_LABELS, type BuilderLabels, caseQuestion, roleLabel } from '../labels';
import { href, html, Html, page } from '../html';
import { entryPath } from './entry';

export const BUILDER_INDEX = 'sakiniai/index.html';
export const DATA_ID = 'duomenys';

/** How many sentences the page shows without a script, and the seed of their series. */
const EXAMPLES = 5;
const EXAMPLES_SEED = 1;

export function builderPath(verbKey: string): string {
	return `sakiniai/${verbKey.split('/')[1]}.html`;
}

/** What the builder script reads from the page: the sentence file, the labels, and each slot's label. */
export type BuilderData = { file: SentenceFile; labels: BuilderLabels; slots: string[] };

/** Each slot as the verb page's usage section shows it: `Kryptis (į ką?)`. */
export function slotLabels(file: SentenceFile): string[] {
	return file.parts.frame.slots.map((slot) => {
		const question = slot.preposition ? `${(file.lemmas[slot.preposition.id]?.cells.baseForm ?? [slot.preposition.label])[0]} ${caseQuestion(slot.case)}` : caseQuestion(slot.case);
		return `${roleLabel(slot.role)} (${question})`;
	});
}

/** The sentences the page shows without a script; the build fails, naming the verb, when one cannot be composed. */
export function exampleSentences(file: SentenceFile): string[] {
	return composeSeries(file.parts, formsOf(file), EXAMPLES, EXAMPLES_SEED).map((result) => {
		if ('problems' in result) throw new Error(`The sentences of ${file.verb} cannot be composed: ${result.problems.map((p) => p.message).join('; ')}`);
		return text(result.sentence);
	});
}

/** JSON that is safe inside a script element: no `<` can close it. */
function scriptJson(value: unknown): Html {
	return new Html(JSON.stringify(value).replace(/</g, '\\u003c'));
}

/** Script text that is safe inside a script element: `<\/script` reads the same in a string or a pattern. */
function inlineScript(code: string): Html {
	return new Html(code.replace(/<\/script/gi, '<\\/script'));
}

/** [script] is the compiled builder script, inlined as a module script. */
export function builderPage(file: SentenceFile, baseForm: string, baseUrl?: string, script?: string): string {
	const path = builderPath(file.verb);
	const data: BuilderData = { file, labels: BUILDER_LABELS, slots: slotLabels(file) };
	return page({
		path,
		title: `${baseForm}: ${BUILDER_LABELS.title} – lietuvių kalbos žodynas`,
		description: `Sakiniai su veiksmažodžiu ${baseForm}: asmuo, laikas ir žodžiai, su kuriais jis vartojamas.`,
		crumbs: [{ text: BUILDER_LABELS.index, path: BUILDER_INDEX }],
		here: baseForm,
		baseUrl,
		head: html`<script type="application/json" id="${DATA_ID}">${scriptJson(data)}</script>
${script === undefined ? '' : html`<script type="module">${inlineScript(script)}</script>
`}`,
		main: html`<h1 id="content" tabindex="-1">${baseForm}: ${BUILDER_LABELS.title}</h1>
<p>Žodžio puslapis: <a href="${href(path, entryPath(file.verb))}">${baseForm}</a></p>
<section>
<h2>${BUILDER_LABELS.examples}</h2>
<ol class="sentences">${exampleSentences(file).map((sentence) => html`<li>${sentence}</li>`)}</ol>
</section>
<div id="konstruktorius"></div>`
	});
}

export type BuilderLink = { verb: string; baseForm: string };

/** Every builder page, in the order given: the Lithuanian alphabetical order of the verbs. */
export function builderIndexPage(verbs: BuilderLink[], baseUrl?: string): string {
	return page({
		path: BUILDER_INDEX,
		title: `${BUILDER_LABELS.index} – lietuvių kalbos žodynas`,
		description: `Sakinių konstruktorius: veiksmažodžiai, su kuriais galima sudaryti sakinius. Veiksmažodžių: ${verbs.length}.`,
		here: BUILDER_LABELS.index,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${BUILDER_LABELS.index}</h1>
<p>Pasirinkite veiksmažodį ir sudarykite su juo sakinius.</p>
<ul class="entries">${verbs.map((verb) => html`<li><a href="${href(BUILDER_INDEX, builderPath(verb.verb))}">${verb.baseForm}</a></li>`)}</ul>`
	});
}
