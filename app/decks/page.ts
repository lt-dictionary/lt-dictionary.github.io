/**
 * What the deck list page shares across its views: the stored decks and sessions, and the page's
 * message and view elements, which sit outside the component tree.
 */
import type { Decks } from '../../shared/decks/store';
import { DECK_LABELS as L } from '../labels';
import { sessionStore } from '../practice/session';
import { deckStorage } from './store';

export const decks = deckStorage(() => window.localStorage);
export const sessions = sessionStore(() => window.localStorage);

export const message = document.getElementById('message') as HTMLParagraphElement;
export const view = document.getElementById('decks') as HTMLElement;

/** The decks, or null after saying why they cannot be shown. */
export function load(): Decks | null {
	const loaded = decks.load();
	if (loaded.kind === 'ok') {
		view.hidden = false;
		return loaded.state;
	}
	view.hidden = true;
	message.textContent = loaded.kind === 'unavailable' ? L.unavailable : loaded.kind === 'newer' ? L.newer : L.unreadable;
	return null;
}

function save(state: Decks): boolean {
	if (decks.save(state)) return true;
	message.textContent = L.saveFailed;
	return false;
}

/** Applies a change to the decks as they are stored now, not as this page last drew them: another tab may have added cards. */
export function change(edit: (state: Decks) => Decks): Decks | null {
	const state = load();
	if (!state) return null;
	const next = edit(state);
	return save(next) ? next : state;
}
