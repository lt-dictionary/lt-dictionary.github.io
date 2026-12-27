/** The checks run on the very build that is deployed, so the host is compared in the browser, not when the site is built. */
const COUNTED_HOST = 'lt-dictionary.github.io';

const COUNTER = 'https://ilya-s.goatcounter.com/count';

export type Visit = { url: string; referrer: string; notFound: boolean };

/** The address whose request counts the visit, or null for a visit that is not counted. */
export function visitAddress({ url, referrer, notFound }: Visit): string | null {
	const { hostname, origin, pathname } = new URL(url);
	if (hostname !== COUNTED_HOST || notFound) return null;
	// The path alone: the practice app's fragment and title hold the reader's deck.
	const path = decodeURI(pathname).replace(/\/index\.html$/, '/');
	const from = referrer && new URL(referrer).origin !== origin ? `&r=${encodeURIComponent(referrer)}` : '';
	return `${COUNTER}?p=${encodeURIComponent(path)}${from}`;
}

export function countVisit(): void {
	const address = visitAddress({
		url: location.href,
		referrer: document.referrer,
		// 404.html answers for any address and is the only page with `noindex`. Counted, a former address it forwards would count twice.
		notFound: document.querySelector('meta[name="robots"][content="noindex"]') !== null
	});
	if (address) navigator.sendBeacon(address);
}
