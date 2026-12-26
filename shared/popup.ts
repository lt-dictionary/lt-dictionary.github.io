import { iconButton } from './controls';
import { CLOSE } from './icons';
import { placeUnder } from './place-under';

export type Hold = {
	/** Places the popup again after its content has changed its size. */
	place(): void;
	/** Lets go of the page. To be called before the popup is hidden or removed. */
	release(): void;
};

type HoldOptions = {
	anchor: Element;
	popup: HTMLElement;
	/** `returnFocus` is false after a press outside, which has put the focus where the reader wants it. */
	close: (returnFocus: boolean) => void;
};

/**
 * Keeps an open popup under its anchor, and closes it on Escape and on a press outside the two. The
 * popup must stand outside any scrolling or positioned element, which would cut it off or shift it.
 */
export function holdPopup({ anchor, popup, close }: HoldOptions): Hold {
	const place = () => placeUnder(anchor, popup);
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') close(true);
	};
	const onClick = (event: MouseEvent) => {
		const target = event.target as Node;
		// The press that opened the popup arrives here too.
		if (!popup.contains(target) && !anchor.contains(target)) close(false);
	};
	document.addEventListener('keydown', onKeyDown);
	document.addEventListener('click', onClick);
	window.addEventListener('resize', place);
	place();
	return {
		place,
		release() {
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('click', onClick);
			window.removeEventListener('resize', place);
		}
	};
}

type PopupOptions = {
	/** What the title line holds before the cross. */
	title: (Node | string)[];
	content: Node[];
	/** Ids of the elements that name and describe the popup to screen readers. */
	labelledBy: string;
	describedBy?: string;
	closeLabel: string;
};

export type Popup = {
	/** What the popup is open for, or null while it is closed. */
	readonly anchor: HTMLElement | null;
	/** Opens the popup under `anchor`, or moves it there, as the next element after `after`. */
	open(anchor: HTMLElement, after: Element): void;
	place(): void;
};

/** A popup with a title and a cross, for scripts that build their markup with the DOM. */
export function popup({ title, content, labelledBy, describedBy, closeLabel }: PopupOptions): Popup {
	let anchor: HTMLElement | null = null;
	let hold: Hold | null = null;

	const element = document.createElement('div');
	element.className = 'popup';
	element.tabIndex = -1;
	element.setAttribute('role', 'dialog');
	element.setAttribute('aria-labelledby', labelledBy);
	if (describedBy) element.setAttribute('aria-describedby', describedBy);

	const cross = iconButton(CLOSE, closeLabel);
	cross.classList.add('popup-close');
	const titleLine = document.createElement('div');
	titleLine.className = 'popup-title';
	titleLine.append(...title, cross);
	element.append(titleLine, ...content);

	const close = (returnFocus: boolean) => {
		const from = anchor;
		if (hold) hold.release();
		hold = null;
		anchor = null;
		// Hidden, not removed: the browser can fade out only what is still in the document.
		element.hidden = true;
		if (returnFocus && from) from.focus();
	};
	cross.addEventListener('click', () => close(true));

	return {
		get anchor() {
			return anchor;
		},
		open(next, after) {
			if (hold) hold.release();
			// Put into the document anew, the popup fades in at its new place; under the same anchor it stays as it is.
			if (anchor !== next) after.parentElement!.insertBefore(element, after.nextSibling);
			anchor = next;
			element.hidden = false;
			hold = holdPopup({ anchor: next, popup: element, close });
			element.focus();
		},
		place() {
			if (hold) hold.place();
		}
	};
}
