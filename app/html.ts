// TODO: share with html/portal/html.ts through site/shared/.

import { iconLinks } from '../shared/favicon';
import { fontLinks } from '../shared/fonts';
import { menu, menuHead, type MenuTopic } from '../shared/menu';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escape(text: string): string {
	return text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

export function absolute(baseUrl: string, path: string): string {
	return baseUrl.replace(/\/?$/, '/') + path.split('/').map(encodeURIComponent).join('/');
}

export const SITE_NAME = 'lt-dictionary';

export type PageOptions = {
	path: string;
	title: string;
	description: string;
	main: string;
	baseUrl?: string;
	/** Inline stylesheet instead of the shared file; for the not-found page, see notFoundPage. */
	inlineCss?: string;
	/** Extra elements of `head`, already HTML, before the stylesheet: an inline script after it would wait for it. */
	head?: string;
	/** The breadcrumb trail, already HTML, between the skip link and `main`. */
	trail?: string;
	noindex?: boolean;
	/** The topics the menu lists under Žodynas. */
	topics?: MenuTopic[];
};

/** The path from the practice app's page to the site's root. */
const SITE_ROOT = '../';

export function page({ path, title, description, main, baseUrl, inlineCss, head = '', trail = '', noindex, topics = [] }: PageOptions): string {
	const style = inlineCss === undefined ? '<link rel="stylesheet" href="site.css">' : `<style>${inlineCss}</style>`;
	const canonical = baseUrl && !noindex ? `<link rel="canonical" href="${escape(absolute(baseUrl, path === 'index.html' ? '' : path))}">\n` : '';
	return `<!doctype html>
<html lang="lt">
<head>
<meta charset="utf-8">
${menuHead(SITE_ROOT)}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${canonical}${iconLinks(SITE_ROOT)}
${fontLinks(SITE_ROOT)}
${head}${style}
</head>
<body>
<a class="skip" href="#content">Pereiti prie turinio</a>
${menu(SITE_ROOT, topics)}
${trail ? `${trail}\n` : ''}<main>
${main}
</main>
</body>
</html>
`;
}
