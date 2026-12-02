#!/usr/bin/env node
/**
 * Ultra-fast V8-accelerated CD.WAD filename resolver (Shaba Games 0x80054B44 left-rotate CRC32)
 * + Unpacks ALL 1,671 CD.WAD assets into work/wad_files/
 * + Extracts soundtrack playlist from options.bin, overlays metadata, and exact CD.HED/CD.WAD catalog!
 */
import fs from 'node:fs';
import path from 'node:path';

function thps3Hash(str) {
  let crc = 0xffffffff >>> 0;
  for (let i = 0; i < str.length; i++) {
    let ch = str.charCodeAt(i) & 0xff;
    if (ch >= 0x41 && ch <= 0x5a) ch += 0x20;
    let idx = (ch ^ crc) & 0xff;
    for (let b = 0; b < 8; b++) {
      crc = (((crc << 1) | (crc >>> 31)) >>> 0);
      if (idx & 1) crc = (crc ^ 0xedb88320) >>> 0;
      idx >>>= 1;
    }
  }
  return crc >>> 0;
}

function extractAscii(buf, minLen = 3) {
  const out = [];
  let start = -1;
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (c >= 0x20 && c <= 0x7e) {
      if (start === -1) start = i;
    } else {
      if (start !== -1 && i - start >= minLen) {
        out.push(buf.subarray(start, i).toString('ascii'));
      }
      start = -1;
    }
  }
  if (start !== -1 && buf.length - start >= minLen) {
    out.push(buf.subarray(start).toString('ascii'));
  }
  return out;
}

const exe = fs.readFileSync('work/disc_core/SLUS_014.19');
const wad = fs.readFileSync('work/disc_core/CD.WAD');
const entries = JSON.parse(fs.readFileSync('work/wad_index_raw.json', 'utf8'));

const byHash = new Map();
for (const e of entries) byHash.set(e.hash >>> 0, e);

// 1. Collect EVERY string from SLUS_014.19 + ALL non-BMP entries in CD.WAD
const cands = new Set();
const stems = new Set();

function addStr(s) {
  const t = s.trim();
  if (!t || t.length > 64) return;
  cands.add(t);
  if (t.includes('.')) {
    const st = t.slice(0, t.lastIndexOf('.'));
    if (/^[A-Za-z0-9_]+$/.test(st)) stems.add(st.toLowerCase());
  } else if (/^[A-Za-z0-9_]{2,20}$/.test(t)) {
    stems.add(t.toLowerCase());
  }
}

