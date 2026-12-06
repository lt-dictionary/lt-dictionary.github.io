/**
 * Loading budgets of the dictionary website, which the portal shares,
 * measured under the same emulation of the reference device class.
 */
const PORT = 4176;

module.exports = {
	ci: {
		collect: {
			startServerCommand: `node checks/server.mjs dist ${PORT}`,
			startServerReadyPattern: 'Serving',
			url: [`http://localhost:${PORT}/`],
			numberOfRuns: 1,
			settings: {
				formFactor: 'mobile',
				screenEmulation: { mobile: true, width: 360, height: 640, deviceScaleFactor: 2, disabled: false },
				throttlingMethod: 'simulate',
				// 1.6 Mbit/s and 150 ms round trips; CPU slowdown 6 is DevTools' "low-tier mobile".
				throttling: { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 6 },
				onlyCategories: ['performance', 'accessibility'],
				chromeFlags: '--no-sandbox --headless=new'
			}
		},
		assert: {
			assertions: {
				'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
				'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
				'total-blocking-time': ['error', { maxNumericValue: 200 }],
				'categories:accessibility': ['error', { minScore: 1 }]
			}
		},
		// Reports stay on disk: the default target would publish them to a public server.
		upload: { target: 'filesystem', outputDir: '.tmp/lighthouse' }
	}
};
