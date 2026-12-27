import type { Entry, ReleaseCategory, ReleaseScheme } from './data';
import { SITE_HOME } from './html';

export type CategoryMember = { text: string; pos: string; entryKey: string | null };

export type SiteScheme = { id: string; name: string };

export type SiteCategory = { id: string; scheme: string; position: number; name: string; members: CategoryMember[] };

/** Every scheme and category of the categories release, with Lithuanian names. */
export type Classification = { schemes: SiteScheme[]; categories: SiteCategory[] };

export const NO_CLASSIFICATION: Classification = { schemes: [], categories: [] };

/**
 * Schemes and categories with Lithuanian names, in scheme and position order. A member gets the
 * entry key of the entry whose category list names this category at the member's position; the
 * website shows no scheme or category the categories release does not hold.
 */
export function classify(schemes: ReleaseScheme[], categories: ReleaseCategory[], entries: Entry[]): Classification {
	const keyAt = new Map<string, string>();
	for (const entry of entries) for (const ref of entry.display.categories) keyAt.set(`${ref.id}#${ref.position}`, entry.key);
	const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
	return {
		schemes: [...schemes].sort((a, b) => byText(a.id, b.id)).map((scheme) => ({ id: scheme.id, name: scheme.names.lt })),
		categories: [...categories]
			.sort((a, b) => byText(a.scheme, b.scheme) || a.position - b.position)
			.map((category) => ({
				id: category.id,
				scheme: category.scheme,
				position: category.position,
				name: category.names.lt,
				members: category.members.map((member, index) => ({ text: member.text, pos: member.pos, entryKey: keyAt.get(`${category.id}#${index + 1}`) ?? null }))
			}))
	};
}

/**
 * What the website shows: categories with at least one member that has an entry, keeping only
 * those members, and the schemes that still have a category. A reader never meets a link to a
 * word or a page that does not exist.
 */
export function published({ schemes, categories }: Classification): Classification {
	const shown = categories
		.map((category) => ({ ...category, members: category.members.filter((member) => member.entryKey !== null) }))
		.filter((category) => category.members.length > 0);
	return { schemes: schemes.filter((scheme) => shown.some((category) => category.scheme === scheme.id)), categories: shown };
}

/** The place on the site's home page that lists the scheme's categories. */
export function schemePath(scheme: string): string {
	return `${SITE_HOME}#${scheme}`;
}

export function categoryPath(scheme: string, id: string): string {
	return `categories/${scheme}/${id}.html`;
}
