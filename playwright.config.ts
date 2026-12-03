import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
	testDir: 'checks',
	reporter: 'list',
	outputDir: '.tmp/playwright',
	use: { baseURL: `http://localhost:${PORT}/repository/` },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: `node checks/server.mjs dist ${PORT}`,
		url: `http://localhost:${PORT}/repository/index.html`,
		reuseExistingServer: false
	}
});
