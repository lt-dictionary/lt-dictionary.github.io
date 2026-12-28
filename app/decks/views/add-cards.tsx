import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';

import { type EntryForms, formsOf } from '../../../shared/decks/entry-forms';
import { added, ADDING_LABELS as A, allHeld, full, noCards, WAY_NAMES } from '../../../shared/decks/labels';
import { type AddResult, addCardsTo, CARD_LIMIT, type Deck } from '../../../shared/decks/store';
import { cardsInWay, keyInWay, type Way } from '../../../shared/decks/ways';
import { ADD_SELECTED, CLOSE } from '../../../shared/icons';
import { PARTS_OF_SPEECH } from '../../../shared/parts-of-speech';
import type { SearchField } from '../../../shared/search-field';
import type { SearchRecord } from '../../../shared/search/match';
import { DECK_LABELS as L } from '../../labels';
import { cryptoRandom } from '../../practice/session';
import { today } from '../../sentences/progress';
import { Button } from '../../ui/button';
import { Radios } from '../../ui/radios';
import { entryOf, hasForms } from '../word-kinds';
import { loadWord } from '../words';
import type { Act } from './deck-cards';
import { FormTables } from './form-tables';
import { WordSearch } from './word-search';

/** The id of the button that opens the panel. */
export const OPEN_ADD_CARDS = 'open-add-cards';

type Word = { partOfSpeech: string; forms: EntryForms };
/** `at`: beside the search field, or beside the button `Pridėti pasirinktas` when the focus stays on it, screens below the field. */
type Remark = { text: string; at: 'field' | 'button' };

const NONE: ReadonlySet<string> = new Set();

type Props = { deck: Deck; act: Act; autoFocus: boolean; onClose: () => void };

/** The panel that adds cards to the deck on the page, whichever deck is current: a way of answering, a word, its forms. */
export function AddCards({ deck, act, autoFocus, onClose }: Props) {
	const [way, setWay] = useState<Way>('typing');
	const [word, setWord] = useState<Word | null>(null);
	const [picked, setPicked] = useState(NONE);
	const [remark, setRemark] = useState<Remark | null>(null);
	const field = useRef<SearchField>(null) as { current: SearchField | null };
	const heading = useRef<HTMLHeadingElement>(null);
	const actions = useRef<HTMLDivElement>(null);
	const request = useRef(0);

	useLayoutEffect(() => {
		if (word) heading.current!.focus();
	}, [word]);
	useRoomForActions(actions);

	const choose = (record: SearchRecord) => {
		const current = ++request.current;
		field.current!.setChoice('');
		setWord(null);
		setPicked(NONE);
		setRemark({ text: L.loadingForms, at: 'field' });
		loadWord(entryOf(record)).then(
			(forms) => {
				if (current !== request.current) return;
				setRemark(null);
				setWord({ partOfSpeech: PARTS_OF_SPEECH[record.p] || '', forms });
			},
			() => {
				if (current === request.current) setRemark({ text: L.formsFailed, at: 'field' });
			}
		);
	};

	const pick = useCallback((cells: string[], on: boolean) => {
		setPicked((before) => {
			const after = new Set(before);
			for (const cell of cells) {
				if (on) after.add(cell);
				else after.delete(cell);
			}
			return after;
		});
	}, []);

	const heldKeys = new Set(deck.cards.map((card) => card.key));
	const held = (form: Parameters<typeof keyInWay>[1]) => heldKeys.has(keyInWay(way, form));

	const add = ({ forms }: Word) => {
		const refuse = (text: string) => setRemark({ text, at: 'button' });
		const all = formsOf(forms);
		const free = all.filter((form) => !held(form));
		const chosen = free.filter((form) => picked.has(form.cell));
		if (!chosen.length) return refuse(free.length ? A.noneSelected : allHeld(deck.name));
		const cards = cardsInWay(way, chosen, all, cryptoRandom);
		if (!cards.length) return refuse(noCards(way));
		let result = null as AddResult | null;
		const stored = act((state) => {
			result = addCardsTo(state, deck.id, cards, today());
			return result ? result.state : state;
		});
		if (!result) return;
		if (!stored) return refuse(L.saveFailed);
		if (result.full) return refuse(full(deck.name, CARD_LIMIT));
		if (!result.added) return refuse(allHeld(deck.name));
		setWord(null);
		setPicked(NONE);
		setRemark({ text: added(result.added, deck.name), at: 'field' });
		field.current!.focus();
	};

	return (
		<section class="add-cards settings" aria-label={L.addCards}>
			<Radios
				name="add-way"
				legend={A.way}
				options={WAY_NAMES}
				chosen={way}
				onChoose={(chosen) => {
					setWay(chosen);
					setRemark(null);
				}}
			/>
			<WordSearch id="add-cards-search" label={L.findWord} accept={hasForms} autoFocus={autoFocus} fieldRef={field} onChoose={choose} />
			<PanelRemark remark={remark} at="field" />
			{word ? (
				<>
					<h2 ref={heading} tabIndex={-1}>
						<span lang="lt">{word.forms.baseForm}</span> <span class="part-of-speech">{word.partOfSpeech}</span>
					</h2>
					<FormTables key={word.forms.entry} forms={word.forms} held={held} picked={picked} onPick={pick} />
				</>
			) : null}
			<div ref={actions} class="add-cards-actions">
				<PanelRemark remark={remark} at="button" />
				<p class="button-row">
					{word ? (
						<Button kind="filled" icon={ADD_SELECTED} onClick={() => add(word)}>
							{A.addSelected}
						</Button>
					) : null}
					<Button kind="outlined" icon={CLOSE} onClick={onClose}>
						{A.close}
					</Button>
				</p>
			</div>
		</section>
	);
}

let drawn = 0;

/** A live region, there before its text. Each remark is a new element, so that the same one said twice is announced twice. */
function PanelRemark({ remark, at }: { remark: Remark | null; at: Remark['at'] }) {
	const key = useRef({ remark, id: 0 });
	if (key.current.remark !== remark) key.current = { remark, id: ++drawn };
	return (
		<p class="message" role="status" aria-live="polite">
			{remark && remark.at === at ? <span key={key.current.id}>{remark.text}</span> : null}
		</p>
	);
}

/**
 * Keeps a focused checkbox above the buttons, which stay at the bottom of the window. Measured, since
 * the buttons take two lines on a phone and a remark may stand above them.
 */
function useRoomForActions(actions: { current: HTMLElement | null }) {
	useLayoutEffect(() => {
		const root = document.documentElement;
		const measure = () => (root.style.scrollPaddingBottom = `${actions.current!.offsetHeight}px`);
		measure();
		window.addEventListener('resize', measure);
		return () => {
			window.removeEventListener('resize', measure);
			root.style.scrollPaddingBottom = '';
		};
	});
}
