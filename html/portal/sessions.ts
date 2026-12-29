/**
 * The home page's list of unfinished deck sessions. The page holds the section hidden; this script
 * shows it only when the practice app keeps a session it would resume. It is a classic script, so it checks
 * for module scripts itself: without them the practice app does not run, and the links would lead nowhere.
 */
import { type Mode, readUnfinished, type Unfinished } from './unfinished';

/** The practice app's route of a deck (app/routes.ts); html/ may not import app/. */
const DECK_ROUTE = 'practice/#/decks/';

/** The practice app's names of the modes (app/labels.ts), so both parts name a mode alike. */
const MODES: Record<Mode, string> = { own: 'Pratimai', flashcards: 'Kortelės' };

const progressText = (session: Unfinished) => ` – ${MODES[session.mode]}, liko ${session.total - session.answered} iš ${session.total}`;

function show(): void {
	const section = document.getElementById('sessions');
	const list = document.getElementById('sessions-list');
	if (!section || !list) return;
	const sessions = readUnfinished(() => window.localStorage);
	list.textContent = '';
	for (const session of sessions) {
		const item = document.createElement('li');
		const link = document.createElement('a');
		link.href = DECK_ROUTE + session.deck;
		link.textContent = session.name;
		item.append(link, progressText(session));
		list.append(item);
	}
	section.hidden = !sessions.length;
}

if ('noModule' in HTMLScriptElement.prototype) {
	show();
	// A page restored by Back from the practice app keeps its old list; a finished session must go.
	window.addEventListener('pageshow', (event) => {
		if (event.persisted) show();
	});
}
