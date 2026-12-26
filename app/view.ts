/**
 * How a view's script and `start.js` find each other: the two are separate files that may run in either
 * order, so a view leaves itself on `window` and says so with an event.
 */
import type { View } from './routes';

export type PracticeView = {
	/** Fetches what the view needs for the fragment, touching nothing on screen, and gives the function that draws it. */
	prepare: (hash: string) => Promise<() => void>;
	/** Empties the view and ends its listeners, before another view is drawn. */
	leave: () => void;
};

declare global {
	interface Window {
		practiceViews?: Partial<Record<View, PracticeView>>;
	}
}

const REGISTERED = 'practice-view';

const registered = (name: View) => window.practiceViews && window.practiceViews[name];

export function registerView(name: View, view: PracticeView): void {
	window.practiceViews = { ...window.practiceViews, [name]: view };
	window.dispatchEvent(new Event(REGISTERED));
}

/** The view once its script has run. */
export function whenRegistered(name: View): Promise<PracticeView> {
	return new Promise((resolve) => {
		const settle = () => {
			const view = registered(name);
			if (!view) return;
			window.removeEventListener(REGISTERED, settle);
			resolve(view);
		};
		window.addEventListener(REGISTERED, settle);
		settle();
	});
}
