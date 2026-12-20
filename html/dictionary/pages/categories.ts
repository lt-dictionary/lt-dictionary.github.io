import type { Display } from '../data';

import { categoryPath, type SiteCategory, type SiteScheme, schemePath } from '../categories';
import { href, html, page, SITE_NAME } from '../html';
import { entryPath } from './entry';

export function schemePage(scheme: SiteScheme, categories: SiteCategory[], baseUrl?: string): string {
	const path = schemePath(scheme.id);
	return page({
		path,
		title: `${scheme.name} – ${SITE_NAME}`,
		description: `${scheme.name}: ${categories.map((c) => c.name).join(', ')}.`.slice(0, 160),
		here: scheme.name,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${scheme.name}</h1>
<ul class="categories-list">${categories.map(
			(category) =>
				html`<li><a href="${href(path, categoryPath(scheme.id, category.id))}">${category.name}</a> <span class="note">${category.members.length}</span></li>`
		)}</ul>
`
	});
}

function describe(category: SiteCategory): string {
	const text = `${category.name}: ${category.members.map((m) => m.text).join(', ')}`;
	return text.length > 160 ? `${text.slice(0, 157).trimEnd()}...` : text;
}

/** Lists only members that have entries; `published()` has already dropped the others. */
export function categoryPage(
	category: SiteCategory,
	scheme: SiteScheme,
	displays: Map<string, Display>,
	baseUrl?: string
): string {
	const path = categoryPath(scheme.id, category.id);
	return page({
		path,
		title: `${category.name} – žodžiai – ${SITE_NAME}`,
		description: describe(category),
		crumbs: [{ text: scheme.name, path: schemePath(scheme.id) }],
		here: category.name,
		baseUrl,
		main: html`<h1 id="content" tabindex="-1">${category.name}</h1>
<ul class="members">${category.members.map((member) => {
			const display = displays.get(member.entryKey!)!;
			const english = display.translations.en ?? [];
			return html`<li><a href="${href(path, entryPath(member.entryKey!))}">${display.plain}</a>${
				english.length ? html` <span lang="en">${english.join(', ')}</span>` : ''
			}</li>`;
		})}</ul>
`
	});
}
