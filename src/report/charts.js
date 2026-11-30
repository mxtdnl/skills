// Accessible SVG bars (S11; audit I-4). Every chart is a role="img" SVG with a <title> that
// states the value in words, and the value is also printed as text beside the bar, so nothing
// depends on reading the graphic or on colour. Built with createElementNS and textContent only
// (audit K-5). The fill takes the accent of its context (data-skill); the track, the zero line
// and the comparison marker use --text, so their contrast never depends on the accent.

const NS = 'http://www.w3.org/2000/svg';
const W = 240;
const H = 24;
const TRACK_Y = 5;
const TRACK_H = 14;

let uid = 0;

function svgEl(doc, tag, attrs = {}) {
  const el = doc.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * A horizontal bar on a fixed scale.
 * @param {Document} doc
 * @param {{ value: number, min: number, max: number, label: string, marker?: number | null, markerLabel?: string }} opts
 *   label: the text alternative, for example "Problems solved exactly: 63%"
 *   marker: an optional comparison point on the same scale (for example, the chance level)
 * @returns {SVGSVGElement}
 */
export function barChart(doc, { value, min, max, label, marker = null, markerLabel = '' }) {
  const id = `chart-${++uid}`;
  const x = (v) => ((clamp(v, min, max) - min) / (max - min)) * W;
  const svg = svgEl(doc, 'svg', { class: 'bar-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-labelledby': id, focusable: 'false', preserveAspectRatio: 'none' });
  const title = svgEl(doc, 'title', { id });
  title.textContent = marker === null ? label : `${label}. ${markerLabel}`;
  svg.append(title);
  svg.append(svgEl(doc, 'rect', { class: 'bar-track', x: 0, y: TRACK_Y, width: W, height: TRACK_H }));
  if (min < 0 && max > 0) {
    // Signed scale: the fill runs from zero towards the value.
    const zero = x(0);
    const end = x(value);
    svg.append(svgEl(doc, 'rect', { class: 'bar-fill', x: Math.min(zero, end), y: TRACK_Y, width: Math.max(Math.abs(end - zero), 0.0001), height: TRACK_H }));
    svg.append(svgEl(doc, 'rect', { class: 'bar-zero', x: zero - 1, y: TRACK_Y, width: 2, height: TRACK_H }));
  } else {
    svg.append(svgEl(doc, 'rect', { class: 'bar-fill', x: 0, y: TRACK_Y, width: Math.max(x(value), 0.0001), height: TRACK_H }));
  }
  svg.append(svgEl(doc, 'rect', { class: 'bar-outline', x: 1, y: TRACK_Y + 1, width: W - 2, height: TRACK_H - 2 }));
  if (marker !== null && Number.isFinite(marker)) {
    svg.append(svgEl(doc, 'rect', { class: 'bar-marker', x: clamp(x(marker) - 1.5, 0, W - 3), y: 0, width: 3, height: H }));
  }
  return svg;
}
