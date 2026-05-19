/* global d3 */

// ── Fake district data (TB notification rate per 100,000) ─────────────────
const DISTRICTS = [
	{ id: 0,  name: 'Dhule',      row: 0, col: 0, value: 45 },
	{ id: 1,  name: 'Nashik',     row: 0, col: 1, value: 62 },
	{ id: 2,  name: 'Ahmednagar', row: 0, col: 2, value: 58 },
	{ id: 3,  name: 'Pune',       row: 0, col: 3, value: 30 },
	{ id: 4,  name: 'Jalgaon',    row: 1, col: 0, value: 78 },
	{ id: 5,  name: 'Aurangabad', row: 1, col: 1, value: 95 },
	{ id: 6,  name: 'Beed',       row: 1, col: 2, value: 88 },
	{ id: 7,  name: 'Solapur',    row: 1, col: 3, value: 35 },
	{ id: 8,  name: 'Buldhana',   row: 2, col: 0, value: 82 },
	{ id: 9,  name: 'Washim',     row: 2, col: 1, value: 91 },
	{ id: 10, name: 'Osmanabad',  row: 2, col: 2, value: 72 },
	{ id: 11, name: 'Latur',      row: 2, col: 3, value: 28 },
	{ id: 12, name: 'Akola',      row: 3, col: 0, value: 40 },
	{ id: 13, name: 'Yavatmal',   row: 3, col: 1, value: 38 },
	{ id: 14, name: 'Nanded',     row: 3, col: 2, value: 32 },
	{ id: 15, name: 'Bidar',      row: 3, col: 3, value: 18 },
];

const N    = DISTRICTS.length;
const ROWS = 4;
const COLS = 4;
const VALS = DISTRICTS.map(d => d.value);
const MEAN = VALS.reduce((a, b) => a + b, 0) / N;
const S2   = VALS.reduce((sum, v) => sum + (v - MEAN) ** 2, 0) / N;
const S    = Math.sqrt(S2);
const MIN_V = Math.min(...VALS);
const MAX_V = Math.max(...VALS);

let currentMethod = 'getis';

// ── Helpers ───────────────────────────────────────────────────────────────

function fmt(n, dp = 2) {
	return parseFloat(n.toFixed(dp));
}

function colorForValue(v) {
	const t = (v - MIN_V) / (MAX_V - MIN_V);
	// light yellow → orange → dark red
	const r = Math.round(255);
	const g = Math.round(255 * (1 - t));
	const b = Math.round(220 * (1 - t * 1.8));
	return `rgb(${r},${Math.max(0,g)},${Math.max(0,b)})`;
}

function textColor(v) {
	const t = (v - MIN_V) / (MAX_V - MIN_V);
	return t > 0.5 ? '#ffffff' : '#282828';
}

function getNeighborIds(district, includeSelf) {
	const result = [];
	for (let dr = -1; dr <= 1; dr++) {
		for (let dc = -1; dc <= 1; dc++) {
			if (dr === 0 && dc === 0 && !includeSelf) continue;
			const r = district.row + dr;
			const c = district.col + dc;
			if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
				const nb = DISTRICTS.find(d => d.row === r && d.col === c);
				if (nb) result.push(nb.id);
			}
		}
	}
	return result;
}

// ── Grid render ───────────────────────────────────────────────────────────

function renderGrid() {
	const container = document.getElementById('demo-grid');
	if (!container) return;
	container.innerHTML = '';

	DISTRICTS.forEach(d => {
		const cell = document.createElement('div');
		cell.className = 'demo-cell';
		cell.dataset.id = d.id;
		cell.style.backgroundColor = colorForValue(d.value);
		cell.style.color = textColor(d.value);
		cell.innerHTML = `<span class="demo-cell__name">${d.name}</span><span class="demo-cell__val">${d.value}</span>`;
		cell.addEventListener('click', () => selectDistrict(d.id));
		container.appendChild(cell);
	});
}

function highlightGrid(selectedId, neighborIds) {
	document.querySelectorAll('.demo-cell').forEach(cell => {
		const id = parseInt(cell.dataset.id);
		cell.classList.remove('is-selected', 'is-neighbor', 'is-dim');
		if (id === selectedId)         cell.classList.add('is-selected');
		else if (neighborIds.includes(id)) cell.classList.add('is-neighbor');
		else                               cell.classList.add('is-dim');
	});
}

