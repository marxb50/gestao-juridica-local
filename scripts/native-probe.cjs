const Database = require('better-sqlite3')

const database = new Database(':memory:')
database.pragma('foreign_keys = ON')
database.exec([
  'CREATE TABLE proof (id INTEGER PRIMARY KEY, value TEXT NOT NULL);',
  'INSERT INTO proof (value) VALUES (\'Electron + SQLite\');',
  'CREATE VIRTUAL TABLE proof_search USING fts5(value);',
  'INSERT INTO proof_search (value) VALUES (\'pesquisa jurídica\');'
].join('\n'))

const result = {
  electron: process.versions.electron,
  node: process.versions.node,
  sqlite: database.prepare('SELECT sqlite_version() AS version').get().version,
  row: database.prepare('SELECT value FROM proof').get().value,
  fts5: database.prepare("SELECT count(*) AS total FROM proof_search WHERE proof_search MATCH 'juridica'").get().total,
  foreignKeys: database.pragma('foreign_keys', { simple: true })
}

database.close()
process.stdout.write(JSON.stringify(result))

