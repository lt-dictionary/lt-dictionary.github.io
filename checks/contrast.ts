import type { Page } from '@playwright/test';

/** The contrast of each element's border or line with the background of the page. */
export const contrastsWithPage = (page: Page, selector: string, property: 'borderTopColor' | 'stroke') =>
	page.locator(selector).evaluateAll((elements, property) => {
		const luminance = (color: string) => {
			const [r, g, b] = color.match(/[\d.]+/g)!.map((c) => (Number(c) / 255 <= 0.03928 ? Number(c) / 255 / 12.92 : ((Number(c) / 255 + 0.055) / 1.055) ** 2.4));
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const page = luminance(getComputedStyle(document.body).backgroundColor);
		return elements.map((element) => {
			const line = luminance(getComputedStyle(element)[property]);
			return (Math.max(line, page) + 0.05) / (Math.min(line, page) + 0.05);
		});
	}, property);

/** The contrast of two colours as `getComputedStyle` gives them. */
export const contrast = (one: string, other: string): number => {
	const luminance = (color: string) => {
		const [r, g, b] = color.match(/[\d.]+/g)!.map((c) => (Number(c) / 255 <= 0.03928 ? Number(c) / 255 / 12.92 : ((Number(c) / 255 + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
	return (light + 0.05) / (dark + 0.05);
};