// ── Tabs ──────────────────────────────────────────────────────────────────

function setupTabs() {
	document.querySelectorAll('.demo-tab').forEach(btn => {
		btn.addEventListener('click', () => {
			document.querySelectorAll('.demo-tab').forEach(b => b.classList.remove('is-active'));
			btn.classList.add('is-active');
			currentMethod = btn.dataset.method;
			document.querySelectorAll('.demo-cell').forEach(c =>
				c.classList.remove('is-selected', 'is-neighbor', 'is-dim'));
			document.getElementById('demo-steps').innerHTML =
				'<div class="demo-prompt"><p>← Select a district on the grid to see the step-by-step calculation.</p></div>';
		});
	});
}

// ── District selection ────────────────────────────────────────────────────

function selectDistrict(id) {
	if (currentMethod === 'getis') showGetisSteps(id);
	else showMoranSteps(id);
}

// ── Getis-Ord G*i ─────────────────────────────────────────────────────────

function showGetisSteps(id) {
	const d       = DISTRICTS[id];
	const nbIds   = getNeighborIds(d, true);   // G*i includes self
	const Wi      = nbIds.length;
	const wSum    = nbIds.reduce((s, nid) => s + DISTRICTS[nid].value, 0);
	const numer   = wSum - MEAN * Wi;
	const denom   = S * Math.sqrt((N * Wi - Wi * Wi) / (N - 1));
	const z       = numer / denom;
	const pLabel  = Math.abs(z) > 2.576 ? '< 0.01' : Math.abs(z) > 1.96 ? '< 0.05' : '> 0.05';
	const nbIdsNoSelf = getNeighborIds(d, false);

	let cls, clsColor;
	if      (z >  1.96) { cls = 'Hotspot';         clsColor = '#c1392b'; }
	else if (z < -1.96) { cls = 'Coldspot';         clsColor = '#2980b9'; }
	else                { cls = 'Not Significant';   clsColor = '#7f8c8d'; }

	highlightGrid(id, nbIdsNoSelf);

	const steps = [
		{
			num: 1,
			title: 'Selected District & Global Stats',
			body: `
				<p>You selected <strong>${d.name}</strong> with a TB rate of <span class="sv">${d.value}</span>.</p>
				<div class="sstats">
					<div class="sstat"><span>n</span><strong>${N}</strong></div>
					<div class="sstat"><span>Mean (X̄)</span><strong>${fmt(MEAN)}</strong></div>
					<div class="sstat"><span>Std Dev (S)</span><strong>${fmt(S)}</strong></div>
				</div>`
		},
		{
			num: 2,
			title: 'Identify Neighbours (self included)',
			body: `
				<p>G*<sub>i</sub> uses <strong>queen contiguity</strong> and includes the district itself (diagonal of weight matrix = 1).</p>
				<div class="schips">${nbIds.map(nid => {
					const nb = DISTRICTS[nid];
					return `<span class="schip${nid === id ? ' schip--self' : ''}">
						<small>${nb.name}</small><strong>${nb.value}</strong>
						${nid === id ? '<small>(self)</small>' : ''}
					</span>`;
				}).join('')}</div>
				<p class="seq">W<sub>i</sub> = Σ w<sub>ij</sub> = <span class="sv">${Wi}</span></p>`
		},
		{
			num: 3,
			title: 'Weighted Sum of Values',
			body: `
				<p>Sum all neighbour values (including self):</p>
				<p class="seq">Σ w<sub>ij</sub> · x<sub>j</sub> = ${nbIds.map(nid => DISTRICTS[nid].value).join(' + ')} = <span class="sv">${fmt(wSum)}</span></p>`
		},
		{
			num: 4,
			title: 'Numerator',
			body: `
				<p class="sformula">Numerator = Σ w<sub>ij</sub>·x<sub>j</sub> − X̄·W<sub>i</sub></p>
				<p class="seq">= ${fmt(wSum)} − ${fmt(MEAN)} × ${Wi}</p>
				<p class="seq">= ${fmt(wSum)} − ${fmt(MEAN * Wi)}</p>
				<p class="seq">= <span class="sv">${fmt(numer)}</span></p>
				<p class="snote">${numer > 0 ? '▲ Positive: local sum exceeds what random chance would predict.' : '▼ Negative: local sum is below expectation.'}</p>`
		},
		{
			num: 5,
			title: 'Denominator',
			body: `
				<p class="sformula">Denominator = S · √( (n·W<sub>i</sub> − W<sub>i</sub>²) / (n−1) )</p>
				<p class="seq">= ${fmt(S)} · √( (${N}×${Wi} − ${Wi}²) / (${N}−1) )</p>
				<p class="seq">= ${fmt(S)} · √( ${N * Wi - Wi * Wi} / ${N - 1} )</p>
				<p class="seq">= <span class="sv">${fmt(denom)}</span></p>`
		},
		{
			num: 6,
			title: 'Compute z-score',
			body: `
				<p class="sformula">G*<sub>i</sub> = Numerator / Denominator</p>
				<p class="seq">= ${fmt(numer)} / ${fmt(denom)}</p>
				<p class="seq">= <span class="sv sv--lg">${fmt(z)}</span></p>`
		},
		{
			num: 7,
			title: 'Interpretation',
			body: `
				<div class="szsbar">
					<div class="szsbar__cold ${z < -1.96 ? 'is-hit' : ''}">z &lt; −1.96<br><strong>Coldspot</strong></div>
					<div class="szsbar__null ${Math.abs(z) <= 1.96 ? 'is-hit' : ''}">|z| ≤ 1.96<br><strong>Not significant</strong></div>
					<div class="szsbar__hot ${z > 1.96 ? 'is-hit' : ''}">z &gt; 1.96<br><strong>Hotspot</strong></div>
				</div>
				<p class="seq">z = ${fmt(z)}&ensp;·&ensp;p ${pLabel}</p>
				<p class="sresult" style="border-color:${clsColor};color:${clsColor}"><strong>${d.name}: ${cls}</strong></p>`
		}
	];

	renderSteps(steps);
}

