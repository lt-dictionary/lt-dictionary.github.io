/**
 * A deck as a text file that Anki 2.1.54 and later imports as notes: header lines, then one line per
 * card with the front, the back and the tags, separated by tabs.
 */
import type { StoredCard } from '../../shared/decks/cards';
import { promptText } from '../practice/task';
import { openCard, taskOf } from './cards';

export const ANKI_PARENT_DECK = 'Lietuvių formos';

const field = (text: string) => text.replace(/[\t\r\n]+/g, ' ');

/** `Gatvė ir kt.` gives `Gatve-ir-kt.txt`: Lithuanian letters folded to Latin, every other run of non-alphanumerics one `-`. */
export function ankiFileName(deckName: string): string {
	const folded = deckName
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^A-Za-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return `${folded || 'deck'}.txt`;
}

/** A form that the deck asks for in several ways of answering is one line, since Anki takes lines with the same front for one note; its stress is another. */
export function ankiFile(deckName: string, cards: StoredCard[]): string {
	const lines = ['#separator:tab', '#html:false', `#deck:${field(`${ANKI_PARENT_DECK}::${deckName}`)}`, '#tags column:3'];
	const written = new Set<string>();
	for (const card of cards) {
		const open = openCard(card);
		if (!open) continue;
		const question = `${card.exercise} ${open.subject}`;
		if (written.has(question)) continue;
		written.add(question);
		const { prompt, right } = taskOf(open);
		lines.push([`${prompt.subject} — ${promptText(prompt)}`, right.join(', '), open.subject.replace('#', '::')].map(field).join('\t'));
	}
	return `${lines.join('\n')}\n`;
}

/** Saves a file through the browser's download, without a server. */
export function saveFile(name: string, text: string): void {
	const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
