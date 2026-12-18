import {
	readFileSync as read,
	writeFileSync as write,
	mkdirSync,
	readdirSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
process.chdir(import.meta.dirname);
const out = "docs/images",
	file = (_, n) => n,
	data = (_, n) => read(n, "utf8").replace(/^\uFEFF/, "");
const csv = (i, n) => {
	const [h, ...rows] = data(i, n).trim().split(/\r?\n/);
	const keys = h.split(",");
	return rows.map((r) =>
		Object.fromEntries(r.split(",").map((v, j) => [keys[j], v])),
	);
};
const col = (a, k) => a.map((x) => +x[k]),
	sum = (a, k) => col(a, k).reduce((s, x) => s + x, 0),
	min = (a, k) => Math.min(...col(a, k)),
	max = (a, k) => Math.max(...col(a, k));
const fmt = (x, d = 2) => Number(x).toFixed(d),
	f = (x) => +fmt(x),
	esc = (x) =>
		String(x)
			.replaceAll("&", "&amp;")
			.replaceAll("<", "&lt;")
			.replaceAll(">", "&gt;");
const navy = "#102a45",
	ink = "#183650",
	muted = "#475f76",
	teal = "#007866",
	blue = "#225bca",
	orange = "#bc430d",
	grid = "#d7e2ec",
	bg = "#f6f9fc",
	pale = "#e1f4ef",
	sand = "#fff0df",
	white = "#fff";
const rect = (x, y, w, h, c, r = 0) =>
	'<rect x="' +
	f(x) +
	'" y="' +
	f(y) +
	'" width="' +
	f(w) +
	'" height="' +
	f(h) +
	'" rx="' +
	r +
	'" fill="' +
	c +
	'"/>';
const txt = (x, y, s, size = 20, c = ink, w = 500, a = "start") =>
	'<text x="' +
	f(x) +
	'" y="' +
	f(y) +
	'" text-anchor="' +
	a +
	'" fill="' +
	c +
	'" font-size="' +
	size +
	'" font-weight="' +
	w +
	'">' +
	esc(s) +
	"</text>";
const mid = (x, y, s, size = 20, c = ink, w = 600) =>
	txt(x, y, s, size, c, w, "middle");
const line = (x, y, u, v, c = grid, w = 1, d = "") =>
	'<path stroke="' +
	c +
	'" stroke-width="' +
	f(w) +
	'" ' +
	(d ? 'stroke-dasharray="' + d + '"' : "") +
	' d="M' +
	f(x) +
	" " +
	f(y) +
	" L" +
	f(u) +
	" " +
	f(v) +
	'" />';
const dot = (x, y, r, c, stroke = white, w = 2) =>
	'<circle cx="' +
	f(x) +
	'" cy="' +
	f(y) +
	'" r="' +
	r +
	'" fill="' +
	c +
	'" stroke="' +
	stroke +
	'" stroke-width="' +
	w +
	'"/>';
const path = (pts, c, w = 4, d = "") =>
	'<polyline points="' +
	pts.map((p) => p.map(f).join(",")).join(" ") +
	'" fill="none" stroke="' +
	c +
	'" stroke-width="' +
	w +
	'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="' +
	d +
	'"/>';
const svg = (s, w = 800, h = 480) =>
	'<svg xmlns="http://www.w3.org/2000/svg" width="' +
	w +
	'" height="' +
	h +
	'" viewBox="0 0 ' +
	w +
	" " +
	h +
	'" font-family="Arial, sans-serif">' +
	s +
	"</svg>";
const save = (n, s, h = 480) => write(join(out, n + ".svg"), svg(s, 800, h));
const frame = (title, scope, h = 480) =>
	rect(0, 0, 800, h, bg) +
	txt(30, 42, title, 28, navy, 700) +
	txt(30, 74, scope, 19, muted);
const legend = (x, y, c, s, d = "") =>
	line(x, y - 6, x + 34, y - 6, c, 5, d) + txt(x + 45, y, s, 20, c, 700);
const scale = (a, b, c, d) => (x) => c + ((x - a) * (d - c)) / (b - a);
function gridXY(X, Y, xs, ys, x1 = 92, x2 = 758, yt = 134, yb = 396) {
	return (
		xs
			.map(
				(x) => line(X(x), yt, X(x), yb) + mid(X(x), yb + 28, x, 19, muted, 500),
			)
			.join("") +
		ys
			.map(
				(y) =>
					line(x1, Y(y), x2, Y(y)) +
					txt(x1 - 12, Y(y) + 7, y, 19, muted, 500, "end"),
			)
			.join("")
	);
}
{
	const raw = ["baseline", "dispatch"].map((n) =>
			csv(7, "raw/nominal_" + n + ".csv"),
		),
		m = csv(7, "reports/metrics.csv");
	assert.equal(fmt((1 - m[1].cost_USD / m[0].cost_USD) * 100), "32.82");
	assert.equal(m.length, 10);
	let a = frame(
		"When the tank replaces the pump",
		"Synthetic demand   /   Assumed hourly prices   ·   Base scenario",
		555,
	);
	const X = scale(0, 24, 92, 752),
		P = scale(0, 0.4, 239, 127),
		Q = scale(0, 90, 462, 315);
	a +=
		rect(X(16), 104, X(21) - X(16), 359, sand) +
		txt(34, 114, "Price (USD/kWh)", 19, ink, 700);
	for (const [y, ticks] of [
		[P, [0, 0.2, 0.4]],
		[Q, [0, 40, 80]],
	])
		for (const v of ticks)
			a +=
				line(92, y(v), 752, y(v)) + txt(74, y(v) + 6, v, 18, muted, 500, "end");
	for (let t = 0; t <= 24; t += 4)
		a += mid(X(t), 492, t, 20, muted) + line(X(t), 314, X(t), 461);
	for (const r of raw[0])
		a += rect(
			X(+r.hour) + 1,
			P(+r.USD_kWh),
			25,
			239 - P(+r.USD_kWh),
			r.USD_kWh > 0.3 ? orange : "#859eb5",
			2,
		);
	a += txt(36, 289, "Flow (m³/h)", 20, ink, 700);
	for (const [i, r] of raw.entries()) {
		const c = i ? teal : blue;
		a +=
			legend(
				215 + 235 * i,
				289,
				c,
				i ? "Optimized" : "Baseline",
				i ? "" : "9 5",
			) +
			path(
				r.flatMap((q) => [
					[X(q.hour), Q(q.pump_m3h)],
					[X(+q.hour + 1), Q(q.pump_m3h)],
				]),
				c,
				4,
				i ? "" : "9 5",
			);
	}
	a += mid(
		423,
		534,
		"Hour of day   /   No optimized pumping from 16:00 to 21:00",
		20,
	);
	save("schedule", a, 555);
	let b = frame(
		"Cost moves, energy stays fixed",
		"Synthetic scenarios   /   Each pair supplies the same volume",
	);
	b +=
		legend(220, 115, blue, "Baseline") +
		legend(474, 115, teal, "Optimized") +
		txt(213, 157, "Cost (USD/day)", 20, ink, 700) +
		txt(505, 157, "Energy (kWh/day)", 20, ink, 700);
	for (const [j, n] of [
		"Base",
		"Flat tariff",
		"Lower efficiency",
		"Higher demand",
		"Higher head",
	].entries()) {
		const y = 183 + 58 * j;
		b += txt(26, y + 20, n, 19, ink, 600);
		for (const [k, r] of m.slice(2 * j, 2 * j + 2).entries()) {
			const c = k ? teal : blue,
				yy = y + 22 * k;
			for (const [x, key, d, scale] of [
				[213, "cost_USD", 2, 5.5],
				[505, "energy_kWh", 3, 1.09],
			]) {
				const w = +r[key] * scale;
				b +=
					rect(x, yy - 10, w, 13, c, 2) +
					txt(x + w + 7, yy + 3, fmt(r[key], d), 17, c, 600);
			}
		}
	}
	save("scenarios", b, 490);
}
