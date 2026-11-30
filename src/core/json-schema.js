// A small JSON Schema (draft 2020-12) validator for the subset of keywords that
// docs/data-schema.json uses: type, const, enum, pattern, format (date-time), minimum, maximum,
// items, properties, required, additionalProperties, $ref (to "#/$defs/<name>") and oneOf.
// Any other keyword is reported as unsupported, so a schema that grows beyond this subset fails
// loudly instead of passing silently.
//
// The export (S12) validates every file against the JSON Schema document itself, the one
// toJsonSchema() in schema.js writes to docs/data-schema.json, as well as with validate(), which
// adds the cross-field rules a JSON Schema cannot express.

const KNOWN = new Set(['$schema', '$id', 'title', 'description', '$defs', 'type', 'const', 'enum', 'pattern', 'format',
  'minimum', 'maximum', 'items', 'properties', 'required', 'additionalProperties', '$ref', 'oneOf']);

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;

function typeOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function resolve(root, ref) {
  const m = /^#\/\$defs\/([A-Za-z0-9_]+)$/.exec(ref);
  if (!m || !root.$defs || !root.$defs[m[1]]) throw new RangeError(`json-schema: cannot resolve $ref ${ref}`);
  return root.$defs[m[1]];
}

function check(root, schema, value, path, errors) {
  for (const k of Object.keys(schema)) if (!KNOWN.has(k)) throw new RangeError(`json-schema: unsupported keyword "${k}" at ${path}`);
  if (schema.$ref) check(root, resolve(root, schema.$ref), value, path, errors);
  if (schema.oneOf) {
    const passing = schema.oneOf.filter((s) => { const e = []; check(root, s, value, path, e); return e.length === 0; }).length;
    if (passing !== 1) errors.push({ path, message: `must match exactly one schema in oneOf (matched ${passing})` });
  }
  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual = typeOf(value);
    const ok = allowed.includes(actual) || (actual === 'integer' && allowed.includes('number'));
    if (!ok) { errors.push({ path, message: `must be ${allowed.join(' or ')}, got ${actual}` }); return; }
  }
  if (schema.const !== undefined && !same(value, schema.const)) errors.push({ path, message: `must be ${JSON.stringify(schema.const)}` });
  if (schema.enum && !schema.enum.some((e) => same(e, value))) errors.push({ path, message: `must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}` });
  if (typeof value === 'string') {
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) errors.push({ path, message: `does not match ${schema.pattern}` });
    if (schema.format === 'date-time' && (!ISO_RE.test(value) || Number.isNaN(Date.parse(value)))) errors.push({ path, message: 'must be an ISO 8601 date-time' });
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push({ path, message: `must be at least ${schema.minimum}` });
    if (schema.maximum !== undefined && value > schema.maximum) errors.push({ path, message: `must be at most ${schema.maximum}` });
  }
  if (Array.isArray(value) && schema.items) value.forEach((v, i) => check(root, schema.items, v, `${path}[${i}]`, errors));
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const props = schema.properties || {};
    for (const k of schema.required || []) if (!(k in value)) errors.push({ path: `${path}.${k}`, message: 'is required' });
    for (const [k, v] of Object.entries(value)) {
      if (k in props) check(root, props[k], v, `${path}.${k}`, errors);
      else if (schema.additionalProperties === false) errors.push({ path: `${path}.${k}`, message: 'is not an allowed field' });
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') check(root, schema.additionalProperties, v, `${path}.${k}`, errors);
    }
  }
}

/**
 * Validate a value against a schema document, or against one of its definitions.
 * @param {object} root    the whole schema document (for $ref)
 * @param {unknown} value
 * @param {string} [ref]   for example "#/$defs/exportBundle"; the document's root schema if omitted
 * @returns {{ valid: boolean, errors: { path: string, message: string }[] }}
 */
export function validateJson(root, value, ref) {
  const errors = [];
  check(root, ref ? { $ref: ref } : root, value, '$', errors);
  return { valid: errors.length === 0, errors };
}
