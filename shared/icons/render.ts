/** The attributes of the `<svg>` element around every icon: screen readers skip it, since the text beside it or the button's label says what it means. */
export const ICON_ATTRIBUTES = { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' } as const;

/** What an icon's file draws. The attributes of the file's own `<svg>` are left out: they only make it look right opened alone, and the stylesheet sets them on a page. */
export const shapesOf = (icon: string) => icon.slice(icon.indexOf('>') + 1, icon.lastIndexOf('<')).replace(/>\s+</g, '><').trim();

export function iconHtml(icon: string, className = 'icon'): string {
	const attributes = Object.entries(ICON_ATTRIBUTES).map(([name, value]) => ` ${name}="${value}"`);
	return `<svg class="${className}"${attributes.join('')}>${shapesOf(icon)}</svg>`;
}
