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
import type { AnswerResult, StoredCard } from '../../shared/decks/cards';
import { type Deck, type Decks, STORAGE_KEY } from '../../shared/decks/store';
import { ADD } from '../../shared/icons';
import { trail } from '../../shared/trail';
import { Button } from '../ui/button';
import { Message } from '../ui/message';
import type { OpenCard } from '../practice/exercise';
import { gradeOf } from '../practice/result';
import { scheduleOf } from '../practice/schedule';
import { answer, asNew, finished, type Session, withoutCard } from '../practice/session';
import { openCard } from './cards';
import { askCopying, startCopying, stopCopying } from './copying';
import { askKeeping, type Keeping } from './keeping';
import { change, load, sessions, settings as settingsKept } from './page';
import { displayOf, type Settings, SETTINGS_KEY } from './settings';
import { answering, type DeckEdit, editDeck, erasingResults, recordingKept, removing, retiring } from './store';
import { AddCards, OPEN_ADD_CARDS } from './views/add-cards';
import { type Act, DECK_HEADING, DeckCards } from './views/deck-cards';
import type { CardAct } from './views/card-menu';
import { CardDisplay } from './views/display';
import { DeckHead, type Editing, Updated } from './views/deck-head';
import { DeckProgress } from './views/deck-progress';
import { DeckList } from './views/deck-list';
import { SessionCard } from './views/session-card';
import { SessionBlock } from './views/setup';
import { Summary } from './views/summary';

type View =
	| { kind: 'none' }
	| { kind: 'list'; state: Decks }
	| { kind: 'deck'; deck: Deck; current: boolean }
	| { kind: 'card'; deck: Deck; stored: StoredCard; card: OpenCard; session: Session; step: number }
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

/** Asked before the view is drawn, so that nothing moves when the browser answers. */
let keepingAtFirst: Keeping = 'unknown';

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

const CARD_ACTS: Record<CardAct, { edit: (key: string, today: string) => DeckEdit; after: (session: Session, key: string) => Session }> = {
	retire: { edit: retiring, after: (session, key) => withoutCard(session, key, false) },
	erase: { edit: erasingResults, after: asNew },
	remove: { edit: removing, after: (session, key) => withoutCard(session, key, true) }
};

/** The message again, changed by a space nobody sees: a live region does not announce the text it already holds. */
const anew = (text: string, before: string) => (text === before ? `${text}\u00a0` : text);

/** Numbers the cards a session shows, so that each one is a new component with a fresh answer field. */
let step = 0;

