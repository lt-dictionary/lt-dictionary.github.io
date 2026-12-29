/**
 * Shows the view the fragment names. Each view has a script of its own, since the two together are over
 * the page's script budget; the page's script element names their files in its `data-view-*` attributes.
 * The view on screen stays until the next one has its script and its data, so nothing else shows between.
 */
import { keepInstalling } from './install';
import { LOADING_BAR_ID, LOADING_STATUS_ID } from './loading';
import { TRAIL_ID, type View, viewOf } from './routes';
import { type PracticeView, whenRegistered } from './view';

/** As long as the bar's own delay in styles/components/loading.css. */
const BAR_DELAY = 150;

const root = document.documentElement;
const byId = (id: string) => document.getElementById(id) as HTMLElement;
const own = document.querySelector<HTMLScriptElement>('script[data-view-sentences]')!;
const files: Record<View, string> = { sentences: own.dataset.viewSentences!, decks: own.dataset.viewDecks! };
const blocks: Record<View, HTMLElement> = { sentences: byId('sentences'), decks: byId('deck-view') };

const heading = byId('content');
const status = byId(LOADING_STATUS_ID);
/** The page is built with the heading, trail and title of the sentence view; the decks write their own over them. */
const built = { heading: heading.textContent, trail: byId(TRAIL_ID).outerHTML, title: document.title };

let shown: { name: View; view: PracticeView } | null = null;
let turn = 0;
let announcing = 0;

/** The view of the current address; an address naming none is replaced by the sentence form's. */
function current(): View {
	const view = viewOf(location.hash);
	if (view) return view;
	history.replaceState(null, '', location.pathname + location.search);
	return 'sentences';
}

function begin(name: View): void {
	root.removeAttribute('data-failed');
	root.setAttribute('data-loading', name);
	window.clearTimeout(announcing);
	status.textContent = '';
	announcing = window.setTimeout(() => {
		// A script that failed has ended the loading in app/loading.ts.
		if (root.hasAttribute('data-loading')) status.textContent = byId(LOADING_BAR_ID).getAttribute('aria-label');
	}, BAR_DELAY);
}

function end(): void {
	window.clearTimeout(announcing);
	status.textContent = '';
	root.removeAttribute('data-loading');
	root.removeAttribute('data-first');
}

function load(name: View): Promise<PracticeView> {
	if (!document.querySelector(`script[data-view="${name}"]`)) {
		const script = document.createElement('script');
		script.type = 'module';
		script.dataset.view = name;
		script.src = files[name];
		document.head.appendChild(script);
	}
	return whenRegistered(name);
}

function show(name: View, view: PracticeView, draw: () => void): void {
	const before = shown;
	if (before && before.name === name) return draw();
	if (before) {
		before.view.leave();
		blocks[before.name].hidden = true;
		heading.textContent = built.heading;
		byId(TRAIL_ID).outerHTML = built.trail;
		document.title = built.title;
		window.scrollTo(0, 0);
	}
	shown = { name, view };
	byId('no-script').hidden = true;
	blocks[name].hidden = false;
	const focused = document.activeElement;
	draw();
	if (before && (document.activeElement === focused || document.activeElement === document.body)) heading.focus();
}

async function open(): Promise<void> {
	const mine = ++turn;
	const name = current();
	begin(name);
	const view = await load(name);
	if (mine !== turn) return;
	const draw = await view.prepare(location.hash);
	if (mine !== turn) return;
	end();
	show(name, view, draw);
}

keepInstalling();
window.addEventListener('hashchange', () => void open());

// The browser loads the page anew for a link to it without a fragment, such as the menu's to the sentence form.
document.addEventListener('click', (event) => {
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	const link = (event.target as Element).closest('a');
	if (!link || link.hash || link.origin !== location.origin || link.pathname !== location.pathname) return;
	event.preventDefault();
	if (location.href !== link.href) history.pushState(null, '', link.href);
	void open();
});

void open();
