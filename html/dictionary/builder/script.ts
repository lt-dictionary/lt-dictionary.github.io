/**
 * The builder page's script: controls that compose a sentence of the page's verb, and the two
 * exercise types made from that sentence. It reads everything from the page's embedded data.
 * Shipped to browsers: ECMAScript 2017 built-ins only (no flat, fromEntries or replaceAll), as
 * website/browser-support requires.
 */
import {
	check,
	type Choices,
	compose,
	type Exercise,
	exerciseText,
	fillGroup,
	fillVerb,
	generator,
	pick,
	seedOf,
	type SlotChoice,
	type Tense,
	TENSES,
	text,
	type Token
} from 'lt-sentence';

import { button, FIELD, SELECT_FIELD } from '../../../shared/controls';
import type { BuilderData } from '../pages/builder';
import { formsOf } from './forms';

type Attributes = Record<string, string>;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, children: (Node | string)[] = []): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	for (const name of Object.keys(attributes)) node.setAttribute(name, attributes[name]);
	for (const child of children) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
	return node;
}

function setOptions(select: HTMLSelectElement, options: { value: string; text: string }[]): void {
	while (select.firstChild) select.removeChild(select.firstChild);
	for (const option of options) select.appendChild(el('option', { value: option.value }, [option.text]));
}

const randomSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;

