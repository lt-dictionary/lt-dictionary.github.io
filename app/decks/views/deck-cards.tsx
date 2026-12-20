import { useEffect, useRef, useState } from 'preact/hooks';

import { today } from '../../sentences/progress';
import { cardCount, DECK_LABELS as L } from '../../labels';
import { entryOf, type SearchRecord, type WordKind } from '../../search/match';
import { collapseRow } from '../collapse';
import { type Group, groupsOf, idOf } from '../groups';
import { cardWords, commonWords, isPronoun, isVocative, joinWords, MAX_ADJECTIVES, rebuild, replaceCards, setCards, type Word } from '../phrase';
import { type Card, type Deck, type Decks, removeCard } from '../store';
import { cellsOf, loadWords } from '../words';
import { Mark } from './card-text';
import { IconButton } from './icon-button';
import { AddWord, PronounSelect } from './word-search';

/** Applies a change to the stored decks, redraws the page and, when given, focuses the element with that id. */
export type Act = (edit: (state: Decks) => Decks, focus?: string) => void;

export const DECK_HEADING = 'content';
const removeId = (card: Card) => idOf('remove', card.key);
/** Ids of a word's remove button and of the add buttons, in the scope of a group (its entry) or of a card (its key). */
const dropId = (scope: string, entry: string) => idOf('drop', `${scope}+${entry}`);
const addId = (scope: string, kind: WordKind) => idOf(`add-${kind}`, scope);
const togetherId = (group: Group) => idOf('together', group.entry);

/**
 * Whether the noun is plural-only, so that its base form takes the words' nominative plural as on
 * the website. The page fetches no noun page to know it: a plural-only noun's base form is its
 * nominative plural, so a group without a singular card whose nominative plural card reads as the
 * heading is taken as one. Without such a card the words take the nominative singular.
 */
const pluralOnly = (group: Group) =>
	!group.cards.some((card) => /^declension\.singular\./.test(card.cell)) &&
	group.cards.some((card) => card.cell === 'declension.plural.nominative' && (card.parts ? card.parts[card.parts.length - 1].forms : card.forms).indexOf(group.heading) >= 0);

const editable = (group: Group) => group.cards.every((card) => cardWords(card) !== null);
const entries = (words: Word[]) => words.map((word) => word.entry);
/** Rebuilt words: the pronoun stays first, a new adjective or participle goes last. */
const withWord = (held: string[], entry: string) => (isPronoun(entry) ? [entry, ...held] : [...held, entry]);

type Props = { deck: Deck; act: Act; say: (text: string) => void };

