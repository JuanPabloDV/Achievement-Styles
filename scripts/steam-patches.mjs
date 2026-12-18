import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

export function resolveSteamBundle(path) {
  if (!statSync(path).isDirectory()) return path;
  const library = readFileSync(join(path, 'library.js'), 'utf8');
  const chunks = new Set(library.match(/chunk~[\w-]+\.js/g));
  for (const chunk of chunks) {
    const file = join(path, chunk);
    if (readFileSync(file, 'utf8').includes('async TestAchievement(')) return file;
  }
  throw new Error('Steam notification module missing from ' + path);
}

export function checkSteamModule(source) {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: source, encoding: 'utf8', maxBuffer: Buffer.byteLength(source) * 2 + 4096,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new SyntaxError(result.stderr.slice(-500));
}

export function rustReplacement(template, groups) {
  let replacement = '';
  for (let index = 0; index < template.length; index++) {
    const char = template[index];
    if (char === '$') replacement += '$$';
    else if (char === '\\' && /[0-9]/.test(template[index + 1] || '')) replacement += '$' + template[++index];
    else replacement += char;
  }
  return replacement.replace(/\$\$|\$\{([^}]+)\}|\$([A-Za-z0-9_]+)/g, (token, braced, plain) => {
    if (token === '$$') return '$';
    const name = braced ?? plain;
    return /^\d+$/.test(name) ? groups[Number(name)] ?? '' : '';
  });
}

export function applySteamPatches(source, backend, file) {
  if (file) {
    const filters = [...backend.matchAll(/file = \[\[(.*?)\]\]/g)];
    assert.equal(filters.length, 10);
    for (const [, pattern] of filters) assert.match(basename(file), new RegExp(pattern));
  }
  const patches = [...backend.matchAll(/find = \[\[([\s\S]*?)\]\],[\s\S]*?match = \[\[([\s\S]*?)\]\],[\s\S]*?replace = \[\[([\s\S]*?)\]\]/g)];
  assert.equal(patches.length, 10, 'Expected all ten Steam patches');
  const changes = [];
  let result = source;
  for (const [index, [, find, match, replace]] of patches.entries()) {
    const found = [...result.matchAll(new RegExp(find, 'g'))];
    assert.equal(found.length, 1, `Patch ${index + 1}: expected one source segment`);
    const before = found[0][0];
    const transform = new RegExp(match, 'g');
    assert.equal([...before.matchAll(transform)].length, 1, `Patch ${index + 1}: expected one transform`);
    const after = before.replace(transform, (...args) => rustReplacement(replace, args));
    assert.notEqual(after, before);
    changes.push({ before, after });
    result = result.replace(before, () => after);
  }
  let restored = result;
  for (const { before, after } of changes.toReversed()) restored = restored.replace(after, () => before);
  assert.equal(restored, source, 'Reversing the patches must restore the original source exactly');
  return { source: result, changes };
}
