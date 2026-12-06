import { defineConfig, devices } from '@playwright/test';

const PORT = 4175;

export default defineConfig({
	testDir: 'checks',
	reporter: 'list',
	outputDir: '.tmp/playwright',
	use: { baseURL: `http://localhost:${PORT}/` },
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: `node checks/server.mjs dist ${PORT}`,
		url: `http://localhost:${PORT}/index.html`,
		reuseExistingServer: false
	}
});
