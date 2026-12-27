CREATE TABLE IF NOT EXISTS design_state (
  slug TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'soon',   -- soon | live | hidden
  position INTEGER NOT NULL DEFAULT 0,
  is_new INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  manage_key TEXT NOT NULL,
  design TEXT NOT NULL,
  package TEXT NOT NULL,                 -- opening | invitation | custom
  rsvp INTEGER NOT NULL DEFAULT 0,
  opening_colour TEXT DEFAULT '',
  name_a TEXT DEFAULT '', name_b TEXT DEFAULT '', age TEXT DEFAULT '',
  event_date TEXT DEFAULT '',
  email TEXT DEFAULT '', whatsapp TEXT DEFAULT '', instagram TEXT DEFAULT '',
  brief TEXT DEFAULT '',
  total INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',     -- new | awaiting_payment | paid | in_progress | delivered | cancelled
  published INTEGER NOT NULL DEFAULT 0,
  opening_ready INTEGER NOT NULL DEFAULT 0,
  details TEXT NOT NULL DEFAULT '{}',
  admin_note TEXT DEFAULT '',
  lang TEXT DEFAULT 'en',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT, updated_at TEXT, approved_at TEXT, custom_slug TEXT DEFAULT '', site_type TEXT DEFAULT '', site_url TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS rsvps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL REFERENCES orders(code) ON DELETE CASCADE,
  token TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  attending TEXT NOT NULL,                -- yes | no | maybe
  companion_name TEXT DEFAULT '',
  children INTEGER DEFAULT 0,
  meal TEXT DEFAULT '', drink TEXT DEFAULT '',
  moments TEXT DEFAULT '',
  travel TEXT DEFAULT '', accommodation TEXT DEFAULT '',
  contact TEXT DEFAULT '', note TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT,
  UNIQUE(order_code, token)
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,                     -- notify | question | custom
  design TEXT DEFAULT '', page TEXT DEFAULT '', lang TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_custom_slug ON orders(LOWER(custom_slug)) WHERE custom_slug IS NOT NULL AND custom_slug != '';
CREATE TABLE IF NOT EXISTS site_files (
  order_code TEXT NOT NULL REFERENCES orders(code) ON DELETE CASCADE,
  name TEXT NOT NULL, hash TEXT NOT NULL, body BLOB NOT NULL,
  PRIMARY KEY (order_code,name)
);