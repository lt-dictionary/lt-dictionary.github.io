/**
 * The classes of the site's controls (styles/components/), and a button for the scripts that build
 * their controls with the DOM. The practice app's components in app/ui/ use the same classes.
 */

import { ICON_ATTRIBUTES, shapesOf } from './icons/render';

/**
 * `filled` for the main action, at most one on a page; `danger` in its place where a confirmation deletes
 * what the reader chose to delete; `outlined` for the others; `text` for an action inside a line of words.
 */
export type ButtonKind = 'filled' | 'danger' | 'outlined' | 'text';

const KINDS: Record<ButtonKind, string> = { filled: 'btn btn-primary', danger: 'btn btn-danger', outlined: 'btn btn-outline-primary', text: 'btn btn-link' };

export const buttonClass = (kind: ButtonKind) => KINDS[kind];
export const FIELD = 'form-control';
export const SELECT_FIELD = 'form-select';
export const CHECK = 'form-check-input';

/** An icon of `icons/`, which screen readers skip. */
export function iconImage(icon: string): SVGSVGElement {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('class', 'icon');
	for (const [name, value] of Object.entries(ICON_ATTRIBUTES)) svg.setAttribute(name, value);
	svg.innerHTML = shapesOf(icon);
	return svg;
}

/** A button with its text and, before it, an icon of `icons/`, which screen readers skip: the text names the button. */
export function button(kind: ButtonKind, text: string, { icon, type = 'button' }: { icon?: string; type?: 'button' | 'submit' } = {}): HTMLButtonElement {
	const node = document.createElement('button');
	node.type = type;
	node.className = buttonClass(kind);
	if (icon) node.appendChild(iconImage(icon));
	node.appendChild(document.createTextNode(text));
	return node;
}

/**
 * `title` repeats `aria-label` word for word: when the two are equal, screen readers announce the
 * name once instead of reading the title again as a description.
 */
export function iconButton(icon: string, label: string): HTMLButtonElement {
	const node = document.createElement('button');
	node.type = 'button';
	node.className = 'btn icon-button';
	node.setAttribute('aria-label', label);
	node.title = label;
	node.appendChild(iconImage(icon));
	return node;
}
