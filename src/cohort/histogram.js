// Accessible SVG histogram for the cohort view (S13). A role="img" SVG whose <title> gives n and
// the count in every bin in words, so nothing depends on reading the graphic or on colour. Built
// with createElementNS and textContent only (audit K-5). Bars take the accent of their context
// (data-skill); outlines, axis and labels use the text colours.

const NS = 'http://www.w3.org/2000/svg';
const W = 320;
const H = 150;
const PAD = { left: 30, right: 8, top: 8, bottom: 26 };

let uid = 0;

function el(doc, tag, attrs = {}, text = null) {
  const e = doc.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== null) e.textContent = text;
  return e;
}

/** A number for an axis or a bin label: whole numbers as they are, others to at most two places. */
export function tick(v) {
  if (Number.isInteger(v)) return String(v);
  return String(Math.round(v * 100) / 100);
}

/** The label of bin i: "3" for integer bins, otherwise "0.2 to 0.3". */
export function binLabel(bins, edges, i) {
  return bins.integer ? tick(edges[i]) : `${tick(edges[i])} to ${tick(edges[i + 1])}`;
}

/**
 * @param {Document} doc
 * @param {{ label: string, n: number, hist: { edges: number[], counts: number[], outside: number }, bins: { integer: boolean } }} d
 * @returns {SVGSVGElement}
 */
export function histogramChart(doc, d) {
  const id = `hist-${++uid}`;
  const { edges, counts } = d.hist;
  const k = counts.length;
  const top = Math.max(1, ...counts);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const bw = plotW / k;
  const words = counts.map((c, i) => `${binLabel(d.bins, edges, i)}: ${c}`).join('; ');
  const svg = el(doc, 'svg', { class: 'histogram', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-labelledby': id, focusable: 'false' });
  svg.append(el(doc, 'title', { id }, `${d.label}. Histogram of ${d.n} ${d.n === 1 ? 'value' : 'values'}. Count in each range: ${words}.`));
  // Axis: baseline and the count at the top.
  svg.append(el(doc, 'rect', { class: 'hist-axis', x: PAD.left, y: PAD.top + plotH, width: plotW, height: 2 }));
  svg.append(el(doc, 'rect', { class: 'hist-axis', x: PAD.left - 2, y: PAD.top, width: 2, height: plotH + 2 }));
  svg.append(el(doc, 'text', { class: 'hist-text', x: PAD.left - 6, y: PAD.top + 8, 'text-anchor': 'end' }, String(top)));
  svg.append(el(doc, 'text', { class: 'hist-text', x: PAD.left - 6, y: PAD.top + plotH, 'text-anchor': 'end' }, '0'));
  counts.forEach((c, i) => {
    const h = (c / top) * plotH;
    if (c > 0) svg.append(el(doc, 'rect', { class: 'hist-bar', x: PAD.left + i * bw + 1, y: PAD.top + plotH - h, width: Math.max(bw - 2, 1), height: h }));
  });
  // Labels: the first and last edge, or every integer bin when there are few.
  const y = H - 8;
  if (d.bins.integer && k <= 12) {
    counts.forEach((_, i) => svg.append(el(doc, 'text', { class: 'hist-text', x: PAD.left + (i + 0.5) * bw, y, 'text-anchor': 'middle' }, tick(edges[i]))));
  } else {
    svg.append(el(doc, 'text', { class: 'hist-text', x: PAD.left, y, 'text-anchor': 'start' }, tick(edges[0])));
    svg.append(el(doc, 'text', { class: 'hist-text', x: PAD.left + plotW, y, 'text-anchor': 'end' }, tick(edges[k])));
  }
  return svg;
}