for (const s of extractAscii(exe, 3)) addStr(s);
for (const e of entries) {
  if (e.kind === 'BMP') continue;
  const blob = wad.subarray(e.offset, e.offset + e.size);
  for (const s of extractAscii(blob, 3)) addStr(s);
  // Check #ifndef _NAME_PSH
  if (e.kind === 'TEXT_ASCII') {
    const txt = blob.toString('ascii');
    const m = txt.match(/#ifndef\s+_([A-Za-z0-9_]+)_PSH/);
    if (m) stems.add(m[1].toLowerCase());
  }
}

// Add explicit level/park/asset stems
const extraStems = [
  'aafoun_t', 'aafoun_l', 'aafoun_o', 'aafoun_g', 'aafoun_2', 'aafoun',
  'aala_t', 'aala_l', 'aala_o', 'aala_g', 'aala_2', 'aala',
  'aario_t', 'aario_l', 'aario_o', 'aario_g', 'aario_2', 'aario',
  'aaburb_t', 'aaburb_l', 'aaburb_o', 'aaburb_g', 'aaburb_2', 'aaburb',
  'aaair_t', 'aaair_l', 'aaair_o', 'aaair_g', 'aaair_2', 'aaair',
  'aaskil_t', 'aaskil_l', 'aaskil_o', 'aaskil_g', 'aaskil_2', 'aaskil',
  'aacana_t', 'aacana_l', 'aacana_o', 'aacana_g', 'aacana_2', 'aacana',
  'aajap_t', 'aajap_l', 'aajap_o', 'aajap_g', 'aajap_2', 'aajap',
  'aadnhl_t', 'aadnhl_l', 'aadnhl_o', 'aadnhl_g', 'aadnhl_2', 'aadnhl',
  'aadwn2_t', 'aadwn2_l', 'aadwn2_o', 'aadwn2_g', 'aadwn2_2', 'aadwn2',
  'foun', 'la', 'rio', 'burb', 'sub', 'air', 'skil', 'can', 'cana', 'jap', 'toky', 'down', 'dnhl', 'dwn2',
  'sked', 'sked1', 'sked2', 'sked3', 'sked4', 'sked_t', 'sked_l', 'sked_o', 'sked_g',
  'sked1_t', 'sked2_t', 'sked3_t', 'sked4_t', 'sked1_o', 'sked2_o', 'sked3_o', 'sked4_o',
  'sked1_g', 'sked2_g', 'sked3_g', 'sked4_g', 'sked1_l', 'sked2_l', 'sked3_l', 'sked4_l',
  'sked1_2', 'sked2_2', 'sked3_2', 'sked4_2', 'sked_2',
  'park1', 'park2', 'park3', 'park4', 'p_sky1', 'p_sky2', 'p_sky3', 'p_sky4',
  'skate2', 'skate2p', 'skate2g', 'tricks', 'panel', 'player', 'player2', 'create', 'sk2def', 'sk2anim',
  'mainmenu', 'multisel', 'options', 'cresel', 'levelsel', 'equipsel', 'carsel', 'statedit', 'tricksel', 'credits', 'eqlogos', 'parked', 'parkedit',
  'wolv', 'wolv_l', 'wolv2', 'wolv2_l', 'wolvb', 'wolv2b', 'dick', 'dick2', 'dick_l', 'ollie', 'ollie2',
  'secret1', 'secret1_l', 'secret1b', 'secret1b_l', 'secre1_l', 'secre1b_l', 'secre1bl',
  'secret2', 'secret2_l', 'secret2b', 'secret2b_l', 'secre2_l', 'secre2b_l', 'secre2bl',
  'secret3', 'secret3_l', 'secret3b', 'secret3b_l', 'secre3_l',
  'secret4', 'secret4_l', 'secret4b', 'secret4b_l', 'secre4_l',
  'cas_m', 'cas_f', 'casm', 'casf', 'custom', 'demoa', 'demob', 'democ', 'demod',
];
for (const s of extraStems) stems.add(s);

// Level prefixes found in SLUS_014.19 (like aaFoun_T -> also _L, _O, _G, _2, _S, _B, _sky, etc.)
const baseLevelCodes = ['foun', 'la', 'rio', 'burb', 'sub', 'air', 'skil', 'cana', 'can', 'jap', 'toky', 'dnhl', 'down', 'dwn2', 'sked', 'sked1', 'sked2', 'sked3', 'sked4', 'ny', 'nyc', 'ware', 'burn', 'rosw', 'mall', 'sch', 'sch2', 'phl', 'ven', 'bull', 'mar', 'han'];
for (const lc of baseLevelCodes) {
  for (const pre of ['', 'aa', 'sk', 'lev', 'lev2', 's3lv', 's3mv', 's2lv', 's2mv', 'p_']) {
    for (const suf of ['', '_t', '_l', '_o', '_g', '_2', '_s', '_sky', '_lo', '_hi', '_2p', '_1', '_2', '_3', '_4', '2', '2p', 'sky']) {
      stems.add(`${pre}${lc}${suf}`);
    }
  }
}

const exts = ['.psx', '.psh', '.trg', '.vab', '.sfx', '.bin', '.pre', '.bmp', '.fnt', '.prk', '.rec', '.dat', '.pal', '.sky', '.tim', '.seq', '.kat', '.txt'];

// Generate extension combinations + numeric expansions
for (const st of stems) {
  for (const ex of exts) cands.add(st + ex);
}
// Expand numeric suffixes from known filenames (e.g., s2dBi01a.bmp, crpants0.bmp, park01.prk, etc.)
for (const c of Array.from(cands)) {
  const m = c.match(/^([A-Za-z_]+?)(\d+)([A-Za-z]*)(\.[A-Za-z0-9]+)$/);
  if (m) {
    const [, pfx, num, mid, ext] = m;
    const w = num.length;
    for (let n = 0; n <= 60; n++) {
      const ns = String(n).padStart(w, '0');
      cands.add(`${pfx}${ns}${mid}${ext}`);
      if (w > 1) cands.add(`${pfx}${n}${mid}${ext}`);
    }
  }
}
// Pre-made parks (BIN_254e0000 = 50 files!)
for (const pfx of ['park', 'prk', 'pk', 'p', 'premade', 'pm', 'cap', 'sked', 'ed', 'lvl', 'lev']) {
  for (let n = 0; n <= 65; n++) {
    for (const ex of ['.prk', '.pk', '.bin', '.dat', '.psx']) {
      cands.add(`${pfx}${n}${ex}`);
      cands.add(`${pfx}${String(n).padStart(2, '0')}${ex}`);
      cands.add(`${pfx}_${n}${ex}`);
      cands.add(`${pfx}_${String(n).padStart(2, '0')}${ex}`);
    }
  }
}

const t0 = Date.now();
const resolved = new Map();
for (const c of cands) {
  const h = thps3Hash(c);
  if (byHash.has(h) && !resolved.has(h)) {
    resolved.set(h, c);
  }
}
const elapsed = ((Date.now() - t0) / 1000).toFixed(2);

for (const e of entries) {
  const fn = resolved.get(e.hash >>> 0);
  if (fn) e.filename = fn;
}

const nonBmp = entries.filter((e) => e.kind !== 'BMP');
const nonBmpRes = nonBmp.filter((e) => e.filename);
console.log(`Hashed ${cands.size.toLocaleString()} candidates in ${elapsed}s`);
console.log(`Total resolved: ${resolved.size} / ${entries.length}`);
console.log(`Non-BMP resolved: ${nonBmpRes.length} / ${nonBmp.length}`);

// Unpack ALL 1,671 files to work/wad_files/ (using resolved filename or {idx:04d}_{hash_hex}.{ext})
const outDir = 'work/wad_files';
fs.mkdirSync(outDir, { recursive: true });
for (const e of entries) {
  const blob = wad.subarray(e.offset, e.offset + e.size);
  let outName;
  if (e.filename) {
    outName = e.filename.replace(/[\\/:*?"<>|]/g, '_');
  } else {
    const ext = e.kind === 'BMP' ? 'bmp'
      : e.kind.startsWith('PSX_MODEL') ? 'psx'
      : e.kind === 'TRG_SCRIPT' ? 'trg'
      : e.kind === 'VAB_HEADER' ? 'vab'
      : e.kind === 'TEXT_ASCII' ? 'txt'
      : e.kind === 'BIN_254e0000' ? 'prk'
      : 'bin';
    outName = `unk_${String(e.index).padStart(4, '0')}_${e.hash_hex}.${ext}`;
  }
  e.extracted_path = path.join(outDir, outName).replace(/\\/g, '/');
  fs.writeFileSync(e.extracted_path, blob);
}

console.log('\n=== ALL 14 TRG_SCRIPT FILES ===');
for (const e of entries.filter((x) => x.kind === 'TRG_SCRIPT')) {
  console.log(`  [${String(e.index).padStart(4)}] ${e.hash_hex} sz=${String(e.size).padStart(6)} | ${e.filename || e.extracted_path}`);
}

console.log('\n=== ALL 15 VAB_HEADER FILES ===');
for (const e of entries.filter((x) => x.kind === 'VAB_HEADER')) {
  console.log(`  [${String(e.index).padStart(4)}] ${e.hash_hex} sz=${String(e.size).padStart(7)} | ${e.filename || e.extracted_path}`);
}

console.log('\n=== ALL LARGE PSX_MODEL FILES (>= 100 KB — LEVELS & BIG PACKS) ===');
for (const e of entries.filter((x) => x.kind.startsWith('PSX_MODEL') && x.size >= 100000)) {
  console.log(`  [${String(e.index).padStart(4)}] ${e.hash_hex} sz=${String(e.size).padStart(7)} | ${e.filename || e.extracted_path}`);
}

console.log('\n=== ALL MIPS OVERLAYS (BIN_0000023c / BIN_fe00003c / BIN_0000003c) ===');
for (const e of entries.filter((x) => ['BIN_0000023c', 'BIN_fe00003c', 'BIN_0000003c'].includes(x.kind))) {
  console.log(`  [${String(e.index).padStart(4)}] ${e.hash_hex} ${e.kind} sz=${String(e.size).padStart(6)} | ${e.filename || e.extracted_path}`);
}

// Dump clean strings from options.bin (Soundtrack!) and parked/levelsel/carsel
console.log('\n=== OPTIONS.BIN CLEAN STRINGS (SOUNDTRACK & CHEATS!) ===');
const opt = entries.find((x) => x.filename === 'options.bin');
if (opt) {
  const blob = wad.subarray(opt.offset, opt.offset + opt.size);
  const strs = extractAscii(blob, 4).filter((s) => /[A-Za-z]{3,}/.test(s) && s.replace(/[A-Za-z0-9 ._\-/\\!'":&()?,+%#]/g, '').length === 0);
  for (const s of strs) console.log('  ' + s);
}

fs.writeFileSync('work/wad_index_resolved.json', JSON.stringify(entries, null, 2));
