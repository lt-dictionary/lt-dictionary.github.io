/**
 * The practice app in the browser: the form that starts a session, and a session read from the
 * address's fragment. The fragment is never sent to the server, and the same id gives the same
 * exercises everywhere (practice/sessions).
 */
import { check, type Exercise, type ExerciseTypeId, exerciseText, parseSessionId, type Session, sessionExercise, sessionId, type SessionVerb, type Token } from 'lt-sentence';

import { LABELS } from '../labels';
import { button, FIELD } from '../../shared/controls';
import { rangeSelect } from '../../shared/range-select';
import { sessionHref, sessionIdOf } from '../routes';
import { answerTokens, formsOf, type ReleaseIndex, type SentenceFile } from './data';
import { type Progress, progressStore, today } from './progress';

const DICTIONARY = '../zodynas/';

const store = progressStore(() => window.localStorage);

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = byId<HTMLFormElement>('nustatymai');
for (const name of ['tipas', 'veiksmazodis']) {
	const boxes = () => Array.from(form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`));
	const first = boxes()[0];
	const list = first ? first.closest('fieldset') : null;
	if (list) rangeSelect(list, boxes);
}
const formError = byId<HTMLParagraphElement>('nustatymu-klaida');
const message = byId<HTMLParagraphElement>('pranesimas');
const section = byId<HTMLElement>('pratybos');
const newest = Number(form.dataset.release);

function element<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const name of Object.keys(attributes)) node.setAttribute(name, attributes[name]);
	for (const child of children) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
	return node;
}

function say(text: string): void {
	message.textContent = text;
}

function showForm(text = ''): void {
	section.hidden = true;
	section.textContent = '';
	form.hidden = false;
	formError.textContent = '';
	say(text);
}

function checkedValues(name: string): string[] {
	const boxes = form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`);
	const values: string[] = [];
	for (let i = 0; i < boxes.length; i++) if (boxes[i].checked) values.push(boxes[i].value);
	return values;
}

function randomSeed(): number {
	const seed = new Uint32Array(1);
	window.crypto.getRandomValues(seed);
	return seed[0];
}

form.addEventListener('submit', (event) => {
	event.preventDefault();
	const types = checkedValues('tipas') as ExerciseTypeId[];
	const verbs = checkedValues('veiksmazodis').map(Number);
	const count = Number(checkedValues('kiekis')[0]);
	if (!types.length || !verbs.length) {
		formError.textContent = !types.length ? LABELS.needType : LABELS.needVerb;
		return;
	}
	location.hash = sessionHref(sessionId({ release: String(newest), types, verbs, count, seed: randomSeed() }));
});

async function fetchJson<T>(path: string): Promise<T> {
	const response = await fetch(path);
	if (!response.ok) throw new Error(`${path}: ${response.status}`);
	return (await response.json()) as T;
}

type Loaded = { session: Session; id: string; verb: (position: number) => SessionVerb; links: Record<string, string> };

/** The release and verb files a session needs, or the text to show when it cannot be opened. */
async function load(id: string): Promise<Loaded | string> {
	const session = parseSessionId(id);
	if (!session || Number(session.release) > newest) return LABELS.cannotOpen;
	try {
		const base = `data/${session.release}/`;
		const index = await fetchJson<ReleaseIndex>(`${base}index.json`);
		if (session.verbs.some((position) => position >= index.verbs.length)) return LABELS.cannotOpen;
		const [links, ...files] = await Promise.all([
			fetchJson<Record<string, string>>('data/links.json'),
			...session.verbs.map((position) => fetchJson<SentenceFile>(`${base}verb/${index.verbs[position].slug}.json`))
		]);
		const verbs: Record<number, SessionVerb> = {};
		session.verbs.forEach((position, i) => (verbs[position] = { parts: files[i].parts, forms: formsOf(files[i]) }));
		return { session, id, verb: (position) => verbs[position], links };
	} catch {
		return LABELS.unavailable;
	}
}

