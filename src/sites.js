import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { transaction, one } from './postgres.js';

// Persistent uploaded sites live in Postgres. Range requests fetch only the bytes needed.
export async function saveFiles(client, code, dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile());
  for (const file of files) {
    const full = path.join(file.parentPath, file.name);
    const name = path.relative(dir, full).split(path.sep).join('/');
    const body = readFileSync(full);
    const hash = createHash('sha256').update(body).digest('hex');
    await client.query('INSERT INTO site_files (order_code,name,hash,body) VALUES ($1,$2,$3,$4)', [code,name,hash,body]);
  }
}

export async function replaceSite(code, type, url = '', directory = null) {
  await transaction(async client => {
    const result = await client.query(`UPDATE orders SET site_type=$2, site_url=$3,
      published=CASE WHEN $2='' THEN published ELSE 1 END,
      updated_at=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') WHERE code=$1`, [code,type,url]);
    if (!result.rowCount) throw Error('Order no longer exists');
    await client.query('DELETE FROM site_files WHERE order_code=$1', [code]);
    if (directory) {
      await saveFiles(client,code,directory);
      const {rows} = await client.query('SELECT pg_database_size(current_database()) AS bytes');
      if (Number(rows[0].bytes) > 850000000) throw Error('Upload storage full');
    }
  });
}

export async function sendAsset(req, res, next, code, name, preview) {
  if (name.split('/').some(part => !part || part.startsWith('.') || /[\\\x00]/.test(part))) return next();
  const file = await one('SELECT hash, octet_length(body) AS size FROM site_files WHERE order_code=$1 AND name=$2',code,name);
  if (!file) return next();
  const etag = '"' + file.hash + '"';
  res.type(path.extname(name)).set({
    'Accept-Ranges':'bytes', ETag:etag,
    'Cache-Control': preview ? 'private, no-store' : 'private, max-age=0, must-revalidate'
  });
  if (req.fresh) return res.status(304).end();
  const ranges = !req.headers['if-range'] || req.headers['if-range'] === etag ? req.range(file.size) : null;
  if (ranges === -1) return res.status(416).set('Content-Range','bytes */'+file.size).end();
  let start=0, end=file.size-1;
  if (ranges?.type==='bytes' && ranges.length===1) {
    ({start,end}=ranges[0]);
    res.status(206).set('Content-Range',`bytes ${start}-${end}/${file.size}`);
  }
  res.set('Content-Length',String(end-start+1));
  if (req.method === 'HEAD') return res.end();
  // Limit buffer usage per concurrent download and honor HTTP backpressure.
  while (start <= end && !res.destroyed) {
    const length = Math.min(1024*1024, end-start+1);
    const part = await one('SELECT substring(body FROM $4::int FOR $5::int) AS data FROM site_files WHERE order_code=$1 AND name=$2 AND hash=$3',code,name,file.hash,start+1,length);
    if (!part || part.data.length!==length) return res.destroy();
    start += length;
    if (!res.write(part.data)) await new Promise(resolve => {
      function ready(){ res.off('close',ready); res.off('drain',ready); resolve(); }
      res.once('close',ready).once('drain',ready);
      if (res.destroyed) ready();
    });
  }
  res.end();
}
