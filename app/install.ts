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

export function keepInstalling(): void {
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
