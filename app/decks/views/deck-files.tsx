import { useRef, useState } from 'preact/hooks';

import type { Decks } from '../../../shared/decks/store';
import { DOWNLOAD, UPLOAD } from '../../../shared/icons';
import { DECK_LABELS as L, fileSavedAt, lastSavedAt } from '../../labels';
import { today } from '../../sentences/progress';
import { Button } from '../../ui/button';
import { type DeckFile, deckFileName, readDeckFile, writeDeckFile } from '../file';
import { saveFile } from '../files';
import { bringsAnything, type Joined, joining } from '../join';
import { load, savingDay } from '../page';
import type { Act } from './deck-cards';
import { loadChosen, LoadDialog } from './load-dialog';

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
/** `copied`: the decks go to a folder as well, so the day they were last saved by hand says little. */
type Props = { state: Decks; copied: boolean; act: Act; say: (text: string) => void };

/** The buttons that save every deck to a file and load such a file, and the window that asks before loading. */
export function DeckFiles({ state, copied, act, say }: Props) {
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

	const confirm = ({ file, joined }: Asked, chosen: string[]) => {
		setAsked(null);
		const loaded = loadChosen(act, file, chosen, joined);
		if (loaded) say(loaded === 'all' ? L.file.loaded : L.file.notAll);
	};

	return (
		<div class="deck-files">
			{state.decks.length && !copied ? <p>{savedAt ? lastSavedAt(savedAt) : L.file.neverSaved}</p> : null}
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
			{asked ? (
				<LoadDialog title={L.file.question} opener={LOAD_BUTTON} joined={asked.joined} onLoad={(chosen) => confirm(asked, chosen)} onCancel={() => setAsked(null)}>
					{asked.file.savedAt ? <p>{fileSavedAt(asked.file.savedAt)}</p> : null}
				</LoadDialog>
			) : null}
		</div>
	);
}
