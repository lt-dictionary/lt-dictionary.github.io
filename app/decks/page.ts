/** The stored decks and sessions the views of the deck page share, and the message for a load or a save that failed. */
import type { Decks } from '../../shared/decks/store';
import { DECK_LABELS as L } from '../labels';
import { sessionStore } from '../practice/session';
import { settingsStore } from './settings';
import { deckStorage } from './store';

export const decks = deckStorage(() => window.localStorage);
export const sessions = sessionStore(() => window.localStorage);
export const settings = settingsStore(() => window.localStorage);

const SAVED_AT_KEY = 'practice-decks-saved-at';

/** The day this browser last saved the decks to a file. Apart from the decks, which the file would carry to a browser where it is not true. */
export const savingDay = {
	load(): string | null {
		try {
			return window.localStorage.getItem(SAVED_AT_KEY);
		} catch {
			return null;
		}
	},
	save(day: string): void {
		try {
			window.localStorage.setItem(SAVED_AT_KEY, day);
		} catch {
			// The day holds for the open page only.
		}
	}
};

/** `state`: the decks, or null when they cannot be shown; `problem`: what to tell the reader, empty when all went well. */
export type Outcome = { state: Decks | null; problem: string };

export function load(): Outcome {
	const loaded = decks.load();
	if (loaded.kind === 'ok') return { state: loaded.state, problem: '' };
	return { state: null, problem: loaded.kind === 'unavailable' ? L.unavailable : loaded.kind === 'newer' ? L.newer : L.unreadable };
}

let onChange: (() => void) | null = null;
export const watchChanges = (listener: (() => void) | null) => {
	onChange = listener;
};

/** Applies a change to the decks as they are stored now, not as this page last drew them: another tab may have added cards. */
export function change(edit: (state: Decks) => Decks): Outcome {
	const loaded = load();
	if (!loaded.state) return loaded;
	const next = edit(loaded.state);
	if (!decks.save(next)) return { state: loaded.state, problem: L.saveFailed };
	onChange?.();
	return { state: next, problem: '' };
}
