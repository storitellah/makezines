-- Database behind share links (Cloudflare D1, bound to the Pages project as DB). The files themselves are in R2, bound as ZINES.
-- ready: 0 uploading, 1 open, -1 removed (the files are deleted the next time a link is made or opened)
CREATE TABLE IF NOT EXISTS shares (
  id TEXT PRIMARY KEY, k TEXT NOT NULL, ip TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL,
  title TEXT NOT NULL, ar REAL NOT NULL, staple INTEGER NOT NULL, pages INTEGER NOT NULL, copy INTEGER NOT NULL,
  bytes INTEGER NOT NULL, ready INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS shares_day ON shares(day);
CREATE INDEX IF NOT EXISTS shares_ready ON shares(ready, at);
CREATE INDEX IF NOT EXISTS shares_ip ON shares(day) WHERE ip <> '';
CREATE TABLE IF NOT EXISTS parts (
  id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE, n INTEGER NOT NULL, size INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 1, ok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (id, n));
CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, v TEXT NOT NULL);
-- how much is stored, kept up to date by the two triggers
CREATE TABLE IF NOT EXISTS room (one INTEGER PRIMARY KEY CHECK (one = 1), bytes INTEGER NOT NULL);
INSERT OR IGNORE INTO room VALUES (1, 0);
CREATE TRIGGER IF NOT EXISTS shares_add AFTER INSERT ON shares BEGIN UPDATE room SET bytes = bytes + NEW.bytes; END;
CREATE TRIGGER IF NOT EXISTS shares_del AFTER DELETE ON shares BEGIN UPDATE room SET bytes = bytes - OLD.bytes; END;
-- reports of shared zines. The words and the address are cleared when the email is sent, and the row goes a day later
CREATE TABLE IF NOT EXISTS reports (
  n INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL,
  zine TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, sender TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 1, tried INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS reports_day ON reports(day);
CREATE INDEX IF NOT EXISTS reports_sent ON reports(sent, tried);
