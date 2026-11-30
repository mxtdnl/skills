// Export and import, as seen by the application shell (S12). The formats and rules are in
// src/report/export.js and src/report/merge.js and documented in docs/DATA-SCHEMA.md. Files are
// made in the browser and saved with a download link; nothing is sent anywhere.

import { buildExport, validateExport, exportFilename, responsesCsv, scoresCsv } from '../report/export.js';
import { mergeImport, describeImport, ImportRefused } from '../report/merge.js';

export const TRANSFER_AVAILABLE = true;
export const TRANSFER_NOTICE = '';

/** Offer text as a file download. */
export function download(doc, filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = doc.createElement('a');
  a.href = url;
  a.download = filename;
  a.hidden = true;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Export the participant's data.
 * @param {{ store: object, registry: object }} app
 * @param {'json' | 'responses' | 'scores'} [kind]
 * @param {{ doc?: Document, now?: () => number }} [options]
 * @returns {Promise<{ ok: boolean, message: string, filename?: string }>}
 */
export async function exportData(app, kind = 'json', { doc = document, now = () => Date.now() } = {}) {
  let bundle;
  try {
    bundle = await buildExport(app.store, { now });
  } catch (e) {
    return { ok: false, message: e.message };
  }
  const problems = validateExport(bundle);
  if (problems.length) {
    // Never offer a file that fails the data schema: it could not be imported or analysed.
    return { ok: false, message: `The export was stopped because some of the data in this browser does not pass its checks (${problems.length} ${problems.length === 1 ? 'problem' : 'problems'}). Nothing was saved. First problem: ${problems[0]}` };
  }
  const filename = exportFilename(bundle.participantId, new Date(now()), kind);
  if (kind === 'json') download(doc, filename, `${JSON.stringify(bundle, null, 2)}\n`, 'application/json');
  else if (kind === 'responses') download(doc, filename, await responsesCsv(bundle, app.registry), 'text/csv;charset=utf-8');
  else if (kind === 'scores') download(doc, filename, scoresCsv(bundle, app.registry), 'text/csv;charset=utf-8');
  else return { ok: false, message: `Unknown export: ${kind}` };
  const consent = bundle.evaluationConsent ? 'It is marked as agreed for programme evaluation.' : 'It is marked as not agreed for programme evaluation.';
  return { ok: true, filename, message: `Saved ${filename}. ${consent}` };
}

/**
 * Import a previously exported JSON file.
 * @param {{ store: object, registry: object }} app
 * @param {File | null} file
 * @returns {Promise<{ ok: boolean, message: string, report?: object }>}
 */
export async function importData(app, file) {
  if (!file) return { ok: false, message: 'Choose a file to import.' };
  let text;
  try {
    text = await file.text();
  } catch {
    return { ok: false, message: 'This file could not be opened. Nothing was imported.' };
  }
  try {
    const report = await mergeImport(app.store, text, { registry: app.registry });
    return { ok: true, report, message: describeImport(report) };
  } catch (e) {
    if (e instanceof ImportRefused) return { ok: false, message: e.message };
    return { ok: false, message: `The import stopped because of an error: ${e.message}` };
  }
}
