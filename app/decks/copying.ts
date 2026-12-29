/** When the decks are copied to the learner's folder, and what the page can say of it. */
import { STORAGE_KEY } from '../../shared/decks/store';
import { today } from '../sentences/progress';
import { writeCopy } from './copies';
import { askToWrite, canWriteFolders, filesOf, forgetFolder, keepFolder, type KeptFolder, mayWrite, readFolder } from './folder';
import { LONGEST_WAIT } from './keeping';
import { load, watchChanges } from './page';

/** From the first change not yet written, not from the last, so that answers in a row do not put the copy off. */
const DELAY = 3000;
const LOCK = 'practice-copies';

/** `unavailable`: the browser cannot write to a folder, or has not said yet which one it is. `blocked`: it wants the learner's permission. */
export type Copying = { kind: 'unavailable' } | { kind: 'none' } | { kind: 'writing' | 'blocked' | 'failed'; name: string; copiedAt: string | null };

let current: Copying = { kind: 'unavailable' };
let listener: (state: Copying) => void = () => undefined;
let timer = 0;

export const copying = () => current;

/** One listener at a time. Gives the function that ends it. */
export function watchCopying(watch: (state: Copying) => void): () => void {
	listener = watch;
	return () => {
		if (listener === watch) listener = () => undefined;
	};
}

function settle(state: Copying): void {
	current = state;
	listener(state);
}

async function stateOf(kept: KeptFolder | undefined): Promise<Copying> {
	if (!kept) return { kind: 'none' };
	const allowed = await mayWrite(kept.handle);
	return { kind: !allowed ? 'blocked' : kept.failed ? 'failed' : 'writing', name: kept.handle.name, copiedAt: kept.copiedAt };
}

/** One tab at a time, and never while the folder is being chosen or given up. */
const alone = <T>(act: () => Promise<T>): Promise<T> => navigator.locks.request(LOCK, act) as Promise<T>;

async function copy(kept: KeptFolder): Promise<KeptFolder> {
	const { state } = load();
	// Asked first: without the permission, writing itself could open the browser's question.
	if (!state || !(await mayWrite(kept.handle))) return kept;
	const next = await writeCopy(filesOf(kept.handle), state, today()).then(
		(copiedAt) => ({ ...kept, copiedAt, failed: false }),
		() => ({ ...kept, failed: true })
	);
	if (next.copiedAt !== kept.copiedAt || next.failed !== kept.failed) await keepFolder(next);
	return next;
}

function copyNow(): Promise<void> {
	window.clearTimeout(timer);
	timer = 0;
	// The folder is read anew each time: another tab may have chosen another one or none.
	return alone(async () => {
		const kept = await readFolder();
		settle(await stateOf(kept && (await copy(kept))));
	}).catch(() => undefined);
}

function onChange(): void {
	if (!timer) timer = window.setTimeout(() => void copyNow(), DELAY);
}
const onStorage = ({ key }: StorageEvent) => (key === STORAGE_KEY || key === null) && onChange();
const copyWaiting = () => void (timer && copyNow());
const onHidden = () => document.visibilityState === 'hidden' && copyWaiting();

/** Asks which folder it is, no longer than `LONGEST_WAIT`. */
export function askCopying(): Promise<void> {
	if (!canWriteFolders()) return Promise.resolve();
	const asked = readFolder()
		.then(stateOf)
		.then((state) => {
			if (current.kind === 'unavailable') settle(state);
		})
		.catch(() => undefined);
	return Promise.race([asked, new Promise<void>((resolve) => window.setTimeout(resolve, LONGEST_WAIT))]);
}

export function startCopying(): void {
	if (!canWriteFolders()) return;
	watchChanges(onChange);
	window.addEventListener('storage', onStorage);
	document.addEventListener('visibilitychange', onHidden);
	void copyNow();
}

export function stopCopying(): void {
	copyWaiting();
	watchChanges(null);
	window.removeEventListener('storage', onStorage);
	document.removeEventListener('visibilitychange', onHidden);
}

export async function copyTo(handle: FileSystemDirectoryHandle): Promise<void> {
	await alone(() => keepFolder({ handle, copiedAt: null, failed: false }));
	await copyNow();
}

/** False when the learner or the browser refuses. */
export async function allowCopying(): Promise<boolean> {
	const kept = await readFolder();
	const allowed = !kept || (await askToWrite(kept.handle));
	await copyNow();
	return allowed;
}

export async function endCopying(): Promise<void> {
	await alone(forgetFolder);
	settle({ kind: 'none' });
}
