import { expect, test } from '@playwright/test';

const ICONS = [
	{ path: '/favicon.ico', type: /^image\/(x-icon|vnd\.microsoft\.icon)/ },
	{ path: '/icon.svg', type: /^image\/svg\+xml/ },
	{ path: '/apple-touch-icon.png', type: /^image\/png/ }
];

/** The home page, an entry, the practice app and a wrong address two folders deep. */
for (const path of ['', 'zodynas/noun/gatve.html', 'practice/', 'zodynas/nera/']) {
	test(`the icons /${path} names are images of the site's root, one drawn at 180 pixels`, async ({ page, request }) => {
		await page.goto(path);
		const links = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((all) => all.map((link) => (link as HTMLLinkElement).href));
		expect(links.map((url) => new URL(url).pathname)).toEqual(ICONS.map((icon) => icon.path));
		for (const [index, url] of links.entries()) {
			const response = await request.get(url);
			expect(response.status(), url).toBe(200);
			expect(response.headers()['content-type'], url).toMatch(ICONS[index].type);
			const width = await page.evaluate(async (src) => {
				const image = new Image();
				image.src = src;
				await image.decode();
				return image.naturalWidth;
			}, url);
			expect(width, url).toBeGreaterThan(0);
			if (url.endsWith('.png')) expect(width).toBe(180);
		}
	});
}
