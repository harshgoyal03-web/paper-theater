import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { transaction } from './postgres.js';

// Maintain the admin .db export and include the actual uploaded invitation files.
export async function backup(file) {
  const out = new DatabaseSync(file);
  try {
    out.exec(readFileSync(new URL('./backup.sql',import.meta.url),'utf8'));
    out.exec('BEGIN');
    await transaction(async client => {
      for(const table of ['design_state','orders','rsvps','leads','site_files']) {
        const cols=out.prepare('PRAGMA table_info('+table+')').all().map(c=>c.name);
        const insert=out.prepare('INSERT INTO '+table+' ('+cols.join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')');
        await client.query('DECLARE export_rows NO SCROLL CURSOR FOR SELECT '+cols.join(',')+' FROM '+table);
        for (;;) {
          const {rows}=await client.query('FETCH FORWARD '+(table==='site_files'?1:500)+' FROM export_rows');
          if (!rows.length) break;
          for(const row of rows) insert.run(...cols.map(c=>row[c]));
        }
        await client.query('CLOSE export_rows');
      }
    }, 'ISOLATION LEVEL REPEATABLE READ READ ONLY');
    out.exec('COMMIT');
  } finally { out.close(); }
}
