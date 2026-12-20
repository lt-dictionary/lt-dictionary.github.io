/**
 * Loading budgets of `website/browser-support`, measured under an emulation of the reference
 * device class. Simulated throttling estimates timings from a trace, so the result depends
 * little on how fast the machine running the check is.
 */
const PORT = 4174;
const DICTIONARY = ['index.html', 'cases.html', 'letters/p.html', 'verb/aplankyti.html', 'verb/ryskinti.html', 'adjective/aiskus.html', 'categories/topic/colors.html', 'sakiniai/vaziuoti.html'];
const PATHS = ['', ...DICTIONARY.map((path) => `zodynas/${path}`), 'practice/', 'practice/#/sentences/v1.1.3-7-10.xhul4y', 'practice/#/decks'];

module.exports = {
	ci: {
		collect: {
			startServerCommand: `node checks/server.mjs dist ${PORT}`,
			startServerReadyPattern: 'Serving',
			url: PATHS.map((path) => `http://localhost:${PORT}/${path}`),
			numberOfRuns: 1,
			settings: {
				formFactor: 'mobile',
				screenEmulation: { mobile: true, width: 360, height: 640, deviceScaleFactor: 2, disabled: false },
				throttlingMethod: 'simulate',
				// 1.6 Mbit/s and 150 ms round trips; CPU slowdown 6 is DevTools' "low-tier mobile",
				// standing for four Cortex-A53 cores at about 1.4 GHz.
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
