/** Lets the learner install the practice app. The browser may be ready before the script of the deck list has run, so `start.js` keeps its question on `window`. */
export type Installing = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

declare global {
	interface Window {
		practiceInstalling?: Installing | null;
	}
	interface WindowEventMap {
		beforeinstallprompt: Installing;
	}
}

export const MANIFEST = 'app.webmanifest';
const MANIFEST_DELAY = 3000;

/** The page's own HTML does not name the manifest: Chrome would fetch it and an icon while the reader waits for the page. */
function nameManifest(): void {
	const link = document.createElement('link');
	link.rel = 'manifest';
	link.href = MANIFEST;
	document.head.appendChild(link);
}

export function keepInstalling(): void {
	window.addEventListener('load', () => window.setTimeout(nameManifest, MANIFEST_DELAY));
	window.addEventListener('beforeinstallprompt', (event) => {
		event.preventDefault();
		window.practiceInstalling = event;
	});
	window.addEventListener('appinstalled', () => {
		window.practiceInstalling = null;
	});
}

/** Null while the browser is not ready, in the installed app, and in a browser that installs none. */
export const installing = (): Installing | null => window.practiceInstalling || null;

/** Opens the browser's question, which it lets a page do once for each event. */
export async function install(event: Installing): Promise<void> {
	window.practiceInstalling = null;
	await event.prompt();
	await event.userChoice;
}