function start(data: BuilderData, root: HTMLElement): void {
	const { file, labels } = data;
	const parts = file.parts;
	const slots = parts.frame.slots;
	const forms = formsOf(file);
	const word = (id: string, cells: string[]) => {
		const own = forms.cells(id);
		for (const cell of cells) if (own[cell] && own[cell].length) return own[cell][0];
		const lemma = forms.lemma(id);
		return lemma ? lemma.plain : id;
	};
	const none = { value: '', text: labels.none };

	let seed = randomSeed();
	let sentence: Token[] = [];

	// The controls: a labelled select per choice.
	let count = 0;
	const field = (labelText: string, select: HTMLSelectElement) => {
		const id = `pasirinkimas-${++count}`;
		select.id = id;
		select.className = SELECT_FIELD;
		return el('p', { class: 'field' }, [el('label', { for: id }, [labelText]), ' ', select]);
	};
	const subject = el('select');
	setOptions(
		subject,
		parts.subjects.map((s, index) => ({ value: String(index), text: word(s.id, [s.cell]) }))
	);
	const tense = el('select');
	setOptions(
		tense,
		TENSES.map((t) => ({ value: t, text: labels.tenses[t] }))
	);
	const marker = el('select');
	const fillMarkers = () =>
		setOptions(
			marker,
			[none].concat(parts.markers[tense.value as Tense].map((m) => ({ value: m.id, text: word(m.id, ['baseForm']) })))
		);

	type SlotControls = { filler: HTMLSelectElement; determiner: HTMLSelectElement; adjective: HTMLSelectElement; modifierFields: HTMLElement[] };
	const slotControls: SlotControls[] = slots.map(() => ({ filler: el('select'), determiner: el('select'), adjective: el('select'), modifierFields: [] }));
	const fillersOf = (index: number) => {
		const ids: string[] = [];
		for (const filler of slots[index].fillers) {
			const list = 'id' in filler ? [filler.id] : parts.members[filler.category] || [];
			for (const id of list) if (ids.indexOf(id) < 0) ids.push(id);
		}
		return ids;
	};
	const fillModifiers = (index: number) => {
		const controls = slotControls[index];
		const head = controls.filler.value;
		const listed = head ? parts.modifiers[head] || [] : [];
		(['determiner', 'adjective'] as const).forEach((kind, k) => {
			const options = listed.filter((m) => m.kind === kind).map((m) => ({ value: m.id, text: word(m.id, ['declension.masculine.singular.nominative']) }));
			setOptions(controls[kind], [none].concat(options));
			controls.modifierFields[k].hidden = options.length === 0;
		});
	};

	const fields: HTMLElement[] = [field(labels.subject, subject), field(labels.tense, tense), field(labels.marker, marker)];
	slots.forEach((slot, index) => {
		const controls = slotControls[index];
		setOptions(
			controls.filler,
			[none].concat(fillersOf(index).map((id) => ({ value: id, text: word(id, ['declension.singular.nominative', 'declension.plural.nominative']) })))
		);
		controls.modifierFields = [field(`${data.slots[index]}: ${labels.determiner.toLowerCase()}`, controls.determiner), field(`${data.slots[index]}: ${labels.adjective.toLowerCase()}`, controls.adjective)];
		fields.push(field(data.slots[index], controls.filler), controls.modifierFields[0], controls.modifierFields[1]);
	});

	const another = button('outlined', labels.another);
	const output = el('p', { class: 'sentence', 'aria-live': 'polite' });

	// The exercise area.
	const verbButton = button('outlined', labels.fillVerb);
	const groupButton = button('outlined', labels.fillGroup);
	const task = el('p', { class: 'exercise' });
	const answer = el('input', { class: FIELD, type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: 'lt', id: 'atsakymas' });
	const result = el('p', { class: 'result', 'aria-live': 'polite' });
	const answerForm = el('form', { class: 'answer' }, [el('label', { for: 'atsakymas' }, [labels.answer]), ' ', answer, ' ', button('filled', labels.check, { type: 'submit' })]);
	answerForm.hidden = true;
	let current: Exercise | undefined;

	root.appendChild(
		el('section', {}, [
			el('h2', {}, [labels.compose]),
			el('div', { class: 'controls' }, fields),
			el('p', {}, [another]),
			output,
			el('h2', {}, [labels.exercise]),
			el('p', { class: 'button-row' }, [verbButton, groupButton]),
			task,
			answerForm,
			result
		])
	);

	const clearExercise = () => {
		current = undefined;
		task.textContent = '';
		result.textContent = '';
		answer.value = '';
		answerForm.hidden = true;
	};

	const show = (composed: Token[]) => {
		sentence = composed;
		output.textContent = text(sentence);
		groupButton.disabled = fillGroup.targets(sentence).length === 0;
		clearExercise();
	};

	/** The controls set to what a sentence holds, so that the reader changes it from there. */
	const reflect = (tokens: Token[]) => {
		const subjectToken = tokens.filter((t) => t.role === 'ACT')[0];
		parts.subjects.forEach((s, index) => {
			if (s.id === subjectToken.lemma && s.cell === subjectToken.cell) subject.value = String(index);
		});
		const verb = tokens.filter((t) => t.role === 'verb')[0];
		tense.value = verb.tense as string;
		fillMarkers();
		const markerToken = tokens.filter((t) => t.role === 'TWHEN')[0];
		marker.value = markerToken ? markerToken.lemma : '';
		slotControls.forEach((controls) => (controls.filler.value = ''));
		const groups: number[] = [];
		for (const t of tokens) if (t.group > 0 && groups.indexOf(t.group) < 0) groups.push(t.group);
		for (const group of groups) {
			const own = tokens.filter((t) => t.group === group);
			const preposition = own.filter((t) => t.case === undefined)[0];
			const index = slots.findIndex((slot) => slot.role === own[0].role && (slot.preposition ? !!preposition && preposition.lemma === slot.preposition.id : !preposition));
			if (index < 0) continue;
			const declined = own.filter((t) => t.case !== undefined);
			const head = declined[declined.length - 1];
			slotControls[index].filler.value = head.lemma;
			fillModifiers(index);
			const modifiers = parts.modifiers[head.lemma] || [];
			for (const t of declined.slice(0, -1)) {
				const found = modifiers.filter((m) => m.id === t.lemma)[0];
				if (found) slotControls[index][found.kind].value = found.id;
			}
		}
		slotControls.forEach((controls, index) => {
			if (!controls.filler.value) fillModifiers(index);
		});
	};

	const choicesOf = (): Choices => {
		const chosen: Record<number, SlotChoice | null> = {};
		slotControls.forEach((controls, index) => {
			chosen[index] = controls.filler.value
				? { filler: controls.filler.value, determiner: controls.determiner.value || null, adjective: controls.adjective.value || null }
				: null;
		});
		return { subject: Number(subject.value), tense: tense.value as Tense, marker: marker.value || null, slots: chosen };
	};

	const recompose = () => {
		const composed = compose(parts, forms, choicesOf(), seed);
		if ('sentence' in composed) show(composed.sentence);
		else output.textContent = composed.problems.map((p) => p.message).join('; ');
	};

	const draw = () => {
		seed = randomSeed();
		const composed = compose(parts, forms, {}, seed);
		if (!('sentence' in composed)) return;
		reflect(composed.sentence);
		show(composed.sentence);
	};

	subject.addEventListener('change', recompose);
	tense.addEventListener('change', () => {
		fillMarkers();
		recompose();
	});
	marker.addEventListener('change', recompose);
	slotControls.forEach((controls, index) => {
		controls.filler.addEventListener('change', () => {
			// A sentence holds one slot of each role: choosing one slot clears the others of its role.
			if (controls.filler.value) {
				slots.forEach((slot, other) => {
					if (other !== index && slot.role === slots[index].role) {
						slotControls[other].filler.value = '';
						fillModifiers(other);
					}
				});
			}
			fillModifiers(index);
			recompose();
		});
		controls.determiner.addEventListener('change', recompose);
		controls.adjective.addEventListener('change', recompose);
	});
	another.addEventListener('click', draw);

	const startExercise = (made: ReturnType<typeof fillVerb.build>) => {
		clearExercise();
		if (!('exercise' in made)) return;
		current = made.exercise;
		task.textContent = exerciseText(current, { hint: true });
		answerForm.hidden = false;
		answer.focus();
	};
	verbButton.addEventListener('click', () => startExercise(fillVerb.build(sentence, fillVerb.targets(sentence)[0], forms)));
	groupButton.addEventListener('click', () => {
		const targets = fillGroup.targets(sentence);
		if (targets.length) startExercise(fillGroup.build(sentence, targets[pick(generator(seedOf(seed, 1)), targets.length)], forms));
	});
	answerForm.addEventListener('submit', (event) => {
		event.preventDefault();
		if (!current) return;
		result.textContent = check(current, answer.value) ? labels.right : `${labels.wrong} ${current.answer.map((variants) => variants[0]).join(' ')}`;
	});

	draw();
}

// A classic script, so a browser without module scripts runs it too: there it stops before using what
// website/browser-support does not promise such a browser, and the page keeps its static sentences.
const modern = 'noModule' in HTMLScriptElement.prototype;
const root = document.getElementById('konstruktorius');
const source = document.getElementById('duomenys');
if (modern && root && source && source.textContent) start(JSON.parse(source.textContent) as BuilderData, root);
