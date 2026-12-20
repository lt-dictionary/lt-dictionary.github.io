/**
 * Loads the script of the view the fragment names, and only that one: the two scripts together are
 * over the page's script budget. The page's own script element names each view's file in its
 * `data-view-*` attributes. Moving to the other view reloads the page, since both views keep what
 * they show in local storage and neither has to be taken down in place.
 */
import { type View, viewOf } from './routes';

const own = document.querySelector<HTMLScriptElement>('script[data-view-sentences]')!;
const files: Record<View, string> = { sentences: own.dataset.viewSentences!, decks: own.dataset.viewDecks! };

/** The view of the current address; an address naming none is replaced by the sentence form's. */
function current(): View {
	const view = viewOf(location.hash);
	if (view) return view;
	history.replaceState(null, '', location.pathname + location.search);
	return 'sentences';
}

const shown = current();
const script = document.createElement('script');
script.type = 'module';
script.src = files[shown];
document.head.appendChild(script);

window.addEventListener('hashchange', () => {
	if (current() !== shown) location.reload();
});
