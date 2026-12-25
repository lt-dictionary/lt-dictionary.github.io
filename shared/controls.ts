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

/** A button with its text and, before it, an icon of `icons.ts`, which screen readers skip: the text names the button. */
export function button(kind: ButtonKind, text: string, { icon, type = 'button' }: { icon?: string; type?: 'button' | 'submit' } = {}): HTMLButtonElement {
	const node = document.createElement('button');
	node.type = type;
	node.className = buttonClass(kind);
	if (icon) {
		const svg = document.createElementNS(SVG, 'svg');
		const attributes: Record<string, string> = { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' };
		for (const name of Object.keys(attributes)) svg.setAttribute(name, attributes[name]);
		const path = document.createElementNS(SVG, 'path');
		path.setAttribute('d', icon);
		svg.appendChild(path);
		node.appendChild(svg);
	}
	node.appendChild(document.createTextNode(text));
	return node;
}
