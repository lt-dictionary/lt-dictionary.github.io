/**
 * The classes of the site's controls (styles/components/), and a button for the scripts that build
 * their controls with the DOM. The practice app's components in app/ui/ use the same classes.
 */

/** `filled` for the main action, at most one on a page; `outlined` for the others; `text` for an action inside a line of words. */
export type ButtonKind = 'filled' | 'outlined' | 'text';

const KINDS: Record<ButtonKind, string> = { filled: 'btn btn-primary', outlined: 'btn btn-outline-primary', text: 'btn btn-link' };

export const buttonClass = (kind: ButtonKind) => KINDS[kind];
export const FIELD = 'form-control';
export const SELECT_FIELD = 'form-select';
export const CHECK = 'form-check-input';

const SVG = 'http://www.w3.org/2000/svg';

/** An icon of `icons.ts`, which screen readers skip. */
export function iconImage(path: string): SVGSVGElement {
	const svg = document.createElementNS(SVG, 'svg');
	const attributes: Record<string, string> = { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' };
	for (const name of Object.keys(attributes)) svg.setAttribute(name, attributes[name]);
	const line = document.createElementNS(SVG, 'path');
	line.setAttribute('d', path);
	svg.appendChild(line);
	return svg;
}

/** A button with its text and, before it, an icon of `icons.ts`, which screen readers skip: the text names the button. */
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