export function DeckCards({ deck, act, say }: Props) {
	const removing = useRef(new Set<string>());
	const busy = useRef(false);
	const [unchecked, setUnchecked] = useState<string[]>([]);
	const [joining, setJoining] = useState<string | null>(null);

	const remove = (card: Card, focusAfter: string) => {
		if (removing.current.has(card.key)) return;
		removing.current.add(card.key);
		const row = (document.getElementById(removeId(card)) as HTMLElement).closest('tr') as HTMLTableRowElement;
		collapseRow(row).then(() => {
			removing.current.delete(card.key);
			act((s) => removeCard(s, deck.id, card.key, today()), focusAfter);
		});
	};

	/**
	 * Rebuilds the cards of `scope` with the words `wordsOf` gives each: loads the entry pages of
	 * words a card does not hold yet, then writes every rebuilt card at once. Resolves to false when
	 * nothing was written.
	 */
	const rewrite = async (group: Group, scope: Card[], wordsOf: (card: Card) => string[], dropRepeated: boolean, focus: (rebuilt: Map<string, Card>) => string): Promise<boolean> => {
		if (busy.current) return false;
		busy.current = true;
		try {
			const needed: string[] = [];
			for (const card of scope) {
				const held = entries(cardWords(card)!);
				for (const entry of wordsOf(card)) if (held.indexOf(entry) < 0 && !(isVocative(card) && isPronoun(entry)) && needed.indexOf(entry) < 0) needed.push(entry);
			}
			try {
				await loadWords(needed);
			} catch {
				say(L.formsFailed);
				return false;
			}
			const plural = pluralOnly(group);
			const rebuilt = new Map<string, Card>();
			for (const card of scope) {
				const next = rebuild(card, wordsOf(card), cellsOf, plural);
				if (!next) {
					say(L.noForms);
					return false;
				}
				rebuilt.set(card.key, next);
			}
			let refused = false;
			act((state) => {
				const stored = state.decks.filter((d) => d.id === deck.id)[0];
				const cards = stored && replaceCards(stored.cards, rebuilt, dropRepeated);
				if (!cards) {
					refused = true;
					return state;
				}
				return setCards(state, deck.id, cards, today());
			}, focus(rebuilt));
			if (refused) say(L.repeated);
			return !refused;
		} finally {
			busy.current = false;
		}
	};

	const check = (group: Group, on: boolean) => {
		if (!on) return setUnchecked([...unchecked, group.entry]);
		const join = joinWords(group.cards);
		const done = () => setUnchecked(unchecked.filter((entry) => entry !== group.entry));
		if (commonWords(group.cards)) return done();
		if (join.lost.length || join.gone) return setJoining(group.entry);
		rewrite(group, group.cards, () => join.entries, true, () => togetherId(group)).then((written) => written && done());
	};

	const confirmJoin = (group: Group) => {
		setJoining(null);
		const join = joinWords(group.cards);
		rewrite(group, group.cards, () => join.entries, true, () => togetherId(group)).then((written) => written && setUnchecked(unchecked.filter((entry) => entry !== group.entry)));
	};

	const cancelJoin = (group: Group) => {
		setJoining(null);
		document.getElementById(togetherId(group))?.focus();
	};

	return (
		<>
			{groupsOf(deck.cards).map((group) => {
				const words = editable(group) ? commonWords(group.cards) : null;
				const together = !!words && unchecked.indexOf(group.entry) < 0;
				return (
					<WordGroup
						key={group.entry}
						group={group}
						editing={editable(group) ? { words: together ? words : null, joining: joining === group.entry } : null}
						remove={remove}
						check={(on) => check(group, on)}
						confirmJoin={() => confirmJoin(group)}
						cancelJoin={() => cancelJoin(group)}
						changeAll={(next, focus) => rewrite(group, group.cards, () => next, false, () => focus)}
						changeCard={(card, next, focus) => rewrite(group, [card], () => next, false, (rebuilt) => focus(rebuilt.get(card.key)!.key))}
					/>
				);
			})}
		</>
	);
}

type Editing = { words: Word[] | null; joining: boolean };
type GroupProps = {
	group: Group;
	/** Null for a group whose words cannot change; `words` are the group's, or null when each card shows its own. */
	editing: Editing | null;
	remove: (card: Card, focusAfter: string) => void;
	check: (on: boolean) => void;
	confirmJoin: () => void;
	cancelJoin: () => void;
	changeAll: (entries: string[], focus: string) => void;
	changeCard: (card: Card, entries: string[], focus: (key: string) => string) => void;
};