function DecksPage() {
	const [{ view: current, message }, setPage] = useState<Page>(routed);
	const [settings, setSettings] = useState<Settings>(settingsKept.load);
	const [keeping, setKeeping] = useState(keepingAtFirst);
	const [focusAfter, setFocusAfter] = useState<string | null>(null);
	const shown = useRef(current.kind);
	shown.current = current.kind;
	const say = (text: string) => setPage((page) => ({ ...page, message: anew(text, page.message) }));

	// A layout effect, which runs with the first drawing: the address may change before the page is painted.
	useLayoutEffect(() => {
		const onHash = () => {
			if (viewOf(location.hash) !== 'decks') return;
			address = location.hash;
			setPage(routed());
			setFocusAfter(DECK_HEADING);
		};
		const redraw = () => {
			if (shown.current === 'card' || shown.current === 'summary') return;
			const next = routed();
			setPage((page) => ({ view: next.view, message: next.message || page.message }));
		};
		const onStorage = (event: StorageEvent) => {
			if (event.key === SETTINGS_KEY) return setSettings(settingsKept.load());
			if (event.key === STORAGE_KEY || event.key === null) redraw();
		};
		// A tab left open overnight still shows what the day before asked for.
		const onVisible = () => document.visibilityState === 'visible' && redraw();
		window.addEventListener('hashchange', onHash);
		window.addEventListener('storage', onStorage);
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			window.removeEventListener('hashchange', onHash);
			window.removeEventListener('storage', onStorage);
			document.removeEventListener('visibilitychange', onVisible);
		};
	}, []);

	const deckName = current.kind === 'deck' || current.kind === 'card' || current.kind === 'summary' ? current.deck.name : null;
	useLayoutEffect(() => {
		heading.textContent = deckName ?? L.title;
		(document.getElementById(TRAIL_ID) as HTMLElement).outerHTML = trail(deckName === null ? [HOME, { text: L.title }] : [HOME, { text: L.title, href: DECKS_ROUTE }, { text: deckName }], TRAIL_ID);
		document.title = deckName ? `${deckName} – lt-dictionary` : listTitle;
		intro.hidden = deckName !== null;
	}, [deckName]);

	// The trail above names the deck while a card is shown; the heading stays for screen readers.
	const cardShown = current.kind === 'card';
	useLayoutEffect(() => {
		heading.classList.toggle('visually-hidden', cardShown);
		return () => heading.classList.remove('visually-hidden');
	}, [cardShown]);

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

	/** Makes a change in the stored deck and in the session's own copy, which another tab's changes must not reach. */
	const changeBoth = (deck: Deck, edit: DeckEdit) => ({ deck: edit(deck), problem: change((decks) => editDeck(decks, deck.id, edit)).problem });

	const show = (deck: Deck, said = '') => (session: Session) => {
		if (finished(session)) {
			sessions.clear(deck.id);
			return setPage({ view: { kind: 'summary', deck, session }, message: said });
		}
		sessions.save(session);
		const stored = deck.cards.filter((card) => card.key === session.queue[0])[0];
		const card = stored && openCard(stored);
		if (!card) {
			sessions.clear(deck.id);
			setFocusAfter(DECK_HEADING);
			return setPage(routed());
		}
		setPage({ view: { kind: 'card', deck, stored, card, session, step: ++step }, message: said });
	};

	const begin = (deck: Deck) => ({ unrecorded, ...session }: Session) => {
		if (!unrecorded) return show(deck)(session);
		const recorded = changeBoth(deck, recordingKept(unrecorded, new Date()));
		show(recorded.deck, recorded.problem)(session);
	};

	const answered = (deck: Deck, session: Session) => (result: AnswerResult) => {
		const now = new Date();
		const { deck: next, problem } = changeBoth(deck, answering(session.queue[0], result, now));
		const schedule = (key: string) => {
			const card = next.cards.filter((other) => other.key === key)[0];
			return card && scheduleOf(card, now);
		};
		show(next, problem)(answer(session, gradeOf(result), schedule, now));
	};

	const changeSettings = (next: Settings) => {
		settingsKept.save(next);
		setSettings(next);
	};

	const actOnCard = (deck: Deck, key: string) => (act: CardAct, session: Session) => {
		const { edit, after } = CARD_ACTS[act];
		const applied = edit(key, today());
		const { problem } = change((decks) => editDeck(decks, deck.id, applied));
		if (problem) return say(problem);
		const next = after(session, key);
		const said = anew(L.did[act], message);
		if (next.cards.length) return show(applied(deck), said)(next);
		sessions.clear(deck.id);
		const page = routed();
		setPage({ ...page, message: page.message || said });
		setFocusAfter(DECK_HEADING);
	};

	const back = () => {
		setPage(routed());
		setFocusAfter(DECK_HEADING);
	};

	return (
		<CardDisplay.Provider value={displayOf(settings)}>
			<Message text={message} />
			{current.kind === 'none' ? null : (
				<section id="decks" class="decks">
					{current.kind === 'list' ? (
						<DeckList state={current.state} act={act} focus={setFocusAfter} keeping={keeping} onKept={() => setKeeping('kept')} say={say} />
					) : current.kind === 'deck' ? (
						<DeckView key={current.deck.id} deck={current.deck} current={current.current} act={act} focus={setFocusAfter} say={say} onShow={begin(current.deck)} />
					) : current.kind === 'card' ? (
						<SessionCard
							step={current.step}
							card={current.card}
							schedule={scheduleOf(current.stored, new Date())}
							session={current.session}
							settings={settings}
							onSettings={changeSettings}
							onWords={(session) => setPage((page) => (page.view.kind === 'card' ? { ...page, view: { ...page.view, session } } : page))}
							onAnswered={answered(current.deck, current.session)}
							onAct={actOnCard(current.deck, current.session.queue[0])}
						/>
					) : (
						<Summary deck={current.deck} session={current.session} onShow={show(current.deck)} onBack={back} />
					)}
				</section>
			)}
		</CardDisplay.Provider>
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
			<DeckProgress deck={deck} />
			{deck.cards.some(openCard) ? <SessionBlock deck={deck} act={act} onShow={onShow} /> : deck.cards.length ? null : <p>{L.noCards}</p>}
			<DeckCards deck={deck} act={act} say={say} />
		</>
	);
}

const container = document.getElementById('deck-page') as HTMLElement;
let mounted = false;

registerView('decks', {
	prepare: (hash) =>
		Promise.all([askKeeping(), mounted ? undefined : askCopying()]).then(([keeping]) => () => {
			keepingAtFirst = keeping;
			// Between the addresses of the decks the mounted page finds its way itself.
			if (mounted) return;
			mounted = true;
			address = hash;
			render(<DecksPage />, container);
			startCopying();
		}),
	leave: () => {
		mounted = false;
		stopCopying();
		render(null, container);
	}
});
