/** The copies of the decks in a folder of the learner's computer: one file a day, as `Išsaugoti į failą` makes it. */
import type { Decks } from '../../shared/decks/store';
import { type DeckFile, deckFileName, isDay, readDeckFile, writeDeckFile } from './file';

export const COPIES_KEPT = 30;

/** The files of a folder by name, without the folders in it. A write cut short must leave the file as it was. */
export type CopyFolder = {
	list: () => Promise<string[]>;
	read: (name: string) => Promise<string>;
	write: (name: string, text: string) => Promise<void>;
	remove: (name: string) => Promise<void>;
};

/** Null for the learner's own files, also for a name with a date that is none. */
function dayOf(name: string): string | null {
	const day = name.slice('kalades-'.length, -'.json'.length);
	return isDay(day) && deckFileName(day) === name ? day : null;
}

/** The latest first. */
export const copyDays = async (folder: CopyFolder): Promise<string[]> =>
	(await folder.list())
		.map(dayOf)
		.filter((day): day is string => day !== null)
		.sort()
		.reverse();

/** Writes the copy of `day` if the decks differ from the latest one. Gives the day of the latest copy the folder then holds. */
export async function writeCopy(folder: CopyFolder, state: Decks, day: string): Promise<string | null> {
	const days = await copyDays(folder);
	const latest = days.length ? days[0] : null;
	// A browser that lost its decks must not replace a good copy with an empty one.
	if (!state.decks.length) return latest;
	if (latest && (await folder.read(deckFileName(latest))) === writeDeckFile(state, latest)) return latest;
	await folder.write(deckFileName(day), writeDeckFile(state, day));
	const others = days.filter((other) => other !== day);
	for (const old of others.slice(COPIES_KEPT - 1)) {
		// The copy is written; one too many does no harm and goes after the next one.
		await folder.remove(deckFileName(old)).catch(() => undefined);
	}
	return day;
}

export type FoundCopy = { day: string; file: DeckFile };

/** The latest copy that can be read, or `newer` when a version this page does not know wrote it. */
export async function latestCopy(folder: CopyFolder): Promise<FoundCopy | 'newer' | null> {
	for (const day of await copyDays(folder)) {
		const file = readDeckFile(await folder.read(deckFileName(day)));
		if (file === 'newer') return file;
		if (file !== 'unreadable') return { day, file };
	}
	return null;
}
