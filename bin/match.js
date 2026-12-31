#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { matchSpecification } from '../src/index.js';
try {
  if (process.argv.length!==3) throw new Error('Usage: tenderos-match <input.json>');
  const input=JSON.parse(await readFile(process.argv[2],'utf8'));
  console.log(JSON.stringify(matchSpecification(input),null,2));
} catch (error) {
  console.error(error.message);
  process.exitCode=1;
}
