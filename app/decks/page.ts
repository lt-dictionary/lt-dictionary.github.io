/** The stored decks and sessions the views of the deck page share, and the message for a load or a save that failed. */
import type { Decks } from '../../shared/decks/store';
import { DECK_LABELS as L } from '../labels';
import { sessionStore } from '../practice/session';
import { settingsStore } from './settings';
import { deckStorage } from './store';

export const decks = deckStorage(() => window.localStorage);
export const sessions = sessionStore(() => window.localStorage);
export const settings = settingsStore(() => window.localStorage);

/** `state`: the decks, or null when they cannot be shown; `problem`: what to tell the reader, empty when all went well. */
export type Outcome = { state: Decks | null; problem: string };

export function load(): Outcome {
	const loaded = decks.load();
	if (loaded.kind === 'ok') return { state: loaded.state, problem: '' };
	return { state: null, problem: loaded.kind === 'unavailable' ? L.unavailable : loaded.kind === 'newer' ? L.newer : L.unreadable };
}

/** Applies a change to the decks as they are stored now, not as this page last drew them: another tab may have added cards. */
export function change(edit: (state: Decks) => Decks): Outcome {
	const loaded = load();
	if (!loaded.state) return loaded;
	const next = edit(loaded.state);
	return decks.save(next) ? { state: next, problem: '' } : { state: loaded.state, problem: L.saveFailed };
}
