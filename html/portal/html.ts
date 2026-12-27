// Written again rather than shared with the dictionary website's: this repository is built alone.

import { iconLinks } from '../../shared/favicon';
import { fontLinks } from '../../shared/fonts';
import { FOOTER } from '../../shared/footer';
import { menu, menuHead, type MenuTopic } from '../../shared/menu';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escape(text: string): string {
	return text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

export function absolute(baseUrl: string, path: string): string {
	return baseUrl.replace(/\/?$/, '/') + path.split('/').map(encodeURIComponent).join('/');
}

export const SITE_NAME = 'lt-dictionary';

/** A link's address from a site path, each segment percent-encoded. */
export const href = (path: string) => path.split('/').map(encodeURIComponent).join('/');

export type PageOptions = {
	path: string;
	title: string;
	description: string;
	main: string;
	baseUrl?: string;
	/** Inline stylesheet instead of the shared file; for the not-found page, see notFoundPage. */
	inlineCss?: string;
	/** A classic script that has to run before the first paint. It stands before the stylesheet, which a script after it would wait for. */
	earlyScript?: string;
	/** Extra elements at the end of `head`, already HTML. */
	head?: string;
	noindex?: boolean;
	/** Whether the page ends with the credit of the data. */
	footer?: boolean;
	/** The path from this page to the site's root, for the menu: `''` here, `'/'` on the not-found page. */
	root?: string;
	/** The topics the menu lists under Žodynas. */
	topics?: MenuTopic[];
};

export function page({ path, title, description, main, baseUrl, inlineCss, earlyScript, head = '', noindex, footer, root = '', topics = [] }: PageOptions): string {
	const style = inlineCss === undefined ? '<link rel="stylesheet" href="site.css">' : `<style>${inlineCss}</style>`;
	const canonical = baseUrl && !noindex ? `<link rel="canonical" href="${escape(absolute(baseUrl, path === 'index.html' ? '' : path))}">\n` : '';
	return `<!doctype html>
<html lang="lt">
<head>
<meta charset="utf-8">
${menuHead(root)}${earlyScript ? `\n<script>${earlyScript}</script>` : ''}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${canonical}${iconLinks(root)}
${fontLinks(root)}
${style}
${head}</head>
<body>
<a class="skip" href="#content">Pereiti prie turinio</a>
${menu(root, topics)}
<main>
${main}
</main>
${footer ? `${FOOTER}\n` : ''}</body>
</html>
`;
}
