import { useRef, useState } from 'preact/hooks';

import type { Decks } from '../../../shared/decks/store';
import { CLOSE, DOWNLOAD, UPLOAD } from '../../../shared/icons';
import { DECK_LABELS as L, fileSavedAt, lastSavedAt, outcomeText, placesText } from '../../labels';
import { today } from '../../sentences/progress';
import { Button } from '../../ui/button';
import { Choice } from '../../ui/choice';
import { Dialog } from '../../ui/dialog';
import { type DeckFile, deckFileName, readDeckFile, writeDeckFile } from '../file';
import { saveFile } from '../files';
import { bringsAnything, type DeckOutcome, type Joined, joining } from '../join';
import { load, savingDay } from '../page';
import type { Act } from './deck-cards';

const LOAD_BUTTON = 'load-decks';
/** Ten full decks take less than 2 MB. */
const LARGEST_FILE = 10_000_000;

/** With `FileReader`: Safari before 14 has no `text` on a file. */
const textOf = (file: File) =>
	new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsText(file);
	});

type Asked = { file: DeckFile; joined: Joined };
type Props = { state: Decks; act: Act; say: (text: string) => void };

/** The buttons that save every deck to a file and load such a file, and the window that asks before loading. */
export function DeckFiles({ state, act, say }: Props) {
	const [savedAt, setSavedAt] = useState(savingDay.load);
	const [asked, setAsked] = useState<Asked | null>(null);
	const input = useRef<HTMLInputElement>(null);

	const save = () => {
		const { state: stored, problem } = load();
		if (!stored) return say(problem);
		const day = today();
		saveFile(deckFileName(day), writeDeckFile(stored, day), 'application/json');
		savingDay.save(day);
		setSavedAt(day);
	};

	const open = async (chosen: File) => {
		const file = chosen.size > LARGEST_FILE ? 'unreadable' : await textOf(chosen).then(readDeckFile, () => 'unreadable' as const);
		if (typeof file === 'string') return say(L.file[file]);
		const { state: stored, problem } = load();
		if (!stored) return say(problem);
		const joined = joining(stored, file.decks, new Date());
		if (!bringsAnything(joined)) return say(L.file.nothingNew);
		setAsked({ file, joined });
	};

	const confirm = (file: DeckFile, chosen: string[], expected: Joined) => {
		setAsked(null);
		let outcomes: DeckOutcome[] = [];
		const stored = act((decks) => {
			const joined = joining(decks, file.decks, new Date(), chosen);
			outcomes = joined.decks;
			return joined.state;
		});
		if (!stored) return;
		// Another tab may have taken the place since the window opened.
		const leftOut = outcomes.some((deck, i) => (deck.kind === 'new' ? !deck.loaded && chosen.indexOf(deck.id) >= 0 : deck.kind === 'too large' && expected.decks[i].kind !== 'too large'));
		say(leftOut ? L.file.notAll : L.file.loaded);
	};

	return (
		<div class="deck-files">
			{state.decks.length ? <p>{savedAt ? lastSavedAt(savedAt) : L.file.neverSaved}</p> : null}
			<div class="button-row">
				{state.decks.length ? (
					<Button kind="outlined" icon={DOWNLOAD} onClick={save}>
						{L.file.save}
					</Button>
				) : null}
				<Button kind="outlined" icon={UPLOAD} id={LOAD_BUTTON} onClick={() => input.current!.click()}>
					{L.file.load}
				</Button>
			</div>
			<input
				type="file"
				accept=".json,application/json"
				hidden
				ref={input}
				onChange={({ currentTarget }) => {
					const file = currentTarget.files?.[0];
					if (file) void open(file);
					// Emptied, since choosing the same file again would otherwise be no change.
					currentTarget.value = '';
				}}
			/>
			{asked ? <LoadDialog {...asked} onLoad={(chosen) => confirm(asked.file, chosen, asked.joined)} onCancel={() => setAsked(null)} /> : null}
		</div>
	);
}

function LoadDialog({ file, joined, onLoad, onCancel }: Asked & { onLoad: (chosen: string[]) => void; onCancel: () => void }) {
	const { decks, places } = joined;
	const [chosen, setChosen] = useState(() => decks.filter((deck) => deck.kind === 'new' && deck.loaded).map(({ id }) => id));
	const crowded = decks.filter(({ kind }) => kind === 'new').length > places;
	const loadable = decks.some(({ kind }) => kind === 'joined') || (places > 0 && decks.some(({ kind }) => kind === 'new'));
	const choose = (id: string, checked: boolean) => setChosen(checked ? [...chosen, id] : chosen.filter((other) => other !== id));

	const line = (deck: DeckOutcome) => (
		<>
			<strong>{deck.name}</strong>: {outcomeText(deck)}
		</>
	);
	return (
		<Dialog
			title={L.file.question}
			opener={LOAD_BUTTON}
			onCancel={onCancel}
			buttons={
				loadable ? (
					<>
						<Button kind="filled" icon={UPLOAD} disabled={!chosen.length && !decks.some(({ kind }) => kind === 'joined')} onClick={() => onLoad(chosen)}>
							{L.file.confirm}
						</Button>
						<Button kind="outlined" icon={CLOSE} onClick={onCancel}>
							{L.cancel}
						</Button>
					</>
				) : (
					<Button kind="outlined" icon={CLOSE} onClick={onCancel}>
						{L.file.close}
					</Button>
				)
			}
		>
			{file.savedAt ? <p>{fileSavedAt(file.savedAt)}</p> : null}
			{crowded ? <p>{placesText(places)}</p> : null}
			<ul class="file-decks">
				{decks.map((deck, i) => (
					<li key={i}>
						{deck.kind === 'new' && crowded && places ? (
							<Choice type="checkbox" checked={chosen.indexOf(deck.id) >= 0} disabled={chosen.indexOf(deck.id) < 0 && chosen.length >= places} onChange={(event) => choose(deck.id, event.currentTarget.checked)}>
								{line(deck)}
							</Choice>
						) : (
							line(deck)
						)}
					</li>
				))}
			</ul>
		</Dialog>
	);
}
