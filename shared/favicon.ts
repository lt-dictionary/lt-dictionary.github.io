/** The site's icon: its files at the site's root, kept in shared/favicon/, and the elements that name them in a page's head. The last two are named by the practice app's manifest alone. */
export const ICON_PATHS = ['favicon.ico', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];

/**
 * `root` leads from the page to the site's root, as in `menuHead`. The pixel icon comes first and states
 * its size: without `sizes`, Chrome takes it instead of the vector one.
 */
export function iconLinks(root: string): string {
	return `<link rel="icon" href="${root}favicon.ico" sizes="32x32">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">`;
}
