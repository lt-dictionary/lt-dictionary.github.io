import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const SITE = `http://localhost:${PORT}/`;
const SEARCH_FIELD = 'search-field.spec.ts';

/** One server for the whole built site; each part's checks start from that part's folder. */
export default defineConfig({
	reporter: 'list',
	outputDir: '.tmp/playwright',
	projects: [
		{ name: 'site', testDir: 'checks/site', use: { ...devices['Desktop Chrome'], baseURL: SITE } },
		{ name: 'portal', testDir: 'checks/portal', use: { ...devices['Desktop Chrome'], baseURL: SITE } },
		{ name: 'dictionary', testDir: 'checks/dictionary', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}zodynas/` } },
		{ name: 'practice', testDir: 'checks/practice', use: { ...devices['Desktop Chrome'], baseURL: `${SITE}practice/`, reducedMotion: 'reduce' } },
		// Browsers draw fields differently, so the search field is measured in the other two engines as well.
		{ name: 'firefox', testDir: 'checks/site', testMatch: SEARCH_FIELD, use: { ...devices['Desktop Firefox'], baseURL: SITE } },
		{ name: 'webkit', testDir: 'checks/site', testMatch: SEARCH_FIELD, use: { ...devices['Desktop Safari'], baseURL: SITE } }
	],
	webServer: {
		command: `node checks/server.mjs dist ${PORT}`,
		url: `${SITE}index.html`,
		reuseExistingServer: false
	}
});
