import { describe, expect, test } from 'vitest';

import { boxesOf, boxRows, countOpened, fit, keepOpened, NOTHING_OPENED, type Opened, openNext } from '../../app/practice/letters';
import { withoutStress } from '../../shared/spelling';

const plain = (...forms: string[]) => forms.map(withoutStress);
const GATVIU = plain('gãtvių');
const DERGEK = plain('dergė́k', 'dergė́ki');
const PHRASE = plain('tų̃ naujų̃ gãtvių');
/** Presses the button `times` times and types nothing between. */
function press(answers: string[], typed: string, times: number): { text: string; opened: Opened } {
	let state = { text: typed, opened: NOTHING_OPENED };
	for (let i = 0; i < times; i++) state = openNext(answers, state.text, state.opened);
	return state;
}

test('a form without stress marks keeps its letters and its case', () => {
	expect(withoutStress('Naujúosius mẽtus')).toBe('Naujuosius metus');
	expect(withoutStress('dergė́k ą́ į́ ų̃ ū́ č š ž')).toBe('dergėk ą į ų ū č š ž');
});

describe('the boxes', () => {
	test.each<[string, string[], number[]]>([
		['one word', GATVIU, [6]],
		['the longest form, though it is not the first', DERGEK, [7]],
		['a phrase, by word', PHRASE, [2, 5, 6]],
		['the longest of two phrases', plain('tùrime temperatū̃ros', 'tùrim temperatū̃ros'), [6, 12]]
	])('%s', (_, answers, boxes) => {
		expect(boxesOf(answers)).toEqual(boxes);
	});

	test.each<[string, string, number[], string]>([
		['a phrase typed with spaces', 'tų naujų gatvių', [2, 5, 6], 'tų naujų gatvių'],
		['a phrase typed without them', 'tųnaujųgatvių', [2, 5, 6], 'tų naujų gatvių'],
		['spaces at the start and in a row', '  tų   naujų', [2, 5, 6], 'tų naujų'],
		['a space after a full word waits for the next letter', 'tų ', [2, 5, 6], 'tų'],
		['a space leaves the rest of a word empty', 'turim temp', [6, 12], 'turim temp'],
		['a space in the last word is dropped', 'gat vių', [6], 'gatvių'],
		['text past the last box is dropped', 'gatviųsx', [6], 'gatvių'],
		['nothing', '', [6], '']
	])('hold %s', (_, typed, boxes, text) => {
		expect(fit(typed, boxes)).toBe(text);
	});

	const show = (text: string, caret: number, boxes: number[], opened = NOTHING_OPENED) =>
		boxRows(text, caret, boxes, opened)
			.map((row) => row.map((box) => `${box.active ? '>' : ''}${box.letter || '_'}${box.opened ? '*' : ''}`).join(''))
			.join(' ');
	test('show the letters, the opened ones and the place of the next one', () => {
		expect(show('', 0, [6])).toBe('>______');
		expect(show('gatv', 4, [6], { text: 'gatv', places: [3] })).toBe('gatv*>__');
		expect(show('gatv', 1, [6])).toBe('g>atv__');
		expect(show('gatvių', 6, [6])).toBe('gatvi>ų');
		expect(show('tų', 2, [2, 5, 6])).toBe('tų >_____ ______');
		expect(show('tų n', 4, [2, 5, 6], { text: 'tų n', places: [0, 1, 2] })).toBe('t*ų* n*>____ ______');
		expect(show('turim t', 7, [6, 12], { text: 'turim t', places: [5] })).toBe('turim_ t*>___________');
	});
});

describe('opening the next letter', () => {
	test.each<[string, string[], string, number, string, number[]]>([
		['nothing typed', GATVIU, '', 1, 'g', [0]],
		['twice', GATVIU, '', 2, 'ga', [0, 1]],
		['a right beginning stays', GATVIU, 'gat', 1, 'gatv', [3]],
		['all from the first wrong letter on goes', GATVIU, 'gotv', 1, 'ga', [1]],
		['a missing letter', GATVIU, 'gtvių', 1, 'ga', [1]],
		['a phrase', PHRASE, '', 3, 'tų n', [0, 1, 2]],
		['a phrase typed without spaces', PHRASE, 'tųnau', 1, 'tų nauj', [5]],
		['the longest of equally near forms', DERGEK, 'dergė', 1, 'dergėk', [5]],
		['the nearest form, though it is shorter', plain('dergė́tumėme', 'dergė́tume'), 'dergėtum', 1, 'dergėtumė', [8]],
		['a form nearer than the first', plain('tùrime temperatū̃ros', 'tùrim temperatū̃ros'), 'turim t', 1, 'turim te', [6]],
		['a capital of the form, whatever was typed', plain('sutìkti Naujúosius'), 'SUTIKTI', 1, 'sutikti N', [7]],
		['no letter is left', GATVIU, 'gatvių', 1, 'gatvių', []],
		['only letters too many', GATVIU, 'gatviųs', 1, 'gatvių', []]
	])('%s', (_, answers, typed, times, text, places) => {
		const { text: shown, opened } = press(answers, typed, times);
		expect(shown).toBe(text);
		expect(opened.places).toEqual(places);
	});

	test('opened letters and those before them cannot be edited', () => {
		const opened = { text: 'gatv', places: [3] };
		expect(keepOpened('gatvi', 'gatv', opened)).toBe('gatvi');
		expect(keepOpened('gat', 'gatv', opened)).toBe('gatv');
		expect(keepOpened('', 'gatvių', opened)).toBe('gatv');
		expect(keepOpened('gxatvi', 'gatvi', opened)).toBe('gatvi');
	});
});

describe('how much was opened', () => {
	const share = (answers: string[], typed: string, times: number, right: boolean, given?: string) => {
		const { text, opened } = press(answers, typed, times);
		return countOpened(opened, right, given ?? text, boxesOf(answers));
	};
	test('counts out of the letters of a right answer and out of the boxes for a wrong one', () => {
		expect(share(GATVIU, '', 2, true, 'gatvių')).toEqual({ opened: 2, of: 6 });
		expect(share(GATVIU, '', 2, false, 'gatvi')).toEqual({ opened: 2, of: 6 });
		expect(share(DERGEK, 'dergė', 1, true)).toEqual({ opened: 1, of: 6 });
		expect(share(DERGEK, 'dergė', 1, true, 'dergėki')).toEqual({ opened: 1, of: 7 });
		expect(share(DERGEK, '', 6, true)).toEqual({ opened: 6, of: 6 });
		expect(share(DERGEK, 'dergė', 1, false, 'dergėka')).toEqual({ opened: 1, of: 7 });
		expect(share(PHRASE, '', 13, true)).toEqual({ opened: 13, of: 13 });
	});
});
