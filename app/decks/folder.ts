/** The folder of the learner's computer the copies go to. Only Chromium browsers let a page write to one. */
import type { CopyFolder } from './copies';

type Mode = { mode: 'readwrite' };

/** What TypeScript's own types lack. */
declare global {
	interface Window {
		showDirectoryPicker?: (options: Mode & { id: string; startIn: string }) => Promise<FileSystemDirectoryHandle>;
	}
	interface FileSystemDirectoryHandle {
		queryPermission: (mode: Mode) => Promise<PermissionState>;
		requestPermission: (mode: Mode) => Promise<PermissionState>;
	}
}

/** `copiedAt`: the day of the latest copy, null before the first. `failed`: the last writing did not succeed. */
export type KeptFolder = { handle: FileSystemDirectoryHandle; copiedAt: string | null; failed: boolean };

const WRITING: Mode = { mode: 'readwrite' };
const DATABASE = 'practice-copies';
const STORE = 'folder';
const KEY = 'folder';
/** In local storage, says that there is a folder to ask for: opening IndexedDB would make every learner without one wait for the deck list. */
const CHOSEN_KEY = 'practice-copies';

export const canWriteFolders = () => 'showDirectoryPicker' in window && 'indexedDB' in window && 'locks' in navigator;

/** In IndexedDB, since local storage holds text only. */
function inStore<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		const opening = window.indexedDB.open(DATABASE, 1);
		opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
		opening.onerror = () => reject(opening.error);
		opening.onsuccess = () => {
			const database = opening.result;
			const transaction = database.transaction(STORE, mode);
			const asked = act(transaction.objectStore(STORE));
			transaction.oncomplete = () => {
				database.close();
				resolve(asked.result);
			};
			transaction.onabort = () => {
				database.close();
				reject(transaction.error);
			};
		};
	});
}

function isChosen(): boolean {
	try {
		return window.localStorage.getItem(CHOSEN_KEY) !== null;
	} catch {
		return false;
	}
}

export const readFolder = async () => (isChosen() ? inStore<KeptFolder | undefined>('readonly', (store) => store.get(KEY)) : undefined);
export async function keepFolder(kept: KeptFolder): Promise<void> {
	await inStore('readwrite', (store) => store.put(kept, KEY));
	window.localStorage.setItem(CHOSEN_KEY, 'folder');
}
export async function forgetFolder(): Promise<void> {
	window.localStorage.removeItem(CHOSEN_KEY);
	await inStore('readwrite', (store) => store.delete(KEY));
}

/** Null when the learner closed the browser's window, and when the browser refused the folder, which it has then said itself. */
export const pickFolder = (): Promise<FileSystemDirectoryHandle | null> =>
	window.showDirectoryPicker!({ ...WRITING, id: 'practice-decks', startIn: 'documents' }).catch((error: Error) => {
		if (error.name === 'AbortError') return null;
		throw error;
	});

export const mayWrite = async (handle: FileSystemDirectoryHandle) => (await handle.queryPermission(WRITING)) === 'granted';
/** Opens the browser's own question, so call it only when the learner pressed for it. */
export const askToWrite = async (handle: FileSystemDirectoryHandle) => (await handle.requestPermission(WRITING)) === 'granted';

export const filesOf = (handle: FileSystemDirectoryHandle): CopyFolder => ({
	list: async () => {
		const names: string[] = [];
		const entries = handle.values();
		// Not `for await`, which is newer than ECMAScript 2017.
		for (let next = await entries.next(); !next.done; next = await entries.next()) if (next.value.kind === 'file') names.push(next.value.name);
		return names;
	},
	read: async (name) => (await (await handle.getFileHandle(name)).getFile()).text(),
	write: async (name, text) => {
		const stream = await (await handle.getFileHandle(name, { create: true })).createWritable();
		await stream.write(text);
		await stream.close();
	},
	remove: (name) => handle.removeEntry(name)
});
