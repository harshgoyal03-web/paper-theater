// Exercise the real admin export with synthetic records and a local cursor.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const schema = readFileSync(new URL('../src/backup.sql', import.meta.url), 'utf8');
function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  db.exec("INSERT INTO design_state(slug,status) VALUES ('sample','live');" +
    "INSERT INTO orders(code,manage_key,design,package) VALUES ('TEST','fixture','sample','custom');" +
    "INSERT INTO rsvps(order_code,token,guest_name,attending) VALUES ('TEST','demo','Guest','yes');" +
    "INSERT INTO leads(kind) VALUES ('question');" +
    "INSERT INTO site_files VALUES ('TEST','index.html','one',X'3C703E'),('TEST','image.jpg','two',X'00FF01');");
  return db;
}

export async function transaction(run, mode) {
  assert.equal(mode, 'ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const db = fixture();
  let queue;
  try {
    await run({async query(sql) {
      if (sql.startsWith('DECLARE export_rows ')) {
        queue = db.prepare(sql.slice(sql.indexOf('SELECT '))).all();
      } else if (sql.startsWith('FETCH FORWARD ')) {
        return {rows:queue.splice(0, Number(sql.split(' ')[2]))};
      } else {
        assert.equal(sql, 'CLOSE export_rows');
        assert.equal(queue.length, 0);
      }
    }});
  } finally { db.close(); }
}

export async function checkRecovery(backup) {
  const file = join(tmpdir(), 'pt-fixture-' + randomUUID() + '.db');
  const restored = new DatabaseSync(':memory:');
  try {
    await backup(file);
    restored.exec(schema);
    restored.prepare('ATTACH DATABASE ? AS saved').run(file);
    assert.equal(restored.prepare('PRAGMA saved.integrity_check').get().integrity_check, 'ok');
    for (const table of ['design_state','orders','rsvps','leads','site_files']) {
      restored.exec('INSERT INTO main.' + table + ' SELECT * FROM saved.' + table);
    }
    restored.exec('DETACH DATABASE saved');
    assert.deepEqual(restored.prepare('PRAGMA foreign_key_check').all(), []);
    assert.equal(restored.prepare('SELECT status FROM design_state').get().status, 'live');
    assert.equal(restored.prepare('SELECT kind FROM leads').get().kind, 'question');
    assert.equal(restored.prepare('SELECT guest_name FROM rsvps JOIN orders ON order_code=code').get().guest_name, 'Guest');
    assert.deepEqual(restored.prepare('SELECT hex(body) AS data FROM site_files ORDER BY name').all()
      .map(row => row.data), ['00FF01','3C703E']);
    console.log('Admin export restored all five fixture tables including binary files.');
  } finally {
    restored.close();
    try { unlinkSync(file); } catch (err) { if (err.code !== 'ENOENT') throw err; }
  }
}
