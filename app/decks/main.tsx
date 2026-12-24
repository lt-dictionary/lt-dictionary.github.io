/**
 * The deck list, each deck's page and the study sessions over it: the views `#/decks` and
 * `#/decks/<deck id>` of the practice page.
 */
import { render } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

import { today } from '../sentences/progress';
import { DECK_LABELS as L } from '../labels';
import { DECKS_ROUTE, deckIdOf, TRAIL_ID } from '../routes';
import { type Deck, type Decks, STORAGE_KEY } from '../../shared/decks/store';
import { trail } from '../../shared/trail';
import type { OpenCard } from '../practice/exercise';
import { finished, type Session } from '../practice/session';
import { openCard } from './cards';
import { change, load, message, sessions, view } from './page';
import { recordResults } from './store';
import { type Act, DECK_HEADING, DeckCards } from './views/deck-cards';
import { DeckList } from './views/deck-list';
import { SessionCard } from './views/session-card';
import { SessionBlock } from './views/setup';
import { Summary } from './views/summary';

type View =
	| { kind: 'none' }
	| { kind: 'list'; state: Decks }
	| { kind: 'deck'; deck: Deck }
	| { kind: 'card'; deck: Deck; card: OpenCard; session: Session; step: number }
	| { kind: 'summary'; deck: Deck; session: Session };

const heading = document.getElementById(DECK_HEADING) as HTMLElement;
const intro = document.getElementById('intro') as HTMLElement;
const listTitle = `${L.title} – lt-dictionary`;
/** The trail's first step, the home page, as the page was built with it. */
const homeLink = (document.getElementById(TRAIL_ID) as HTMLElement).querySelector('a') as HTMLAnchorElement;
const HOME = { text: homeLink.textContent || '', href: homeLink.getAttribute('href') || '' };

function routed(): View {
	const state = load();
	if (!state) return { kind: 'none' };
	const id = deckIdOf(location.hash);
	if (!id) return { kind: 'list', state };
	const deck = state.decks.filter((d) => d.id === id)[0];
	if (!deck) {
		history.replaceState(null, '', location.pathname + DECKS_ROUTE);
		return { kind: 'list', state };
	}
	return { kind: 'deck', deck };
}

/** Numbers the cards a session shows, so that each one is a new component with a fresh answer field. */
let step = 0;

function DecksPage() {
	const [current, setView] = useState<View>(routed);
	const [focusAfter, setFocusAfter] = useState<string | null>(null);
	const shown = useRef(current.kind);
	shown.current = current.kind;

	useEffect(() => {
		const onHash = () => {
			message.textContent = '';
			setView(routed());
			setFocusAfter(DECK_HEADING);
		};
		const onStorage = (event: StorageEvent) => {
			if ((event.key === STORAGE_KEY || event.key === null) && (shown.current === 'none' || shown.current === 'list' || shown.current === 'deck')) setView(routed());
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
		message.textContent = '';
		if (!change(edit)) return setView({ kind: 'none' });
		setView(routed());
		if (focus) setFocusAfter(focus);
	};

	const show = (deck: Deck) => (session: Session) => {
		if (finished(session)) {
			sessions.clear(deck.id);
			change((state) => recordResults(state, deck.id, session.first, today()));
			return setView({ kind: 'summary', deck, session });
		}
		sessions.save(session);
		const next = deck.cards.filter((card) => card.key === session.queue[0])[0];
		const card = next && openCard(next);
		if (!card) {
			sessions.clear(deck.id);
			setFocusAfter(DECK_HEADING);
			return setView(routed());
		}
		setView({ kind: 'card', deck, card, session, step: ++step });
	};

	switch (current.kind) {
		case 'none':
			return null;
		case 'list':
			return <DeckList state={current.state} act={act} focus={setFocusAfter} />;
		case 'deck':
			return <DeckView deck={current.deck} act={act} onShow={show(current.deck)} />;
		case 'card':
			return <SessionCard key={current.step} card={current.card} session={current.session} onShow={show(current.deck)} />;
		case 'summary':
			return <Summary deck={current.deck} session={current.session} onShow={show(current.deck)} onBack={() => {
						setView(routed());
						setFocusAfter(DECK_HEADING);
					}} />;
	}
}

function DeckView({ deck, act, onShow }: { deck: Deck; act: Act; onShow: (session: Session) => void }) {
	return (
		<>
			<h2>{`${L.cardsHeading} (${deck.cards.length})`}</h2>
			{deck.cards.some(openCard) ? <SessionBlock key={deck.id} deck={deck} onShow={onShow} /> : deck.cards.length ? null : <p>{L.noCards}</p>}
			<DeckCards deck={deck} act={act} say={(text) => (message.textContent = text)} />
			<p class="actions">
				<a href={DECKS_ROUTE}>{L.allDecks}</a>
			</p>
		</>
	);
}

(document.getElementById('no-script') as HTMLElement).hidden = true;
(document.getElementById('deck-view') as HTMLElement).hidden = false;
render(<DecksPage />, view);