function WordGroup({ group, editing, remove, check, confirmJoin, cancelJoin, changeAll, changeCard }: GroupProps) {
	const headingId = idOf('word', group.entry);
	const C = L.columns;
	const together = editing?.words ?? null;
	const hasVocative = group.cards.some(isVocative);
	// Checked, the words are in the heading; a vocative card still needs its row to say it has no pronoun.
	const wordsColumn = !!editing && (!together || (hasVocative && together.some((word) => isPronoun(word.entry))));
	const allVocative = group.cards.every(isVocative);
	return (
		<section class="word-group" aria-labelledby={headingId}>
			<div class="word-line">
				{together ? (
					<Words
						scope={group.entry}
						words={together}
						pronounSlot={allVocative ? 'none' : 'open'}
						onChange={(next, focus) => changeAll(next, focus(group.entry))}
					/>
				) : null}
				<h3 id={headingId} tabIndex={-1} lang="lt">
					{group.heading}
				</h3>
			</div>
			{editing ? (
				<p class="together">
					<label>
						<input type="checkbox" id={togetherId(group)} checked={!!together} onChange={(event) => check((event.target as HTMLInputElement).checked)} /> {L.together}
					</label>
				</p>
			) : null}
			{editing?.joining ? <JoinConfirm group={group} confirm={confirmJoin} cancel={cancelJoin} /> : null}
			<div class="table-scroll" role="region" tabindex={0} aria-label={`${L.cardsHeading}: ${group.heading}`}>
				<table class="cards">
					<thead>
						<tr>
							<th scope="col">{C.label}</th>
							{wordsColumn ? <th scope="col">{C.words}</th> : null}
							<th scope="col">{C.forms}</th>
							<th scope="col">{C.mark}</th>
							<th scope="col">
								<span class="visually-hidden">{C.actions}</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{group.cards.map((card, index) => {
							// The focus goes to the card that takes the removed one's place in this table, or to the one before it.
							const next = group.cards[index + 1] ?? group.cards[index - 1];
							const focusAfter = next ? removeId(next) : DECK_HEADING;
							return (
								<tr key={card.key}>
									<td>
										<div class="cell">{card.label}</div>
									</td>
									{wordsColumn ? (
										<td>
											<div class="cell">
												{together ? (
													<Words scope={card.key} words={cardWords(card)!} pronounSlot={isVocative(card) ? 'vocative' : 'open'} />
												) : (
													<Words
														scope={card.key}
														words={cardWords(card)!}
														pronounSlot={isVocative(card) ? 'vocative' : 'open'}
														onChange={(entries, focus) => changeCard(card, entries, focus)}
													/>
												)}
											</div>
										</td>
									) : null}
									<td lang="lt" class="forms">
										<div class="cell">
											{card.forms.map((form, i) => (
												<span key={i}>
													{i ? ', ' : ''}
													<span class="form">{form}</span>
												</span>
											))}
										</div>
									</td>
									<td>
										<div class="cell">
											<Mark card={card} />
										</div>
									</td>
									<td>
										<div class="cell">
											<IconButton icon="remove" id={removeId(card)} label={`${L.remove}: ${card.forms.join(', ')} (${card.label})`} onClick={() => remove(card, focusAfter)} />
										</div>
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
		</section>
	);
}

type WordsProps = {
	/** The group's entry or the card's key, so that the buttons' ids are unique on the page. */
	scope: string;
	words: Word[];
	/** `open`: the pronoun, or the button to add one when the words change here; `vocative`: `–`, since no pronoun has a vocative; `none`: nothing. */
	pronounSlot: 'open' | 'vocative' | 'none';
	/** Absent for words shown but not changed here. `focus` gives the id to focus after the change in the scope it is given, since a card's key changes. */
	onChange?: (entries: string[], focus: (scope: string) => string) => void;
};

/** The words before the noun, each with its remove button, and the buttons to add a pronoun and an adjective or participle. */
function Words({ scope, words, pronounSlot, onChange }: WordsProps) {
	const held = entries(words);
	const pronoun = words.filter((word) => isPronoun(word.entry))[0];
	const others = words.filter((word) => !isPronoun(word.entry));
	const chip = (word: Word) => (
		<span class="word-chip" key={word.entry}>
			<span lang="lt">{word.shown}</span>
			{onChange ? (
				<IconButton
					icon="remove"
					id={dropId(scope, word.entry)}
					label={`${L.removeWord}: ${word.shown}`}
					onClick={() => onChange(held.filter((entry) => entry !== word.entry), (next) => addId(next, isPronoun(word.entry) ? 'pronoun' : 'adjective'))}
				/>
			) : null}
		</span>
	);
	const add = (kind: WordKind) =>
		!onChange ? null : kind === 'pronoun' ? (
			<PronounSelect id={addId(scope, kind)} onChoose={(entry) => onChange(withWord(held, entry), (next) => dropId(next, entry))} />
		) : (
			<AddWord held={held} id={addId(scope, kind)} onChoose={(record: SearchRecord) => onChange(withWord(held, entryOf(record)), (next) => dropId(next, entryOf(record)))} />
		);
	return (
		<span class="words">
			{pronounSlot === 'vocative' ? (
				<span class="no-pronoun">
					<span aria-hidden="true">–</span>
					<span class="visually-hidden">{L.noPronoun}</span>
				</span>
			) : pronounSlot === 'open' ? (
				pronoun ? chip(pronoun) : add('pronoun')
			) : null}
			{others.map(chip)}
			{others.length < MAX_ADJECTIVES ? add('adjective') : null}
		</span>
	);
}

function JoinConfirm({ group, confirm, cancel }: { group: Group; confirm: () => void; cancel: () => void }) {
	const join = joinWords(group.cards);
	const textId = idOf('join', group.entry);
	const button = useRef<HTMLButtonElement>(null);
	useEffect(() => button.current?.focus(), []);
	const words = join.lost.map((loss) => `${loss.word.shown} (${cardCount(loss.cards)})`).join(', ');
	return (
		<div class="join" role="group" aria-labelledby={textId}>
			<p id={textId}>
				{join.lost.length ? `${L.dropWords} ${words}.` : null}
				{join.lost.length && join.gone ? ' ' : null}
				{join.gone ? `${L.dropCards} ${join.gone}.` : null}
			</p>
			<p class="actions">
				<button type="button" ref={button} onClick={confirm}>
					{L.join}
				</button>{' '}
				<button type="button" onClick={cancel}>
					{L.cancel}
				</button>
			</p>
		</div>
	);
}
