/**
 * A session's progress in the browser's local storage, under its session id. Storage may be
 * missing or refuse to write (private windows, full quota, blocked cookies): then the session runs
 * without being kept, and nothing leaves the browser either way.
 */
export type Answer = { given: string; right: boolean; answeredAt: string };
export type Progress = { startedAt: string; answers: Answer[] };

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'pratybos:';

/** Today as an ISO 8601 calendar date. */
export const today = (now: Date = new Date()) => now.toISOString().slice(0, 10);

const valid = (value: unknown): value is Progress =>
	!!value &&
	typeof (value as Progress).startedAt === 'string' &&
	Array.isArray((value as Progress).answers) &&
	(value as Progress).answers.every((a) => a && typeof a.given === 'string' && typeof a.right === 'boolean' && typeof a.answeredAt === 'string');

/** `storage` is a function, since reading `window.localStorage` itself throws where storage is blocked. */
export function progressStore(storage: () => Store | null) {
	const attempt = <T>(action: (store: Store) => T, fallback: T): T => {
		try {
			const store = storage();
			return store ? action(store) : fallback;
		} catch {
			return fallback;
		}
	};
	return {
		/** The kept progress, or a new one started today when none is kept or it cannot be read. */
		load(id: string, now?: Date): Progress {
			const kept = attempt((store) => {
				const text = store.getItem(KEY + id);
				return text ? (JSON.parse(text) as unknown) : null;
			}, null);
			return valid(kept) ? kept : { startedAt: today(now), answers: [] };
		},
		save(id: string, progress: Progress): void {
			attempt((store) => store.setItem(KEY + id, JSON.stringify(progress)), undefined);
		},
		clear(id: string): void {
			attempt((store) => store.removeItem(KEY + id), undefined);
		}
	};
}
