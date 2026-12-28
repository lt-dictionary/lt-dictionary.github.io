/**
 * Loading budgets of `website/browser-support`, measured under an emulation of the reference
 * device class. Simulated throttling estimates timings from a trace, so the result depends
 * little on how fast the machine running the check is; a run can still come out slow on a busy
 * CI runner, so each address is measured 3 times and judged by its median run.
 */
const { readdirSync, readFileSync } = require('node:fs');
const { join, relative } = require('node:path');
const { gzipSync } = require('node:zlib');

const PORT = 4174;
const DICTIONARY = ['cases.html', 'conjugation.html', 'diminutives.html', 'letters/p.html', 'verb/aplankyti.html', 'verb/ryskinti.html', 'noun/gatve.html', 'adjective/aiskus.html', 'categories/topic/colors.html', 'sakiniai/vaziuoti.html'];
const FIXED = ['', ...DICTIONARY.map((path) => `zodynas/${path}`), 'practice/', 'practice/#/sentences/v1.1.3-7-10.xhul4y', 'practice/#/decks'];

/** Every HTML file under [dir], as paths relative to [root]. */
function htmlFiles(root, dir = root) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return htmlFiles(root, path);
		return entry.name.endsWith('.html') ? [relative(root, path)] : [];
	});
}

/**
 * The heaviest page of the built dictionary website by its size with gzip, so that a page that grows
 * is measured without being named here. Size only picks the page; its load time is what is judged.
 */
function heaviestDictionaryPage(dist = join(__dirname, 'dist')) {
	const root = join(dist, 'zodynas');
	const sized = htmlFiles(root).map((path) => ({ path, size: gzipSync(readFileSync(join(root, path))).length }));
	return `zodynas/${sized.reduce((a, b) => (b.size > a.size ? b : a)).path.split('\\').join('/')}`;
}

const HEAVIEST = heaviestDictionaryPage();
const ALL = FIXED.includes(HEAVIEST) ? FIXED : [...FIXED, HEAVIEST];

/** `LIGHTHOUSE_PART=2/4` measures the second of four parts of the addresses, so that parts can run side by side, each in its own folder. */
const [PART, PARTS] = (process.env.LIGHTHOUSE_PART ?? '1/1').split('/').map(Number);
const PATHS = ALL.filter((_, index) => index % PARTS === PART - 1);

module.exports = {
	ci: {
		collect: {
			startServerCommand: `node ${join(__dirname, 'checks/server.mjs')} ${join(__dirname, 'dist')} ${PORT}`,
			startServerReadyPattern: 'Serving',
			url: PATHS.map((path) => `http://localhost:${PORT}/${path}`),
			numberOfRuns: 3,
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
				'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median-run' }],
				'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median-run' }],
				'total-blocking-time': ['error', { maxNumericValue: 200, aggregationMethod: 'median-run' }],
				'categories:accessibility': ['error', { minScore: 1 }]
			}
		},
		// Reports stay on disk: the default target would publish them to a public server.
		upload: { target: 'filesystem', outputDir: join(process.cwd(), PARTS > 1 ? 'reports' : '.tmp/lighthouse') }
	}
};
