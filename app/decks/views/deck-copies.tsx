import { useState } from 'preact/hooks';

import { CLOSE, DOWNLOAD, FOLDER, WRITE } from '../../../shared/icons';
import { install, installing } from '../../install';
import { copiesBlocked, copiesGoTo, copyFailed, copySavedAt, DECK_LABELS as L, lastCopiedAt } from '../../labels';
import { today } from '../../sentences/progress';
import { Button } from '../../ui/button';
import { copyDays, type FoundCopy, latestCopy } from '../copies';
import { allowCopying, type Copying, copyTo, endCopying } from '../copying';
import { filesOf, pickFolder } from '../folder';
import { bringsAnything, type Joined, joining } from '../join';
import { load } from '../page';
import { type Act, DECK_HEADING } from './deck-cards';
import { loadChosen, LoadDialog } from './load-dialog';

const CHOOSE = 'choose-folder';
const END = 'end-copies';

type Asked = { handle: FileSystemDirectoryHandle; found: FoundCopy; joined: Joined; replaced: boolean };
/** `offered`: false without a deck, when there is nothing to copy yet; a folder chosen before is shown all the same. */
type Props = { copies: Copying; offered: boolean; act: Act; focus: (id: string) => void; say: (text: string) => void };

/** The folder the copies go to, or the button that chooses one, and the window that asks about copies found in it. */
export function DeckCopies({ copies, offered, act, focus, say }: Props) {
	const [asked, setAsked] = useState<Asked | null>(null);
	const [ready, setReady] = useState(installing);
	const unusable = () => say(L.copies.unusable);

	const take = (handle: FileSystemDirectoryHandle) => copyTo(handle).then(() => focus(END), unusable);

	const choose = async () => {
		const handle = await pickFolder();
		if (!handle) return;
		const files = filesOf(handle);
		const found = await latestCopy(files);
		if (found === 'newer') return say(L.copies.newer);
		const { state, problem } = load();
		if (!state) return say(problem);
		const joined = found && joining(state, found.file.decks, new Date());
		if (!found || !joined || !bringsAnything(joined)) return take(handle);
		const replaced = state.decks.length > 0 && (await copyDays(files)).indexOf(today()) >= 0;
		setAsked({ handle, found, joined, replaced });
	};

	const confirm = ({ handle, found, joined }: Asked, chosen: string[]) => {
		setAsked(null);
		const loaded = loadChosen(act, found.file, chosen, joined);
		// Taken without what it holds, the folder would get a copy that lacks it.
		if (!loaded) return;
		say(loaded === 'all' ? L.copies.loaded : L.file.notAll);
		void take(handle);
	};

	const allow = () => allowCopying().then((allowed) => (allowed ? focus(END) : say(L.copies.refused)), unusable);
	const end = () => endCopying().then(() => focus(offered ? CHOOSE : DECK_HEADING), unusable);
	const askToInstall = async () => {
		await install(ready!).catch(() => undefined);
		setReady(installing());
		if (!installing()) focus(copies.kind === 'unavailable' ? DECK_HEADING : copies.kind === 'none' ? CHOOSE : END);
	};

	const problem = copies.kind === 'blocked' ? copiesBlocked(copies.name) : copies.kind === 'failed' ? copyFailed(copies.name) : '';
	const choosing = (label: string) => (
		<Button kind="outlined" icon={FOLDER} id={CHOOSE} onClick={() => choose().catch(unusable)}>
			{label}
		</Button>
	);
	if (copies.kind === 'unavailable' && !ready) return null;
	if (!offered && !asked && (copies.kind === 'unavailable' || copies.kind === 'none')) return null;
	return (
		<div class="deck-copies">
			{copies.kind === 'unavailable' ? null : (
				<>
					<p>
						<span role="status">{problem}</span>
						{problem ? ' ' : null}
						{copies.kind === 'none' ? L.copies.offer : `${problem ? '' : `${copiesGoTo(copies.name)} `}${copies.copiedAt ? lastCopiedAt(copies.copiedAt) : L.copies.none}`}
					</p>
					<div class="button-row">
						{copies.kind === 'none' ? choosing(L.copies.choose) : copies.kind === 'failed' ? choosing(L.copies.chooseOther) : null}
						{copies.kind === 'blocked' ? (
							<Button kind="outlined" icon={WRITE} onClick={allow}>
								{L.copies.allow}
							</Button>
						) : null}
						{copies.kind === 'none' ? null : (
							<Button kind="outlined" icon={CLOSE} id={END} onClick={end}>
								{L.copies.end}
							</Button>
						)}
					</div>
				</>
			)}
			{ready ? (
				<>
					{copies.kind === 'unavailable' ? null : <p>{L.copies.installed}</p>}
					<div class="button-row">
						<Button kind="outlined" icon={DOWNLOAD} onClick={askToInstall}>
							{L.copies.install}
						</Button>
					</div>
				</>
			) : null}
			{asked ? (
				<LoadDialog
					title={L.copies.question}
					opener={CHOOSE}
					joined={asked.joined}
					onLoad={(chosen) => confirm(asked, chosen)}
					onSkip={() => {
						setAsked(null);
						void take(asked.handle);
					}}
					onCancel={() => setAsked(null)}
				>
					<p>{copySavedAt(asked.found.day)}</p>
					{asked.replaced ? <p>{L.copies.replaced}</p> : null}
				</LoadDialog>
			) : null}
		</div>
	);
}
