#!/usr/bin/env node
/**
 * Bit-exact Neill Corlett ECM v1 decompressor for raw CD-ROM images (2352 bytes/sector).
 * Regenerates Sync, Mode 1 / Mode 2 Form 1 / Mode 2 Form 2 EDC & Reed-Solomon ECC P/Q,
 * and cryptographically validates the trailing 32-bit EDC checksum against every output byte.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// --- Lookup tables (Neill Corlett eccedc) ---
const eccFLut = new Uint8Array(256);
const eccBLut = new Uint8Array(256);
const edcLut = new Uint32Array(256);

for (let i = 0; i < 256; i++) {
  const j = ((i << 1) ^ (i & 0x80 ? 0x11d : 0)) & 0xff;
  eccFLut[i] = j;
  eccBLut[i ^ j] = i;
  let edc = i >>> 0;
  for (let b = 0; b < 8; b++) {
    edc = ((edc >>> 1) ^ (edc & 1 ? 0xd8018001 : 0)) >>> 0;
  }
  edcLut[i] = edc;
}

function edcComputeBlock(edc, buf, offset, len) {
  let e = edc >>> 0;
  const end = offset + len;
  for (let i = offset; i < end; i++) {
    e = ((e >>> 8) ^ edcLut[(e ^ buf[i]) & 0xff]) >>> 0;
  }
  return e >>> 0;
}

function writeU32LE(buf, off, val) {
  buf[off] = val & 0xff;
  buf[off + 1] = (val >>> 8) & 0xff;
  buf[off + 2] = (val >>> 16) & 0xff;
  buf[off + 3] = (val >>> 24) & 0xff;
}

function eccWritePQ(sector, addrOff, dataOff, majorCount, minorCount, majorMult, minorInc, eccOff) {
  const size = majorCount * minorCount;
  for (let major = 0; major < majorCount; major++) {
    let index = (major >> 1) * majorMult + (major & 1);
    let eccA = 0;
    let eccB = 0;
    for (let minor = 0; minor < minorCount; minor++) {
      const temp = index < 4 ? sector[addrOff + index] : sector[dataOff + index - 4];
      index += minorInc;
      if (index >= size) index -= size;
      eccA ^= temp;
      eccB ^= temp;
      eccA = eccFLut[eccA];
    }
    eccA = eccBLut[eccFLut[eccA] ^ eccB];
    sector[eccOff + major] = eccA;
    sector[eccOff + major + majorCount] = eccA ^ eccB;
  }
}

function eccGenerate(sector, zeroAddress) {
  let a0, a1, a2, a3;
  if (zeroAddress) {
    a0 = sector[0x0c]; a1 = sector[0x0d]; a2 = sector[0x0e]; a3 = sector[0x0f];
    sector[0x0c] = 0; sector[0x0d] = 0; sector[0x0e] = 0; sector[0x0f] = 0;
  }
  eccWritePQ(sector, 0x0c, 0x10, 86, 24, 2, 86, 0x81c);
  eccWritePQ(sector, 0x0c, 0x10, 52, 43, 86, 88, 0x8c8);
  if (zeroAddress) {
    sector[0x0c] = a0; sector[0x0d] = a1; sector[0x0e] = a2; sector[0x0f] = a3;
  }
}

function eccEdcGenerate(sector, type) {
  switch (type) {
    case 1: {
      // Mode 1: Sync + MSF + Mode=1 + 2048 user data + EDC + 8 zeroes + ECC P/Q
      sector[0] = 0x00;
      sector.fill(0xff, 1, 11);
      sector[11] = 0x00;
      sector[15] = 0x01;
      const edc = edcComputeBlock(0, sector, 0x00, 0x810);
      writeU32LE(sector, 0x810, edc);
      sector.fill(0x00, 0x814, 0x81c);
      eccGenerate(sector, false);
      break;
    }
    case 2: {
      // Mode 2 Form 1: 8-byte subheader + 2048 user data + EDC + ECC P/Q (zero address)
      const edc = edcComputeBlock(0, sector, 0x10, 0x808);
      writeU32LE(sector, 0x818, edc);
      eccGenerate(sector, true);
      break;
    }
    case 3: {
      // Mode 2 Form 2: 8-byte subheader + 2324 user data + EDC
      const edc = edcComputeBlock(0, sector, 0x10, 0x91c);
      writeU32LE(sector, 0x92c, edc);
      break;
    }
    default:
      throw new Error(`Invalid eccEdcGenerate sector type: ${type}`);
  }
}

class BufferedReader {
  constructor(fd, bufSize = 4 * 1024 * 1024) {
    this.fd = fd;
    this.buf = Buffer.allocUnsafe(bufSize);
    this.pos = 0;
    this.len = 0;
  }
  fill() {
    this.pos = 0;
    this.len = fs.readSync(this.fd, this.buf, 0, this.buf.length, null);
    return this.len;
  }
  readByte() {
    if (this.pos >= this.len) {
      if (this.fill() === 0) return -1;
    }
    return this.buf[this.pos++];
  }
  readExact(dst, dstOff, count) {
    let remaining = count;
    let outPos = dstOff;
    while (remaining > 0) {
      if (this.pos >= this.len) {
        if (this.fill() === 0) {
          throw new Error(`Unexpected EOF while reading ${count} bytes (missing ${remaining})`);
        }
      }
      const avail = this.len - this.pos;
      const take = remaining < avail ? remaining : avail;
      this.buf.copy(dst, outPos, this.pos, this.pos + take);
      this.pos += take;
      outPos += take;
      remaining -= take;
    }
  }
}

class BufferedWriter {
  constructor(fd, bufSize = 4 * 1024 * 1024) {
    this.fd = fd;
    this.buf = Buffer.allocUnsafe(bufSize);
    this.pos = 0;
    this.totalBytes = 0;
    this.checkedc = 0;
    this.sha256 = crypto.createHash('sha256');
    this.md5 = crypto.createHash('md5');
  }
  write(src, srcOff, len) {
    this.checkedc = edcComputeBlock(this.checkedc, src, srcOff, len);
    this.totalBytes += len;
    let rem = len;
    let off = srcOff;
    while (rem > 0) {
      const space = this.buf.length - this.pos;
      if (rem < space) {
        src.copy(this.buf, this.pos, off, off + rem);
        this.pos += rem;
        break;
      }
      src.copy(this.buf, this.pos, off, off + space);
      this.pos += space;
      off += space;
      rem -= space;
      this.flush();
    }
  }
  flush() {
    if (this.pos > 0) {
      const slice = this.buf.subarray(0, this.pos);
      fs.writeSync(this.fd, slice, 0, this.pos, null);
      this.sha256.update(slice);
      this.md5.update(slice);
      this.pos = 0;
    }
  }
}

function unecm(inPath, outPath) {
  const t0 = Date.now();
  const inFd = fs.openSync(inPath, 'r');
  const outFd = fs.openSync(outPath, 'w');
  try {
    const reader = new BufferedReader(inFd);
    const writer = new BufferedWriter(outFd);

    const magic = Buffer.alloc(4);
    reader.readExact(magic, 0, 4);
    if (magic[0] !== 0x45 || magic[1] !== 0x43 || magic[2] !== 0x4d || magic[3] !== 0x00) {
      throw new Error(`Invalid ECM magic: ${magic.toString('hex')}`);
    }

    const sector = Buffer.alloc(2352);
    const literalBuf = Buffer.allocUnsafe(65536);
    const typeCounts = [0, 0, 0, 0];

    while (true) {
      let c = reader.readByte();
      if (c < 0) throw new Error('Unexpected EOF reading chunk header');
      const type = c & 3;
      let num = (c >>> 2) & 0x1f;
      let bits = 5;
      while (c & 0x80) {
        c = reader.readByte();
        if (c < 0) throw new Error('Unexpected EOF reading chunk count');
        num = (num | ((c & 0x7f) << bits)) >>> 0;
        bits += 7;
      }
      if (num === 0xffffffff) break;
      num = (num + 1) >>> 0;
      typeCounts[type] += num;

      if (type === 0) {
        let rem = num;
        while (rem > 0) {
          const take = rem < literalBuf.length ? rem : literalBuf.length;
          reader.readExact(literalBuf, 0, take);
          writer.write(literalBuf, 0, take);
          rem -= take;
        }
      } else if (type === 1) {
        for (let i = 0; i < num; i++) {
          reader.readExact(sector, 0x0c, 3);
          reader.readExact(sector, 0x10, 0x800);
          eccEdcGenerate(sector, 1);
          writer.write(sector, 0, 2352);
        }
      } else if (type === 2) {
        for (let i = 0; i < num; i++) {
          reader.readExact(sector, 0x14, 0x804);
          sector[0x10] = sector[0x14];
          sector[0x11] = sector[0x15];
          sector[0x12] = sector[0x16];
          sector[0x13] = sector[0x17];
          eccEdcGenerate(sector, 2);
          writer.write(sector, 0x10, 2336);
        }
      } else if (type === 3) {
        for (let i = 0; i < num; i++) {
          reader.readExact(sector, 0x14, 0x918);
          sector[0x10] = sector[0x14];
          sector[0x11] = sector[0x15];
          sector[0x12] = sector[0x16];
          sector[0x13] = sector[0x17];
          eccEdcGenerate(sector, 3);
          writer.write(sector, 0x10, 2336);
        }
      }
    }

    writer.flush();

    const expectedEdcBuf = Buffer.alloc(4);
    reader.readExact(expectedEdcBuf, 0, 4);
    const expectedEdc = expectedEdcBuf.readUInt32LE(0);
    const actualEdc = writer.checkedc >>> 0;

    if (actualEdc !== expectedEdc) {
      throw new Error(
        `ECM EDC CHECKSUM MISMATCH! expected=0x${expectedEdc.toString(16).padStart(8, '0')} actual=0x${actualEdc.toString(16).padStart(8, '0')}`
      );
    }

    const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
    const report = {
      status: 'OK',
      input_file: path.basename(inPath),
      output_file: outPath,
      output_size_bytes: writer.totalBytes,
      sectors_2352: writer.totalBytes / 2352,
      edc_expected_hex: `0x${expectedEdc.toString(16).padStart(8, '0')}`,
      edc_actual_hex: `0x${actualEdc.toString(16).padStart(8, '0')}`,
      edc_match: true,
      sha256: writer.sha256.digest('hex'),
      md5: writer.md5.digest('hex'),
      ecm_chunk_totals: {
        type0_literal_bytes: typeCounts[0],
        type1_mode1_sectors: typeCounts[1],
        type2_mode2_form1_sectors: typeCounts[2],
        type3_mode2_form2_sectors: typeCounts[3],
      },
      elapsed_sec: Number(elapsed),
    };
    console.log(JSON.stringify(report, null, 2));
    return report;
  } finally {
    fs.closeSync(inFd);
    fs.closeSync(outFd);
  }
}

// Auto-discover .img.ecm in cwd if no args passed (avoids PowerShell backtick escaping!)
const args = process.argv.slice(2);
let inFile = args[0];
let outFile = args[1] || path.join('work', 'SLUS-01419.img');
if (!inFile) {
  const entries = fs.readdirSync(process.cwd()).filter((f) => f.toLowerCase().endsWith('.img.ecm'));
  if (entries.length !== 1) {
    throw new Error(`Expected 1 .img.ecm file in cwd, found: ${JSON.stringify(entries)}`);
  }
  inFile = path.join(process.cwd(), entries[0]);
}
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const report = unecm(inFile, outFile);

// Also generate matching CUE sheet
const cuePath = outFile.replace(/\.img$/i, '.cue');
const cueContent = `FILE "${path.basename(outFile)}" BINARY\r\n  TRACK 01 MODE2/2352\r\n    INDEX 01 00:00:00\r\n`;
fs.writeFileSync(cuePath, cueContent, 'utf8');
fs.mkdirSync(path.join('docs', 'validation_reports'), { recursive: true });
fs.writeFileSync(
  path.join('docs', 'validation_reports', 'phase1_unecm_report.json'),
  JSON.stringify(report, null, 2),
  'utf8'
);
