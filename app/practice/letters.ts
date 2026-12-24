/**
 * The rules of an answer typed into boxes, one per letter, and opened letter by letter. Texts here
 * are plain: words of single characters with one space between them, as `plain` of the caller gives.
 */

/** `text`: the beginning of the answer up to the last opened letter. `places`: which letters were opened, counted without spaces. */
export type Opened = { text: string; places: readonly number[] };
export const NOTHING_OPENED: Opened = { text: '', places: [] };

const lettersOf = (text: string) => [...text.replace(/\s+/g, '')];

/** How many letters each word of the longest answer has. */
export function boxesOf(answers: readonly string[]): number[] {
	const longest = answers.reduce((best, answer) => (lettersOf(answer).length > lettersOf(best).length ? answer : best));
	return longest.split(' ').map((word) => [...word].length);
}

/**
 * The typed text as the boxes hold it: a letter past the end of a word starts the next word, a space
 * leaves the rest of a word empty, and what does not fit is dropped. The space after a full word
 * comes only with the letter after it, so that Backspace never deletes something the boxes do not show.
 */
export function fit(text: string, boxes: readonly number[]): string {
	const words = [''];
	let length = 0;
	const last = () => words.length === boxes.length;
	for (const character of text) {
		const full = length === boxes[words.length - 1];
		if (/\s/.test(character)) {
			if (!length || full || last()) continue;
			words.push('');
			length = 0;
			continue;
		}
		if (full) {
			if (last()) break;
			words.push('');
			length = 0;
		}
		words[words.length - 1] += character;
		length++;
	}
	return words.join(' ');
}

/** The text after an edit: opened letters and those before them stay. */
export function keepOpened(edited: string, before: string, { text }: Opened): string {
	if (edited.startsWith(text)) return edited;
	return text.startsWith(edited) ? text : before;
}

/**
 * Keeps the right beginning of what was typed and opens the letter after it, in the answer that
 * shares the longest beginning with it, and of equal ones in the longest. Without a letter left to
 * open, `text` is the whole answer and `opened` is unchanged.
 */
export function openNext(answers: readonly string[], typed: string, opened: Opened): { text: string; opened: Opened } {
	const given = lettersOf(typed.toLowerCase());
	let best = { answer: '', shared: -1, length: 0 };
	for (const answer of answers) {
		const letters = lettersOf(answer.toLowerCase());
		let shared = 0;
		while (shared < letters.length && letters[shared] === given[shared]) shared++;
		if (shared > best.shared || (shared === best.shared && letters.length > best.length)) best = { answer, shared, length: letters.length };
	}
	const { answer, shared, length } = best;
	if (shared === length) return { text: answer, opened };
	let text = '';
	let count = 0;
	for (const character of answer) {
		text += character;
		if (character !== ' ' && ++count > shared) break;
	}
	return { text, opened: { text, places: [...opened.places, shared] } };
}

/** How many letters were opened and out of how many: of the given answer when it is right, which may be shorter than the boxes. */
export function countOpened({ places }: Opened, right: boolean, given: string, boxes: readonly number[]): { opened: number; of: number } {
	return { opened: places.length, of: right ? lettersOf(given).length : boxes.reduce((sum, length) => sum + length, 0) };
}

export type Box = { letter: string; opened: boolean; active: boolean };

/** The boxes by word. `active` is the one the next letter typed at `caret` goes into, or the last one when all are full. */
export function boxRows(text: string, caret: number, boxes: readonly number[], { places }: Opened): Box[][] {
	const words = text.split(' ');
	const before = fit(text.slice(0, caret), boxes).split(' ');
	let word = before.length - 1;
	let box = [...before[word]].length;
	if (box === boxes[word]) {
		if (word < boxes.length - 1) [word, box] = [word + 1, 0];
		else box--;
	}
	let place = 0;
	return boxes.map((length, i) => {
		const letters = [...(words[i] ?? '')];
		const row: Box[] = [];
		for (let j = 0; j < length; j++) row.push({ letter: letters[j] ?? '', opened: j < letters.length && places.indexOf(place + j) >= 0, active: i === word && j === box });
		place += letters.length;
		return row;
	});
}
