/** One step of a breadcrumb trail; the last step is the current page and has no `href`. */
export type TrailItem = { text: string; href?: string; lang?: string };

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char]);

/**
 * The breadcrumb trail as HTML. Shared by the pages built as HTML and by the practice app, which also
 * renders it in the browser: it must stay free of other imports, since it counts against the deck
 * view's script budget.
 */
export function trail(items: TrailItem[], id?: string): string {
	const steps = items.map((item, index) => {
		const lang = item.lang ? ` lang="${escape(item.lang)}"` : '';
		const text = escape(item.text);
		return index === items.length - 1 ? `<li><span aria-current="page"${lang}>${text}</span></li>` : `<li><a href="${escape(item.href ?? '')}"${lang}>${text}</a></li>`;
	});
	return `<nav${id ? ` id="${escape(id)}"` : ''} aria-label="Naršymo kelias"><ol class="crumbs">${steps.join('')}</ol></nav>`;
}