function answerNode(tokens: Token[], links: Record<string, string>): HTMLElement {
	const span = element('span', { lang: 'lt', class: 'answer' });
	tokens.forEach((token, i) => {
		if (i) span.appendChild(document.createTextNode(' '));
		const key = links[token.lemma];
		span.appendChild(key ? element('a', { href: `${DICTIONARY}${key}.html` }, token.text) : element('span', {}, token.text));
	});
	return span;
}

function showScore(loaded: Loaded, progress: Progress): void {
	const right = progress.answers.filter((a) => a.right).length;
	const heading = element('h2', { tabindex: '-1' }, LABELS.score);
	const again = element('a', { href: sessionHref(loaded.id) }, LABELS.again);
	again.addEventListener('click', (event) => {
		event.preventDefault();
		store.clear(loaded.id);
		showExercise(loaded, store.load(loaded.id));
	});
	section.textContent = '';
	section.appendChild(heading);
	section.appendChild(element('p', { class: 'score' }, `${LABELS.scoreText} ${right} ${LABELS.of} ${loaded.session.count}`));
	section.appendChild(element('p', { class: 'actions' }, again, ' ', element('a', { href: './' }, LABELS.other)));
	heading.focus();
}

function showExercise(loaded: Loaded, progress: Progress): void {
	const k = progress.answers.length;
	if (k >= loaded.session.count) return showScore(loaded, progress);
	const made = sessionExercise(loaded.session, loaded.verb, k);
	section.textContent = '';
	if ('problems' in made) {
		section.appendChild(element('p', { role: 'alert' }, LABELS.unavailable));
		return;
	}
	const exercise: Exercise = made.exercise;
	const heading = element('h2', { tabindex: '-1' }, `${k + 1} ${LABELS.of} ${loaded.session.count}`);
	const input = element('input', { id: 'atsakymas', class: FIELD, type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', lang: 'lt' });
	const submit = button('filled', LABELS.check, { type: 'submit' });
	const answerForm = element('form', { class: 'answer-form' }, element('label', { for: 'atsakymas' }, LABELS.prompts[exercise.type]), input, submit);
	const result = element('p', { class: 'result', role: 'status', 'aria-live': 'polite' });
	const last = k + 1 === loaded.session.count;
	const next = button('filled', last ? LABELS.finish : LABELS.next);
	next.classList.add('next');
	next.hidden = true;

	answerForm.addEventListener('submit', (event) => {
		event.preventDefault();
		if (!next.hidden) return;
		const right = check(exercise, input.value);
		progress.answers.push({ given: input.value, right, answeredAt: today() });
		store.save(loaded.id, progress);
		input.readOnly = true;
		submit.disabled = true;
		result.className = `result ${right ? 'right' : 'wrong'}`;
		result.textContent = '';
		result.appendChild(document.createTextNode(right ? `${LABELS.right} ` : `${LABELS.wrong} `));
		result.appendChild(document.createTextNode(`${LABELS.answer} `));
		result.appendChild(answerNode(answerTokens(made.sentence, exercise.target), loaded.links));
		next.hidden = false;
		next.focus();
	});
	next.addEventListener('click', () => showExercise(loaded, progress));

	section.appendChild(heading);
	section.appendChild(element('p', { class: 'exercise', lang: 'lt' }, exerciseText(exercise, { hint: true })));
	section.appendChild(answerForm);
	section.appendChild(result);
	section.appendChild(next);
	input.focus();
}

let routing = 0;

async function route(): Promise<void> {
	const turn = ++routing;
	const id = sessionIdOf(location.hash);
	if (!id) return showForm();
	form.hidden = true;
	section.hidden = true;
	say(LABELS.loading);
	const loaded = await load(id);
	if (turn !== routing) return;
	if (typeof loaded === 'string') return showForm(loaded);
	say('');
	section.hidden = false;
	showExercise(loaded, store.load(id));
}

byId('no-script').hidden = true;
byId('sentences').hidden = false;
window.addEventListener('hashchange', () => void route());
void route();
