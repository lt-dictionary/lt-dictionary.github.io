/**
 * The few parts of the DOM that the readers of an entry page use, over the HTML the build writes for its
 * tables: every tag closed, attributes in double quotes. The browser checks read the same pages with
 * a real DOM.
 */
type Child = Element | { nodeType: 3; textContent: string };

const unescape = (text: string) => text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** `td[data-cell]`, `thead th`, `.stressed`, and several of them after commas. */
function matches(element: Element, selector: string): boolean {
	return selector.split(',').some((one) => {
		const steps = one.trim().split(/\s+/);
		if (!element.is(steps.pop()!)) return false;
		let above = element.parent;
		while (steps.length) {
			const step = steps.pop()!;
			while (above && !above.is(step)) above = above.parent;
			if (!above) return false;
			above = above.parent;
		}
		return true;
	});
}

export class Element {
	readonly nodeType = 1;
	readonly childNodes: Child[] = [];
	constructor(
		readonly tagName: string,
		private readonly attributes: Record<string, string>,
		readonly parent: Element | null
	) {}
	is(step: string): boolean {
		const [, tag, className, attribute] = /^(\w*)(?:\.([\w-]+))?(?:\[([\w-]+)\])?$/.exec(step)!;
		return (!tag || tag.toUpperCase() === this.tagName) && (!className || this.classList.contains(className)) && (!attribute || attribute in this.attributes);
	}
	getAttribute = (name: string) => this.attributes[name] ?? null;
	get className(): string {
		return this.attributes.class ?? '';
	}
	get classList() {
		return { contains: (name: string) => this.className.split(' ').includes(name) };
	}
	get dataset(): Record<string, string> {
		return Object.fromEntries(Object.entries(this.attributes).filter(([name]) => name.startsWith('data-')).map(([name, value]) => [name.slice(5), value]));
	}
	get textContent(): string {
		return this.childNodes.map((child) => child.textContent).join('');
	}
	private get below(): Element[] {
		return this.childNodes.flatMap((child) => (child instanceof Element ? [child, ...child.below] : []));
	}
	querySelectorAll = (selector: string) => this.below.filter((element) => matches(element, selector));
	querySelector = (selector: string) => this.querySelectorAll(selector)[0] ?? null;
	getElementById = (id: string) => this.below.find((element) => element.getAttribute('id') === id) ?? null;
	get ownerDocument(): Element {
		return this.parent ? this.parent.ownerDocument : this;
	}
}

/** The section `Formos` of a built entry page, in a document of its own. */
export function formsSection(page: string): HTMLElement {
	const [html] = /<section data-word=[\s\S]*?<\/section>/.exec(page)!;
	const root = new Element('#document', {}, null);
	let open = root;
	for (const [, end, tag, attributes, text] of html.matchAll(/<(\/?)(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)>|([^<]+)/g)) {
		if (text !== undefined) open.childNodes.push({ nodeType: 3, textContent: unescape(text) });
		else if (end) open = open.parent!;
		else {
			const named = [...attributes.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], unescape(m[2] ?? '')]);
			const element = new Element(tag.toUpperCase(), Object.fromEntries(named), open);
			open.childNodes.push(element);
			open = element;
		}
	}
	return root.querySelector('section[data-word]') as unknown as HTMLElement;
}
