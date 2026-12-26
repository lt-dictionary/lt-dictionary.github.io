import { iconLinks } from '../../shared/favicon';
import { fontLinks } from '../../shared/fonts';
import { menuHead } from '../../shared/menu';
import { trail } from '../../shared/trail';

export class Html {
	constructor(readonly value: string) {}
	toString(): string {
		return this.value;
	}
}

type Value = Html | string | number | null | undefined | false | Value[];

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escape(text: string): string {
	return text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

function render(value: Value): string {
	if (value === null || value === undefined || value === false) return '';
	if (Array.isArray(value)) return value.map(render).join('');
	if (value instanceof Html) return value.value;
	return escape(String(value));
}

/** Escapes every interpolated value unless it is already `Html`. */
export function html(strings: TemplateStringsArray, ...values: Value[]): Html {
	let out = strings[0];
	values.forEach((value, index) => {
		out += render(value) + strings[index + 1];
	});
	return new Html(out);
}

/** A ` lang` attribute, or nothing: an empty `lang=""` would tell screen readers the language is unknown. */
export function lang(code: string | undefined): Html {
	return code ? html` lang="${code}"` : new Html('');
}

export function join(parts: Html[], separator: string): Html {
	return new Html(parts.map((part) => part.value).join(escape(separator)));
}

/** `../` repeated once per folder the page sits in, so links work under any base path. */
export function rootOf(path: string): string {
	return '../'.repeat(path.split('/').length - 1);
}

/** A relative link from the page at `from` to the site path `to`, each segment percent-encoded. */
/** `to` may end in a fragment, `index.html#topic`. */
export function href(from: string, to: string): string {
	const [path, fragment] = to.split('#');
	return rootOf(from) + path.split('/').map(encodeURIComponent).join('/') + (fragment ? `#${encodeURIComponent(fragment)}` : '');
}

export const SITE_NAME = 'Lietuvių kalbos žodynas';

export const DATA_REPOSITORY = 'https://github.com/lt-dictionary/lt-dictionary';

/** Credits the data on every page. It names no other source: only sources whose licence asks for no credit reach the release. */
const FOOTER = html`<footer class="site-footer">
<p>Duomenys: <a href="${DATA_REPOSITORY}">lt-dictionary</a>, licencija MIT. Formos sugeneruotos pagal paties projekto taisykles.</p>
</footer>`;

export type Crumb = { text: string; path: string; lang?: string };

/** The site's home page, relative to the website's root: the website is the site's `zodynas/` folder. */
export const SITE_HOME = '../';

/**
 * Where a page holds the site's menu. `planSite` fills it with the menu and the release's topics, which
 * every page shares, so that no page module has to pass them along.
 */
export const MENU_SLOT = '<!--menu-->';

/** The website's index, named as the home page and the not-found page name the dictionary. */
const DICTIONARY_NAME = 'Žodynas';

export type PageOptions = {
	path: string;
	title: string;
	description: string;
	/** The pages between the website's index and this one, from the top down. */
	crumbs?: Crumb[];
	/** This page's name, the last step of its breadcrumb trail. */
	here: string;
	main: Html;
	/** Absolute site address, given only when the build knows where the site is published. */
	baseUrl?: string;
	/** Elements added at the end of the head, such as a page's data and its module script. */
	head?: Html;
	/** A classic script that has to run before the first paint. It stands before the stylesheet, which a script after it would wait for. */
	earlyScript?: string;
};

export function page({ path, title, description, crumbs = [], here, main, baseUrl, head, earlyScript }: PageOptions): string {
	const style = html`<link rel="stylesheet" href="${href(path, 'site.css')}">`;
	const canonical = baseUrl ? html`<link rel="canonical" href="${absolute(baseUrl, path)}">` : '';
	const nav = new Html(
		trail([
			{ text: 'Pradžia', href: rootOf(path) + SITE_HOME },
			...(path === 'index.html' ? [] : [{ text: DICTIONARY_NAME, href: href(path, 'index.html') }]),
			...crumbs.map((crumb) => ({ text: crumb.text, href: href(path, crumb.path), lang: crumb.lang })),
			{ text: here }
		])
	);
	return `<!doctype html>
${html`<html lang="lt">
<head>
<meta charset="utf-8">
${new Html(menuHead(rootOf(path) + SITE_HOME))}${earlyScript ? new Html(`\n<script>${earlyScript}</script>`) : ''}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${canonical}${new Html(iconLinks(rootOf(path) + SITE_HOME))}
${new Html(fontLinks(rootOf(path) + SITE_HOME))}
${style}
${head ?? ''}</head>
<body>
<a class="skip" href="#content">Pereiti prie turinio</a>
${new Html(MENU_SLOT)}
${nav}
<main>
${main}
</main>
${FOOTER}
</body>
</html>`.value}
`;
}

export function absolute(baseUrl: string, path: string): string {
	return baseUrl.replace(/\/?$/, '/') + path.split('/').map(encodeURIComponent).join('/');
}

/** JSON that is safe inside a script element: no `<` can close it. */
export function scriptJson(value: unknown): Html {
	return new Html(JSON.stringify(value).replace(/</g, '\\u003c'));
}
