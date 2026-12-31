import { convert, isSupportedUnit } from './units.js';
export { convert, isSupportedUnit };

export class ValidationError extends Error {
  constructor(message) { super(message); this.name = 'ValidationError'; }
}
const fail = (path, message) => { throw new ValidationError(path + ': ' + message); };
const obj = (v, p) => { if (!v || typeof v !== 'object' || Array.isArray(v)) fail(p, 'expected object'); };
const str = (v, p) => { if (typeof v !== 'string' || !v.trim()) fail(p, 'expected non-empty string'); };
const num = (v, p) => { if (!Number.isFinite(v)) fail(p, 'expected finite number'); };
const arr = (v, p) => { if (!Array.isArray(v)) fail(p, 'expected array'); };
export function normalizeText(value) {
  if (typeof value !== 'string') throw new ValidationError('text: expected string');
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}
function keyOf(key) { return normalizeText(key); }
function validateRequirement(r, p) {
  obj(r, p); str(r.id, p+'.id'); str(r.key, p+'.key');
  if (r.required !== undefined && typeof r.required !== 'boolean') fail(p+'.required', 'expected boolean');
  if (r.kind === 'number') {
    if (!isSupportedUnit(r.unit)) fail(p+'.unit','unsupported unit');
    if (r.op === 'range') {
      num(r.min, p+'.min'); num(r.max, p+'.max');
      if (r.min > r.max) fail(p, 'range min exceeds max');
    } else {
      if (!['eq','min','max'].includes(r.op)) fail(p+'.op', 'expected eq, min, max or range');
      num(r.value, p+'.value');
    }
    if (r.tolerance !== undefined) {
      num(r.tolerance,p+'.tolerance');
      if (r.tolerance < 0 || r.op !== 'eq') fail(p+'.tolerance','nonnegative tolerance is only supported for eq');
    }
  } else if (r.kind === 'text') {
    if (r.op !== 'oneOf') fail(p+'.op','expected oneOf');
    arr(r.values,p+'.values');
    if (!r.values.length) fail(p+'.values','must not be empty');
    r.values.forEach((v,i) => str(v,p+'.values['+i+']'));
  } else if (r.kind === 'boolean') {
    if (r.op !== 'eq' || typeof r.value !== 'boolean') fail(p,'boolean requires eq and a boolean value');
  } else fail(p+'.kind','expected number, text or boolean');
}
function validateFact(f,p) {
  obj(f,p); str(f.id,p+'.id'); str(f.key,p+'.key');
  if (typeof f.value === 'number') {
    num(f.value,p+'.value'); str(f.unit,p+'.unit');
  } else if (typeof f.value === 'string') str(f.value,p+'.value');
  else if (typeof f.value !== 'boolean') fail(p+'.value','expected number, string or boolean');
  if (typeof f.value !== 'number' && f.unit !== undefined) fail(p+'.unit','only numeric facts have units');
  arr(f.evidence,p+'.evidence');
  f.evidence.forEach((e,i) => {
    const q = p+'.evidence['+i+']';
    obj(e,q); str(e.source,q+'.source'); str(e.locator,q+'.locator');
    if (!['verified','unverified'].includes(e.status)) fail(q+'.status','expected verified or unverified');
    if (e.excerpt !== undefined) str(e.excerpt,q+'.excerpt');
  });
}
function uniqueId(items,p) {
  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) fail(p,'duplicate id '+item.id);
    ids.add(item.id);
  }
}
function cmpNumber(r,f) {
  if (typeof f.value !== 'number') return {status:'uncomparable', reason:'VALUE_TYPE_MISMATCH'};
  const x = convert(f.value,f.unit,r.unit);
  if (x === null) return {status:'uncomparable', reason:'UNIT_INCOMPATIBLE'};
  // A few ULPs compensate for floating-point unit conversion, not engineering tolerance.
  const close = (a,b) => Math.abs(a-b) <= 8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
  let ok;
  switch (r.op) {
    case 'eq': ok = Math.abs(x-r.value) <= (r.tolerance ?? 0) || close(x,r.value); break;
    case 'min': ok = x >= r.value || close(x,r.value); break;
    case 'max': ok = x <= r.value || close(x,r.value); break;
    case 'range': ok = (x >= r.min || close(x,r.min)) && (x <= r.max || close(x,r.max)); break;
  }
  return {status:ok?'match':'mismatch',reason:ok?'SATISFIES_REQUIREMENT':'OUTSIDE_REQUIREMENT',normalizedValue:x,normalizedUnit:r.unit};
}
function compare(r,f) {
  const verifiedEvidence = f.evidence.filter(e=>e.status==='verified');
  if (!verifiedEvidence.length) return {factId:f.id,status:'unverified',reason:'NO_VERIFIED_EVIDENCE',evidence:[]};
  let verdict;
  if (r.kind === 'number') verdict = cmpNumber(r,f);
  else if (r.kind === 'text' && typeof f.value === 'string') {
    const ok = r.values.some(v=>normalizeText(v)===normalizeText(f.value));
    verdict = {status:ok?'match':'mismatch',reason:ok?'SATISFIES_REQUIREMENT':'TEXT_NOT_ALLOWED',normalizedValue:normalizeText(f.value)};
  } else if (r.kind === 'boolean' && typeof f.value === 'boolean') {
    const ok = r.value===f.value;
    verdict = {status:ok?'match':'mismatch',reason:ok?'SATISFIES_REQUIREMENT':'BOOLEAN_MISMATCH',normalizedValue:f.value};
  } else verdict = {status:'uncomparable',reason:'VALUE_TYPE_MISMATCH'};
  return {factId:f.id,...verdict,evidence:verifiedEvidence.map(e=>({...e}))};
}
function evaluate(r,facts) {
  const comparisons = facts.map(f=>compare(r,f));
  const positive = comparisons.some(c=>c.status==='match');
  const negative = comparisons.some(c=>c.status==='mismatch');
  const incompatible = comparisons.some(c=>c.status==='uncomparable');
  let status,reason;
  if (!comparisons.length) {status='unknown';reason='NO_FACT';}
  else if (positive && negative) {status='conflict';reason='CONFLICTING_VERIFIED_EVIDENCE';}
  else if (incompatible) {status='unknown';reason='UNCOMPARABLE_VERIFIED_FACT';}
  else if (negative) {status='mismatch';reason='VERIFIED_MISMATCH';}
  else if (positive) {status='match';reason='VERIFIED_MATCH';}
  else {status='unknown';reason='NO_VERIFIED_EVIDENCE';}
  return {requirementId:r.id,key:r.key,required:r.required!==false,status,reason,comparisons};
}

