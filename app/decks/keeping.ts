/** Whether the browser keeps the site's data when it runs out of space. No browser tells for how long it keeps them. */

/** `open`: the browser may delete them. `unknown`: it cannot tell. */
export type Keeping = 'kept' | 'open' | 'unknown';

/** Asking takes a few milliseconds; the page waits no longer than this for a browser that does not answer. */
export const LONGEST_WAIT = 200;

/** Missing from Safari before 15.2 and from pages served without HTTPS, whatever the types say. */
const manager = (): StorageManager | null => ('storage' in navigator && 'persisted' in navigator.storage && 'persist' in navigator.storage ? navigator.storage : null);

export function askKeeping(): Promise<Keeping> {
	const storage = manager();
	if (!storage) return Promise.resolve('unknown');
	const asked = storage.persisted().then(
		(kept): Keeping => (kept ? 'kept' : 'open'),
		(): Keeping => 'unknown'
	);
	return Promise.race([asked, new Promise<Keeping>((resolve) => window.setTimeout(() => resolve('unknown'), LONGEST_WAIT))]);
}

/** False when the browser refuses. Firefox asks the reader first, so call it only when they pressed for it. */
export const requestKeeping = (): Promise<boolean> => manager()?.persist().catch(() => false) ?? Promise.resolve(false);
