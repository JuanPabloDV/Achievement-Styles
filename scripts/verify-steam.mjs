import { readFile } from 'node:fs/promises';
import { applySteamPatches, checkSteamModule, resolveSteamBundle } from './steam-patches.mjs';

if (!process.argv[2]) throw new Error('Usage: npm run verify:steam -- "C:/Program Files (x86)/Steam/steamui"');
const steamFile = resolveSteamBundle(process.argv[2]);
console.log(steamFile);
const source = await readFile(steamFile, 'utf8');
const backend = await readFile('backend/main.lua', 'utf8');
const patched = applySteamPatches(source, backend, steamFile);
checkSteamModule(patched.source);
console.log(`PASS: ${patched.changes.length} patches match uniquely; complete Steam bundle parses; reversing patches restores the original bytes.`);
