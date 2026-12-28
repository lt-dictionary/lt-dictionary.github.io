/**
 * The deck list, each deck's page and the study sessions over it: the views `#/decks` and
 * `#/decks/<deck id>` of the practice page.
 */
import { render } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { today } from '../sentences/progress';
import { DECK_LABELS as L } from '../labels';
import { DECKS_ROUTE, deckIdOf, TRAIL_ID, viewOf } from '../routes';
import { registerView } from '../view';
import { type Deck, type Decks, STORAGE_KEY } from '../../shared/decks/store';
import { ADD } from '../../shared/icons';
import { trail } from '../../shared/trail';
import { Button } from '../ui/button';
import { Message } from '../ui/message';
import type { OpenCard } from '../practice/exercise';
import { finished, type Session } from '../practice/session';
import { openCard } from './cards';
import { change, load, sessions } from './page';
import { recordResults } from './store';
import { AddCards, OPEN_ADD_CARDS } from './views/add-cards';
import { type Act, DECK_HEADING, DeckCards } from './views/deck-cards';
import { DeckHead, type Editing, Updated } from './views/deck-head';
import { DeckList } from './views/deck-list';
import { SessionCard } from './views/session-card';
import { SessionBlock } from './views/setup';
import { Summary } from './views/summary';

type View =
	| { kind: 'none' }
	| { kind: 'list'; state: Decks }
	| { kind: 'deck'; deck: Deck; current: boolean }
	| { kind: 'card'; deck: Deck; card: OpenCard; session: Session; step: number }
	| { kind: 'summary'; deck: Deck; session: Session };

/** A view and the message above it. */
type Page = { view: View; message: string };

const heading = document.getElementById(DECK_HEADING) as HTMLElement;
const intro = document.getElementById('intro') as HTMLElement;
const listTitle = `${L.title} – lt-dictionary`;
/** The trail's first step, the home page, as the page was built with it. */
const homeLink = (document.getElementById(TRAIL_ID) as HTMLElement).querySelector('a') as HTMLAnchorElement;
const HOME = { text: homeLink.textContent || '', href: homeLink.getAttribute('href') || '' };

/** The fragment of the deck view shown. The page's own may already name the sentence view, which is still loading. */
let address = DECKS_ROUTE;

function routed(): Page {
	const { state, problem } = load();
	if (!state) return { view: { kind: 'none' }, message: problem };
	const id = deckIdOf(address);
	if (!id) return { view: { kind: 'list', state }, message: '' };
	const deck = state.decks.filter((d) => d.id === id)[0];
	if (!deck) {
		if (location.hash === address) history.replaceState(null, '', location.pathname + DECKS_ROUTE);
		address = DECKS_ROUTE;
		return { view: { kind: 'list', state }, message: '' };
	}
	return { view: { kind: 'deck', deck, current: deck.id === state.current }, message: '' };
}

/** Numbers the cards a session shows, so that each one is a new component with a fresh answer field. */
let step = 0;