/**
 * Evaluate explicit requirements against caller-provided evidence-backed facts.
 * No network calls; evidence verification must be performed by the caller.
 */
export function matchSpecification(input) {
  obj(input,'input');
  arr(input.requirements,'requirements'); arr(input.facts,'facts');
  if (!input.requirements.length) fail('requirements','at least one requirement is necessary');
  input.requirements.forEach((r,i)=>validateRequirement(r,'requirements['+i+']'));
  input.facts.forEach((f,i)=>validateFact(f,'facts['+i+']'));
  uniqueId(input.requirements,'requirements'); uniqueId(input.facts,'facts');
  if (!input.requirements.some(r=>r.required!==false)) fail('requirements','at least one mandatory requirement is necessary');
  const groups = new Map();
  for (const f of input.facts) {
    const key = keyOf(f.key);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(f);
  }
  const results = input.requirements.map(r=>evaluate(r,groups.get(keyOf(r.key))??[]));
  const counts = {match:0,mismatch:0,unknown:0,conflict:0};
  const requiredCounts = {...counts};
  for (const r of results) {counts[r.status]++; if (r.required) requiredCounts[r.status]++;}
  const decision = requiredCounts.mismatch ? 'reject' :
    requiredCounts.unknown || requiredCounts.conflict ? 'review' : 'match';
  const actions = results.filter(r=>r.required && r.status!=='match').map(r=>({
    requirementId:r.requirementId,
    action:r.status==='mismatch'?'FIND_ALTERNATIVE':r.status==='conflict'?'RESOLVE_CONFLICT':'COLLECT_EVIDENCE',
    reason:r.reason
  }));
  return {decision,counts,requiredCounts,results,actions};
}
