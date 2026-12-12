/**
 * The home page's list of unfinished deck sessions. The page holds the section hidden; this script
 * shows it only when the practice app keeps a session it would resume.
 */
import { type Mode, readUnfinished, type Unfinished } from './unfinished';

const DECKS_PAGE = 'practice/decks.html';

/** The practice app's names of the modes (practice/src/labels.ts), so both sites name a mode alike. */
const MODES: Record<Mode, string> = { write: 'Rašymas', flashcards: 'Kortelės' };

const progressText = (session: Unfinished) => ` – ${MODES[session.mode]}, atsakyta ${session.answered} iš ${session.total}`;

function show(): void {
	const section = document.getElementById('sessions');
	const list = document.getElementById('sessions-list');
	if (!section || !list) return;
	const sessions = readUnfinished(() => window.localStorage);
	list.textContent = '';
	for (const session of sessions) {
		const item = document.createElement('li');
		const link = document.createElement('a');
		link.href = `${DECKS_PAGE}#${session.deck}`;
		link.textContent = session.name;
		item.append(link, progressText(session));
		list.append(item);
	}
	section.hidden = !sessions.length;
}

show();
// A page restored by Back from the practice app keeps its old list; a finished session must go.
window.addEventListener('pageshow', (event) => {
	if (event.persisted) show();
});
