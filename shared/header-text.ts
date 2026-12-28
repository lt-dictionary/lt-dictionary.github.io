const TEXT_NODE = 3;
const isElement = (node: Node): node is Element => node.nodeType === 1;

/**
 * A header's text without its notes: the pronoun `aš` of `aš 1 asm. vns.`, a comparative's title without
 * its word, and a case's full name rather than its short one (`Kilmininkas`, not `K.`), since the text is
 * read away from the table.
 */
export function headerText(node: Element | null | undefined): string {
	if (!node) return '';
	let text = '';
	for (let i = 0; i < node.childNodes.length; i++) {
		const child = node.childNodes[i];
		if (child.nodeType === TEXT_NODE) text += child.textContent;
		else if (isElement(child) && !child.classList.contains('note') && !child.classList.contains('title-word')) {
			const abbr = child.tagName === 'ABBR' ? child : child.querySelector('abbr[title], abbr[data-title]');
			text += abbr ? abbr.getAttribute('title') || abbr.getAttribute('data-title') : child.textContent;
		}
	}
	return text.trim();
}
