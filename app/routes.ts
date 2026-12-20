/**
 * The views of the practice page and the fragments that name them: `#/` or none the sentence form,
 * `#/sentences/<session id>` a session, `#/decks` the deck list, `#/decks/<deck id>` a deck page.
 */
export type View = 'sentences' | 'decks';

export const SENTENCES_ROUTE = '#/sentences/';
export const DECKS_ROUTE = '#/decks';

/** The id of the page's breadcrumb trail, which the deck script rewrites for the deck views. */
export const TRAIL_ID = 'trail';

/** The view a fragment names, or null for a fragment that names none. */
export function viewOf(hash: string): View | null {
	if (hash === '' || hash === '#' || hash === '#/' || hash.startsWith(SENTENCES_ROUTE)) return 'sentences';
	if (hash === DECKS_ROUTE || hash.startsWith(`${DECKS_ROUTE}/`)) return 'decks';
	return null;
}

/** The session id after `#/sentences/`, or '' when the fragment names the form. */
export function sessionIdOf(hash: string): string {
	return hash.startsWith(SENTENCES_ROUTE) ? hash.slice(SENTENCES_ROUTE.length) : '';
}

/** The deck id after `#/decks/`, or '' when the fragment names the deck list. */
export function deckIdOf(hash: string): string {
	return hash.startsWith(`${DECKS_ROUTE}/`) ? hash.slice(DECKS_ROUTE.length + 1) : '';
}

export const sessionHref = (id: string) => SENTENCES_ROUTE + id;
export const deckHref = (id: string) => `${DECKS_ROUTE}/${id}`;