// ── Local Moran's I ───────────────────────────────────────────────────────

function showMoranSteps(id) {
	const d       = DISTRICTS[id];
	const nbIds   = getNeighborIds(d, false);   // Moran's I excludes self
	const zi      = d.value - MEAN;
	const lagSum  = nbIds.reduce((s, nid) => s + (DISTRICTS[nid].value - MEAN), 0);
	const Ii      = (zi / S2) * lagSum;

	const isHigh = zi > 0;
	const isPos  = Ii > 0;
	let cls, clsColor;
	if      ( isPos &&  isHigh) { cls = 'High-High (Hotspot)';       clsColor = '#c1392b'; }
	else if ( isPos && !isHigh) { cls = 'Low-Low (Coldspot)';         clsColor = '#2980b9'; }
	else if (!isPos &&  isHigh) { cls = 'High-Low (Spatial Outlier)'; clsColor = '#e67e22'; }
	else                        { cls = 'Low-High (Spatial Outlier)'; clsColor = '#8e44ad'; }

	highlightGrid(id, nbIds);

	const steps = [
		{
			num: 1,
			title: 'Selected District & Global Stats',
			body: `
				<p>You selected <strong>${d.name}</strong> with a TB rate of <span class="sv">${d.value}</span>.</p>
				<div class="sstats">
					<div class="sstat"><span>n</span><strong>${N}</strong></div>
					<div class="sstat"><span>Mean (X̄)</span><strong>${fmt(MEAN)}</strong></div>
					<div class="sstat"><span>Variance (S²)</span><strong>${fmt(S2)}</strong></div>
				</div>`
		},
		{
			num: 2,
			title: 'Centre the Value',
			body: `
				<p class="sformula">z<sub>i</sub> = x<sub>i</sub> − X̄</p>
				<p class="seq">= ${d.value} − ${fmt(MEAN)} = <span class="sv">${fmt(zi)}</span></p>
				<p class="snote">${zi > 0
					? '▲ Above the mean — higher-than-average TB rate.'
					: '▼ Below the mean — lower-than-average TB rate.'}</p>`
		},
		{
			num: 3,
			title: 'Identify Neighbours (self excluded)',
			body: `
				<p>Unlike G*<sub>i</sub>, Moran's I <strong>excludes the district itself</strong>.</p>
				<div class="schips">${nbIds.map(nid => {
					const nb = DISTRICTS[nid];
					const dev = fmt(nb.value - MEAN);
					const c = dev > 0 ? '#c1392b' : '#2980b9';
					return `<span class="schip">
						<small>${nb.name}</small>
						<strong>${nb.value}</strong>
						<small style="color:${c}">${dev > 0 ? '+' : ''}${dev}</small>
					</span>`;
				}).join('')}</div>
				<p class="snote">Numbers in <span style="color:#c1392b">red</span> are above mean; <span style="color:#2980b9">blue</span> below.</p>`
		},
		{
			num: 4,
			title: 'Spatial Lag — Sum Neighbour Deviations',
			body: `
				<p class="sformula">Σ w<sub>ij</sub> · (x<sub>j</sub> − X̄)</p>
				<p class="seq">= ${nbIds.map(nid => fmt(DISTRICTS[nid].value - MEAN)).join(' + ')}</p>
				<p class="seq">= <span class="sv">${fmt(lagSum)}</span></p>
				<p class="snote">${lagSum > 0
					? 'Positive lag: neighbours tend to be above the mean.'
					: 'Negative lag: neighbours tend to be below the mean.'}</p>`
		},
		{
			num: 5,
			title: 'Compute Local Moran\'s I',
			body: `
				<p class="sformula">I<sub>i</sub> = (z<sub>i</sub> / S²) · Σ w<sub>ij</sub> · (x<sub>j</sub> − X̄)</p>
				<p class="seq">= (${fmt(zi)} / ${fmt(S2)}) × ${fmt(lagSum)}</p>
				<p class="seq">= ${fmt(zi / S2)} × ${fmt(lagSum)}</p>
				<p class="seq">= <span class="sv sv--lg">${fmt(Ii)}</span></p>`
		},
		{
			num: 6,
			title: 'Classify the District',
			body: `
				<table class="sclstable">
					<thead>
						<tr>
							<th></th>
							<th>x<sub>i</sub> &gt; X̄<br><small>(above mean)</small></th>
							<th>x<sub>i</sub> &lt; X̄<br><small>(below mean)</small></th>
						</tr>
					</thead>
					<tbody>
						<tr>
							<td><strong>I<sub>i</sub> &gt; 0</strong></td>
							<td class="${isPos && isHigh ? 'is-match' : ''}">High-High<br><small>Hotspot 🔴</small></td>
							<td class="${isPos && !isHigh ? 'is-match' : ''}">Low-Low<br><small>Coldspot 🔵</small></td>
						</tr>
						<tr>
							<td><strong>I<sub>i</sub> &lt; 0</strong></td>
							<td class="${!isPos && isHigh ? 'is-match' : ''}">High-Low<br><small>Outlier 🟠</small></td>
							<td class="${!isPos && !isHigh ? 'is-match' : ''}">Low-High<br><small>Outlier 🟣</small></td>
						</tr>
					</tbody>
				</table>
				<p class="seq">I<sub>i</sub> = ${fmt(Ii)} · z<sub>i</sub> = ${fmt(zi)}</p>
				<p class="sresult" style="border-color:${clsColor};color:${clsColor}"><strong>${d.name}: ${cls}</strong></p>`
		}
	];

	renderSteps(steps);
}

// ── Render step cards ─────────────────────────────────────────────────────

function renderSteps(steps) {
	const container = document.getElementById('demo-steps');
	container.innerHTML = steps.map(s => `
		<div class="step-card">
			<div class="step-card__hd">
				<span class="step-card__num">${s.num}</span>
				<h4 class="step-card__title">${s.title}</h4>
			</div>
			<div class="step-card__bd">${s.body}</div>
		</div>
	`).join('');
}

// ── Public init ───────────────────────────────────────────────────────────

function init() {
	if (!document.getElementById('demo-grid')) return;
	renderGrid();
	setupTabs();
}

export default { init };
