// Builds out/East-Delta.zip and out/SHA256SUMS.txt in the format Roda-Games uses: a zip holding
// games.json, the game and CREDITS.txt. Run: node scripts/package.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'out'), stage = join(out, 'East-Delta');
const shipped = ['index.html', 'table.js', 'fonts', 'textures', 'cards', 'LICENSE'];
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

if (git('status', '--porcelain', '--', ...shipped)) {
  throw new Error(`Commit or discard changes in ${shipped.join(', ')} first, so CREDITS.txt names the commit that was packaged.`);
}
const commit = git('rev-parse', '--short', 'HEAD');

rmSync(out, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
for (const item of shipped) cpSync(join(root, item), join(stage, item), { recursive: true });
writeFileSync(join(stage, 'games.json'), JSON.stringify([{ name: 'East Delta: The Africa Airship', page: 'index.html', kind: 'Arcade' }], null, 2) + '\n');
writeFileSync(join(stage, 'CREDITS.txt'), `East Delta: The Africa Airship, a pinball game by Erlbon: https://github.com/Erlbon/East-Delta at ${commit}.
Copyright 2026 Erlbon. Apache License 2.0 (see LICENSE).

The sounds are made in the page from oscillators and noise. There are no audio files.

The wood pictures in textures/ are drawn by scripts/wood.py. No photograph is used.

The typeface fonts/Jost-*.ttf is Jost by Owen Earl (indestructible type*), SIL Open Font License 1.1 (see fonts/Jost-OFL.txt).
`);

const listFiles = (dir, prefix = '') => readdirSync(dir).sort().flatMap(name =>
  statSync(join(dir, name)).isDirectory() ? listFiles(join(dir, name), `${prefix}${name}/`) : [`${prefix}${name}`]);

// A zip written by hand: Node has no zip writer, and the entries and dates are fixed so the same files give the same hash.
function zip(entries) {
  const parts = [], directory = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const label = Buffer.from(name), packed = deflateRawSync(data), sum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(label.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    local.copy(entry, 6, 4, 30);
    entry.writeUInt32LE(offset, 42);
    parts.push(local, label, packed);
    directory.push(entry, label);
    offset += 30 + label.length + packed.length;
  }
  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, central, end]);
}

const bytes = zip(listFiles(stage).map(name => ({ name, data: readFileSync(join(stage, name)) })));
writeFileSync(join(out, 'East-Delta.zip'), bytes);
writeFileSync(join(out, 'SHA256SUMS.txt'), `${createHash('sha256').update(bytes).digest('hex')}  East-Delta.zip\n`);
console.log(`East-Delta.zip: ${bytes.length} bytes, ${listFiles(stage).length} files, at ${commit}`);