function DecksPage() {
	const [{ view: current, message }, setPage] = useState<Page>(routed);
	const [focusAfter, setFocusAfter] = useState<string | null>(null);
	const shown = useRef(current.kind);
	shown.current = current.kind;
	const say = (text: string) => setPage((page) => ({ ...page, message: text }));

	// A layout effect, which runs with the first drawing: the address may change before the page is painted.
	useLayoutEffect(() => {
		const onHash = () => {
			if (viewOf(location.hash) !== 'decks') return;
			address = location.hash;
			setPage(routed());
			setFocusAfter(DECK_HEADING);
		};
		const onStorage = (event: StorageEvent) => {
			if ((event.key !== STORAGE_KEY && event.key !== null) || shown.current === 'card' || shown.current === 'summary') return;
			const next = routed();
			setPage((page) => ({ view: next.view, message: next.message || page.message }));
		};
		window.addEventListener('hashchange', onHash);
		window.addEventListener('storage', onStorage);
		return () => {
			window.removeEventListener('hashchange', onHash);
			window.removeEventListener('storage', onStorage);
		};
	}, []);

	const deckName = current.kind === 'deck' || current.kind === 'card' || current.kind === 'summary' ? current.deck.name : null;
	useLayoutEffect(() => {
		heading.textContent = deckName ?? L.title;
		(document.getElementById(TRAIL_ID) as HTMLElement).outerHTML = trail(deckName === null ? [HOME, { text: L.title }] : [HOME, { text: L.title, href: DECKS_ROUTE }, { text: deckName }], TRAIL_ID);
		document.title = deckName ? `${deckName} – lt-dictionary` : listTitle;
		intro.hidden = deckName !== null;
	}, [deckName]);

	useLayoutEffect(() => {
		if (!focusAfter) return;
		const target = document.getElementById(focusAfter);
		if (target) target.focus();
		setFocusAfter(null);
	}, [focusAfter]);

	const act: Act = (edit, focus) => {
		const { state, problem } = change(edit);
		if (!state) {
			setPage({ view: { kind: 'none' }, message: problem });
			return false;
		}
		const next = routed();
		setPage({ view: next.view, message: next.message || problem });
		if (focus) setFocusAfter(focus);
		return !problem;
	};

	const show = (deck: Deck) => (session: Session) => {
		const setView = (view: View) => setPage((page) => ({ ...page, view }));
		if (finished(session)) {
			sessions.clear(deck.id);
			const { state, problem } = change((decks) => recordResults(decks, deck.id, session.first, today()));
			return setPage((page) => ({ view: state ? { kind: 'summary', deck, session } : { kind: 'none' }, message: problem || page.message }));
		}
		sessions.save(session);
		const next = deck.cards.filter((card) => card.key === session.queue[0])[0];
		const card = next && openCard(next);
		if (!card) {
			sessions.clear(deck.id);
			setFocusAfter(DECK_HEADING);
			return setPage(routed());
		}
		setView({ kind: 'card', deck, card, session, step: ++step });
	};

	const back = () => {
		setPage(routed());
		setFocusAfter(DECK_HEADING);
	};

	return (
		<>
			<Message text={message} />
			{current.kind === 'none' ? null : (
				<section id="decks" class="decks">
					{current.kind === 'list' ? (
						<DeckList state={current.state} act={act} focus={setFocusAfter} />
					) : current.kind === 'deck' ? (
						<DeckView key={current.deck.id} deck={current.deck} current={current.current} act={act} focus={setFocusAfter} say={say} onShow={show(current.deck)} />
					) : current.kind === 'card' ? (
						<SessionCard key={current.step} card={current.card} session={current.session} onShow={show(current.deck)} />
					) : (
						<Summary deck={current.deck} session={current.session} onShow={show(current.deck)} onBack={back} />
					)}
				</section>
			)}
		</>
	);
}

type DeckViewProps = { deck: Deck; current: boolean; act: Act; focus: (id: string) => void; say: (text: string) => void; onShow: (session: Session) => void };

function DeckView({ deck, current, act, focus, say, onShow }: DeckViewProps) {
	const [editing, setEditing] = useState<Editing | null>(null);
	const [adding, setAdding] = useState<'closed' | 'open' | 'opened by the learner'>(deck.cards.length ? 'closed' : 'open');
	return (
		<>
			<DeckHead deck={deck} current={current} headingId={DECK_HEADING} editing={editing} setEditing={setEditing} act={act} focus={focus}>
				<p class="meta">
					{current ? <span class="current-mark">{L.current}</span> : null}
					{current ? ' · ' : null}
					<Updated deck={deck} />
				</p>
			</DeckHead>
			{adding === 'closed' ? (
				<p class="open-add-cards">
					<Button kind="outlined" icon={ADD} id={OPEN_ADD_CARDS} onClick={() => setAdding('opened by the learner')}>
						{L.addCards}
					</Button>
				</p>
			) : (
				<AddCards
					deck={deck}
					act={act}
					autoFocus={adding === 'opened by the learner'}
					onClose={() => {
						setAdding('closed');
						focus(OPEN_ADD_CARDS);
					}}
				/>
			)}
			<h2>{`${L.cardsHeading} (${deck.cards.length})`}</h2>
			{deck.cards.some(openCard) ? <SessionBlock deck={deck} onShow={onShow} /> : deck.cards.length ? null : <p>{L.noCards}</p>}
			<DeckCards deck={deck} act={act} say={say} />
		</>
	);
}

const container = document.getElementById('deck-page') as HTMLElement;
let mounted = false;

registerView('decks', {
	prepare: (hash) =>
		Promise.resolve(() => {
			// Between the addresses of the decks the mounted page finds its way itself.
			if (mounted) return;
			mounted = true;
			address = hash;
			render(<DecksPage />, container);
		}),
	leave: () => {
		mounted = false;
		render(null, container);
	}
});
