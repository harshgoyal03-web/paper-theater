// Minimal, dependency-free ZIP reader used to host a customer's custom invitation site.
import { inflateRawSync } from 'node:zlib';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const ALLOWED = new Set([
  'html', 'htm', 'css', 'js', 'mjs', 'json', 'svg', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'ico',
  'mp4', 'webm', 'mp3', 'm4a', 'ogg', 'wav', 'woff', 'woff2', 'ttf', 'otf', 'txt', 'map', 'webmanifest',
]);

export const isZip = (buf) => buf.length > 22 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);

function readEntries(buf, { maxFiles = 3000, maxTotal = 200 * 1024 * 1024 } = {}) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This does not look like a valid ZIP file.');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  if (count > maxFiles) throw new Error('The ZIP contains too many files.');
  const entries = [];
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) throw new Error('The ZIP file is damaged.');
    const method = buf.readUInt16LE(off + 10);
    const csize = buf.readUInt32LE(off + 20);
    const usize = buf.readUInt32LE(off + 24);
    const nlen = buf.readUInt16LE(off + 28);
    const xlen = buf.readUInt16LE(off + 30);
    const clen = buf.readUInt16LE(off + 32);
    const lho = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nlen);
    off += 46 + nlen + xlen + clen;
    total += usize;
    if (total > maxTotal) throw new Error('The unpacked site is too large (200 MB max).');
    entries.push({ name, method, csize, usize, lho });
  }
  return entries;
}

function entryData(buf, e) {
  if (e.lho + 30 > buf.length || buf.readUInt32LE(e.lho) !== 0x04034b50) throw new Error('The ZIP file is damaged.');
  const start = e.lho + 30 + buf.readUInt16LE(e.lho + 26) + buf.readUInt16LE(e.lho + 28);
  const raw = buf.subarray(start, start + e.csize);
  if (raw.length !== e.csize) throw Error('Truncated ZIP entry');
  if (e.method === 0) { if (raw.length !== e.usize) throw Error('Invalid file size'); return raw; }
  if (e.method === 8) return inflateRawSync(raw, {maxOutputLength: Math.max(1,e.usize)});
  throw new Error('Unsupported ZIP compression. Please re-zip the folder normally.');
}

/** Extracts a website ZIP into destDir (replacing it). Returns { count, bytes }. */
export function extractSite(buf, destDir) {
  const entries = readEntries(buf);
  const files = [];
  const seen = new Set();
  for (const e of entries) {
    let name = e.name.replace(/\\/g, '/');
    if (name.endsWith('/')) continue;
    if (name.length > 512 || /[:\x00-\x1f]/.test(name) || name.split('/').includes('..') || name.startsWith('/')) {
      throw Error('Invalid ZIP path');
    }
    name = path.posix.normalize(name).replace(/^(\.\/)+/, '');
    if (!name || name.startsWith('..') || path.posix.isAbsolute(name)) continue;
    const parts = name.split('/');
    if (parts[0] === '__MACOSX' || parts.some((p) => p.startsWith('.'))) continue;
    const ext = path.posix.extname(name).slice(1).toLowerCase();
    if (!ALLOWED.has(ext)) continue;
    if (parts.some(p => /[ .]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p)) || seen.has(name.toLowerCase())) throw Error('Invalid or duplicate filename');
    seen.add(name.toLowerCase());
    if (/^html?$/.test(ext) && e.usize > 5 * 1024 * 1024) throw Error('HTML file too large');
    files.push({ name, e });
  }
  if (!files.length) throw new Error('No website files were found inside the ZIP.');
  // If everything sits inside one folder, strip that folder.
  const tops = new Set(files.map((f) => f.name.split('/')[0]));
  if (tops.size === 1 && files.every((f) => f.name.includes('/'))) {
    for (const f of files) f.name = f.name.split('/').slice(1).join('/');
  }
  if (!files.some((f) => f.name === 'index.html')) throw new Error('The ZIP needs an index.html file at its top level.');
  rmSync(destDir, { recursive: true, force: true });
  let bytes = 0;
  for (const f of files) {
    const target = path.join(destDir, f.name);
    if (!target.startsWith(destDir + path.sep)) continue;
    const data = entryData(buf, f.e);
    if (data.length !== f.e.usize) throw Error('Invalid ZIP entry size');
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, data);
    bytes += data.length;
  }
  return { count: files.length, bytes };
}

export function saveSingleHtml(html, destDir) {
  rmSync(destDir, { recursive: true, force: true });
  mkdirSync(destDir, { recursive: true });
  if (Buffer.byteLength(html) > 5 * 1024 * 1024 || !/<(?:!doctype html|html|head|body)\b/i.test(html)) throw Error('Invalid HTML document');
  writeFileSync(path.join(destDir, 'index.html'), html);
  return { count: 1, bytes: html.length };
}
