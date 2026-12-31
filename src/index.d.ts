export type NumericRequirement =
  | { id:string; key:string; required?:boolean; kind:'number'; unit:string; op:'eq'; value:number; tolerance?:number }
  | { id:string; key:string; required?:boolean; kind:'number'; unit:string; op:'min'|'max'; value:number }
  | { id:string; key:string; required?:boolean; kind:'number'; unit:string; op:'range'; min:number; max:number };
export type Requirement = NumericRequirement |
  { id:string; key:string; required?:boolean; kind:'text'; op:'oneOf'; values:string[] } |
  { id:string; key:string; required?:boolean; kind:'boolean'; op:'eq'; value:boolean };
export type Evidence = { source:string; locator:string; status:'verified'|'unverified'; excerpt?:string };
export type Fact = { id:string; key:string; evidence:Evidence[] } &
  ({ value:number; unit:string } | { value:string|boolean; unit?:never });
export type Status = 'match'|'mismatch'|'unknown'|'conflict';
export type Comparison = {
  factId:string; status:'match'|'mismatch'|'unverified'|'uncomparable'; reason:string;
  evidence:Evidence[]; normalizedValue?:string|number|boolean; normalizedUnit?:string;
};
export type RequirementResult = {
  requirementId:string; key:string; required:boolean; status:Status; reason:string; comparisons:Comparison[];
};
export type MatchResult = {
  decision:'match'|'review'|'reject'; counts:Record<Status,number>; requiredCounts:Record<Status,number>;
  results:RequirementResult[];
  actions:{requirementId:string; action:'FIND_ALTERNATIVE'|'RESOLVE_CONFLICT'|'COLLECT_EVIDENCE';reason:string}[];
};
export declare class ValidationError extends Error {}
export declare function convert(value:number,from:string,to:string):number|null;
export declare function isSupportedUnit(unit:string):boolean;
export declare function normalizeText(value:string):string;
export declare function matchSpecification(input:{requirements:Requirement[]; facts:Fact[]}):MatchResult;
