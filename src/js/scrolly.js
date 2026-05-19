/* global d3 */
import scrollama from 'scrollama';

// ── Grid dimensions ───────────────────────────────────────────────────────
const COLS = 16;
const ROWS = 10;
const N = COLS * ROWS;

// ── Pre-computed dot patterns ─────────────────────────────────────────────
// Each pattern is an array of N values: 1=hot, 0=cold, 0.5=neutral

function makeGrid(fn) {
	return Array.from({ length: N }, (_, i) => fn(Math.floor(i / COLS), i % COLS));
}

// Deterministic "random" using a simple LCG so it looks random but never changes
function lcgRandom(seed) {
	let s = seed;
	return () => {
		s = (s * 1664525 + 1013904223) & 0xffffffff;
		return (s >>> 0) / 0xffffffff;
	};
}
const rng = lcgRandom(42);
const RANDOM_VALS = Array.from({ length: N }, () => {
	const r = rng();
	if (r < 0.33) return 0;
	if (r < 0.66) return 0.5;
	return 1;
});

const PATTERNS = {
	neutral: makeGrid(() => 0.5),

	clustering: makeGrid((r, c) => {
		// Hot cluster: top-left area; cold cluster: bottom-right area
		const hotDist  = Math.sqrt(Math.pow(r / ROWS - 0.25, 2) + Math.pow(c / COLS - 0.25, 2));
		const coldDist = Math.sqrt(Math.pow(r / ROWS - 0.78, 2) + Math.pow(c / COLS - 0.78, 2));
		if (hotDist  < 0.22) return 1;
		if (hotDist  < 0.35) return 0.75;
		if (coldDist < 0.22) return 0;
		if (coldDist < 0.35) return 0.25;
		return 0.5;
	}),

	random: makeGrid((r, c) => RANDOM_VALS[r * COLS + c]),

	dispersion: makeGrid((r, c) => ((r + c) % 2 === 0 ? 1 : 0)),

	tb: makeGrid((r, c) => {
		// Multiple overlapping hot clusters to mimic TB spatial pattern
		const centres = [[0.25, 0.3], [0.45, 0.55], [0.7, 0.4], [0.55, 0.2]];
		const minD = Math.min(...centres.map(([cr, cc]) =>
			Math.sqrt(Math.pow(r / ROWS - cr, 2) + Math.pow(c / COLS - cc, 2))
		));
		if (minD < 0.15) return 1;
		if (minD < 0.28) return 0.75;
		if (minD < 0.40) return 0.5;
		return 0.15;
	}),
};

// ── Color helper ──────────────────────────────────────────────────────────
function dotFill(v) {
	if (v >= 0.75) return '#e74c3c';
	if (v >= 0.55) return '#e67e22';
	if (v <= 0.25) return '#2980b9';
	if (v <= 0.45) return '#5dade2';
	return 'rgba(255,255,255,0.18)';
}

function dotOpacity(v) {
	if (v >= 0.55 || v <= 0.45) return 0.85;
	return 0.25;
}

// ── State ─────────────────────────────────────────────────────────────────
let svgDots = null;
let currentPattern = null;
let labelEl = null;

// ── Build the sticky SVG ──────────────────────────────────────────────────
function buildFigure() {
	const fig = document.getElementById('bg-figure');
	if (!fig) return;

	const svg = d3.select(fig)
		.append('svg')
		.attr('width', '100%')
		.attr('height', '100%');

	// dark background
	svg.append('rect').attr('width', '100%').attr('height', '100%').attr('fill', '#0f1729');

	// dots
	const data = Array.from({ length: N }, (_, i) => ({
		row: Math.floor(i / COLS),
		col: i % COLS,
		v: 0.5,
	}));

	svgDots = svg.selectAll('circle')
		.data(data)
		.join('circle')
		.attr('cx', d => `${(d.col + 0.5) * (100 / COLS)}%`)
		.attr('cy', d => `${(d.row + 0.5) * (100 / ROWS)}%`)
		.attr('r', 6)
		.attr('fill', d => dotFill(d.v))
		.attr('opacity', d => dotOpacity(d.v));

	// centre label overlay (shows SA > 0 etc.)
	labelEl = document.createElement('div');
	labelEl.className = 'scrolly-label';
	fig.appendChild(labelEl);
}

// ── Transition dots to a new pattern ─────────────────────────────────────
function transitionTo(patternName) {
	if (!svgDots || currentPattern === patternName) return;
	currentPattern = patternName;
	const vals = PATTERNS[patternName] || PATTERNS.neutral;

	svgDots
		.data(svgDots.data().map((d, i) => ({ ...d, v: vals[i] })))
		.transition()
		.duration(700)
		.ease(d3.easeCubicInOut)
		.attr('fill', d => dotFill(d.v))
		.attr('opacity', d => dotOpacity(d.v));
}

function setLabel(html, cls) {
	if (!labelEl) return;
	labelEl.innerHTML = html;
	labelEl.className = 'scrolly-label' + (cls ? ' ' + cls : '');
}

// ── Step → visual config ──────────────────────────────────────────────────
const STEP_MAP = {
	'intro':      { pattern: 'neutral',    label: '',                              labelCls: '' },
	'tobler':     { pattern: 'neutral',    label: '',                              labelCls: '' },
	'definition': { pattern: 'neutral',    label: '',                              labelCls: '' },
	'clustering': { pattern: 'clustering', label: 'SA &gt; 0 &nbsp;·&nbsp; Clustering', labelCls: 'is-hot' },
	'random':     { pattern: 'random',     label: 'SA ≈ 0 &nbsp;·&nbsp; Random',        labelCls: 'is-neutral' },
	'dispersion': { pattern: 'dispersion', label: 'SA &lt; 0 &nbsp;·&nbsp; Dispersion',  labelCls: 'is-cold' },
	'tb-intro':   { pattern: 'tb',         label: 'TB cluster pattern',            labelCls: 'is-hot' },
	'reason-1':   { pattern: 'tb',         label: 'Transmission',                  labelCls: 'is-hot' },
	'reason-2':   { pattern: 'tb',         label: 'Reactivation',                  labelCls: 'is-hot' },
	'reason-3':   { pattern: 'tb',         label: 'Social determinants',           labelCls: 'is-hot' },
	'reason-4':   { pattern: 'tb',         label: 'Strain characteristics',        labelCls: 'is-hot' },
	'clt':        { pattern: 'tb',         label: '',                              labelCls: '' },
};

// ── Init ──────────────────────────────────────────────────────────────────
function init() {
	if (!document.getElementById('bg-figure')) return;

	buildFigure();

	const scroller = scrollama();

	scroller
		.setup({ step: '#bg-steps .step', offset: 0.5, debug: false })
		.onStepEnter(({ element }) => {
			const key = element.dataset.step;
			const cfg = STEP_MAP[key] || STEP_MAP['intro'];

			transitionTo(cfg.pattern);
			setLabel(cfg.label, cfg.labelCls);

			document.querySelectorAll('#bg-steps .step').forEach(s => s.classList.remove('is-active'));
			element.classList.add('is-active');
		})
		.onStepExit(({ element }) => {
			element.classList.remove('is-active');
		});

	window.addEventListener('resize', scroller.resize);
}

export default { init };
