import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {convert,isSupportedUnit,matchSpecification,normalizeText,ValidationError} from '../src/index.js';

const verified=[{source:'Synthetic catalog',locator:'p. 1',status:'verified'}];
const unverified=[{source:'Synthetic listing',locator:'description',status:'unverified'}];
const req=(o={})=>({id:'r',key:'pressure',kind:'number',op:'min',value:4,unit:'bar',...o});
const fact=(o={})=>({id:'f',key:'pressure',value:400,unit:'kPa',evidence:verified,...o});
const match=(requirements=[req()],facts=[fact()])=>matchSpecification({requirements,facts});
test('equivalent pressure units pass',()=>assert.equal(match().decision,'match'));
test('a lower documented pressure rejects',()=>assert.equal(match([req()],[fact({value:399})]).decision,'reject'));
test('upper bounds are inclusive',()=>assert.equal(match([req({op:'max'})],[fact()]).decision,'match'));
test('upper bound violation rejects',()=>assert.equal(match([req({op:'max'})],[fact({value:401})]).decision,'reject'));
test('both ends of range are inclusive',()=>{
  const r={id:'r',key:'pressure',kind:'number',op:'range',min:4,max:5,unit:'bar'};
  for (const value of [400,500]) assert.equal(match([r],[fact({value})]).decision,'match');
  assert.equal(match([r],[fact({value:500.1})]).decision,'reject');
});
test('explicit equality tolerance is expressed in the requirement unit',()=>{
  assert.equal(match([req({op:'eq',tolerance:.02})],[fact({value:401})]).decision,'match');
  assert.equal(match([req({op:'eq',tolerance:.02})],[fact({value:403})]).decision,'reject');
});
test('no fact is unknown and creates evidence task',()=>{
  const x=match([req()],[]);
  assert.equal(x.decision,'review');
  assert.equal(x.results[0].reason,'NO_FACT');
  assert.deepEqual(x.actions,[{requirementId:'r',action:'COLLECT_EVIDENCE',reason:'NO_FACT'}]);
});
test('claim without verified evidence cannot pass',()=>assert.equal(match([req()],[fact({evidence:unverified})]).decision,'review'));
test('empty evidence cannot pass',()=>assert.equal(match([req()],[fact({evidence:[]})]).decision,'review'));
test('unverified mismatch does not invalidate verified pass',()=>assert.equal(match([req()],[fact(),fact({id:'f2',value:100,evidence:unverified})]).decision,'match'));
test('verified contradiction triggers review rather than choosing a source',()=>{
  const x=match([req()],[fact(),fact({id:'f2',value:300})]);
  assert.equal(x.results[0].status,'conflict');
  assert.equal(x.decision,'review');
  assert.equal(x.actions[0].action,'RESOLVE_CONFLICT');
});
test('incompatible units are unresolved',()=>assert.equal(match([req()],[fact({unit:'kg'})]).decision,'review'));
test('unsupported unit on fact is unresolved',()=>assert.equal(match([req()],[fact({unit:'unknown-unit'})]).decision,'review'));
test('verified uncomparable fact prevents silent pass',()=>assert.equal(match([req()],[fact(),fact({id:'f2',unit:'kg'})]).decision,'review'));
test('optional mismatch does not veto mandatory match',()=>{
  const x=match([req(),req({id:'r2',op:'min',value:5,required:false})]);
  assert.equal(x.decision,'match');
  assert.deepEqual(x.counts,{match:1,mismatch:1,unknown:0,conflict:0});
  assert.deepEqual(x.requiredCounts,{match:1,mismatch:0,unknown:0,conflict:0});
});
test('known required mismatch rejects even with another unresolved requirement',()=>{
  const x=match([req({value:5}),req({id:'r2',key:'voltage',unit:'V'})]);
  assert.equal(x.decision,'reject');
  assert.equal(x.actions[0].action,'FIND_ALTERNATIVE');
  assert.equal(x.actions[1].action,'COLLECT_EVIDENCE');
});
test('text matching normalizes case, whitespace and Unicode, not meaning',()=>{
  const r={id:'r',key:'finish',kind:'text',op:'oneOf',values:['Stainless Steel']};
  const f={id:'f',key:' FINISH ',value:'  stainless   steel  ',evidence:verified};
  assert.equal(match([r],[f]).decision,'match');
  assert.equal(match([r],[{...f,value:'steel'}]).decision,'reject');
});
test('boolean false is distinct from text false',()=>{
  const r={id:'r',key:'feature',kind:'boolean',op:'eq',value:false};
  const f={id:'f',key:'feature',value:false,evidence:verified};
  assert.equal(match([r],[f]).decision,'match');
  assert.equal(match([r],[{...f,value:true}]).decision,'reject');
  assert.equal(match([r],[{...f,value:'false'}]).decision,'review');
});
test('evidence provenance is included in result',()=>{
  const x=match();
  assert.deepEqual(x.results[0].comparisons[0].evidence,verified);
  assert.notEqual(x.results[0].comparisons[0].evidence[0],verified[0]);
});
test('public example yields exactly one unresolved mandatory requirement',()=>{
  const input=JSON.parse(readFileSync(new URL('../examples/pump.json',import.meta.url),'utf8'));
  const x=matchSpecification(input);
  assert.equal(x.decision,'review');
  assert.deepEqual(x.requiredCounts,{match:3,mismatch:0,unknown:1,conflict:0});
  assert.equal(x.actions[0].requirementId,'r4');
});
test('unit conversion handles case-sensitive prefixes, dimensions and offsets',()=>{
  assert.equal(convert(1,'MW','kW'),1000);
  assert.equal(convert(1,'mW','W'),.001);
  assert.equal(convert(1,'kg','bar'),null);
  assert.equal(convert(1,'unknown','unknown'),null);
  assert.equal(convert(1000,'мм','m'),1);
  assert.equal(convert(273.15,'K','°C'),0);
  assert.ok(Math.abs(convert(212,'°F','°C')-100)<1e-10);
  assert.equal(convert(50,'%','ratio'),.5);
  assert.equal(isSupportedUnit('m³/h'),true);
});
test('number overflow is unresolved',()=>assert.equal(convert(Number.MAX_VALUE,'MW','mW'),null));
test('duplicate requirement and fact identifiers are rejected',()=>{
  assert.throws(()=>match([req(),req()]),ValidationError);
  assert.throws(()=>match([req()],[fact(),fact()]),ValidationError);
});
test('invalid requirements and facts are rejected',()=>{
  assert.throws(()=>match([req({unit:'foo'})]),ValidationError);
  assert.throws(()=>match([req({op:'range',min:5,max:4})]),ValidationError);
  assert.throws(()=>match([req({value:NaN})]),ValidationError);
  assert.throws(()=>match([req({tolerance:1})]),ValidationError);
  assert.throws(()=>match([req()],[fact({value:Infinity})]),ValidationError);
  assert.throws(()=>match([req()],[fact({evidence:[{source:'x',locator:'',status:'verified'}]})]),ValidationError);
});
test('no vacuous matching — require at least one mandatory requirement',()=>{
  assert.throws(()=>match([]),ValidationError);
  assert.throws(()=>match([req({required:false})]),ValidationError);
});
test('input is not mutated and repeated evaluations are deterministic',()=>{
  const input={requirements:[req()],facts:[fact()]};
  const before=JSON.stringify(input);
  assert.deepEqual(matchSpecification(input),matchSpecification(input));
  assert.equal(JSON.stringify(input),before);
  assert.equal(normalizeText('  A\u00a0B '),'a b');
});
