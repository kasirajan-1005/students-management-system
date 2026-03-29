const path = require("path");
const fs = require("fs");
const initSqlJs = require("sql.js");
const bcrypt = require("bcrypt");

const DB_PATH = path.join(__dirname, "..", "student-management.db");

let SQL;
let db;

async function ensureDatabase() {
  if (db) {
    return db;
  }

  SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH) && fs.statSync(DB_PATH).size > 0) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
    persistDatabase();
  }

  db.run("PRAGMA foreign_keys = ON;");
  return db;
}

function persistDatabase() {
  if (!db) {
    return;
  }

  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

async function run(sql, params = []) {
  const database = await ensureDatabase();
  const statement = database.prepare(sql);

  try {
    statement.run(params);
  } finally {
    statement.free();
  }

  const resultRow = database.exec(
    "SELECT changes() AS changes, last_insert_rowid() AS id"
  );
  persistDatabase();

  const values = resultRow[0] ? resultRow[0].values[0] : [0, 0];

  return {
    changes: Number(values[0] || 0),
    id: Number(values[1] || 0),
  };
}

async function get(sql, params = []) {
  const database = await ensureDatabase();
  const statement = database.prepare(sql);

  try {
    statement.bind(params);

    if (!statement.step()) {
      return undefined;
    }

    return statement.getAsObject();
  } finally {
    statement.free();
  }
}

async function all(sql, params = []) {
  const database = await ensureDatabase();
  const statement = database.prepare(sql);
  const rows = [];

  try {
    statement.bind(params);

    while (statement.step()) {
      rows.push(statement.getAsObject());
    }
  } finally {
    statement.free();
  }

  return rows;
}

async function hasColumn(tableName, columnName) {
  const columns = await all(`PRAGMA table_info(${tableName})`);
  return columns.some((column) => column.name === columnName);
}

async function ensureColumn(tableName, columnName, definition) {
  if (await hasColumn(tableName, columnName)) {
    return;
  }

  await run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
}

async function initializeDatabase(adminConfig) {
  await ensureDatabase();

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'student')),
      profile_pic TEXT
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      date TEXT NOT NULL,
      media_path TEXT,
      media_type TEXT
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('present', 'absent')),
      UNIQUE(student_id, date),
      FOREIGN KEY(student_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS staffs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      designation TEXT NOT NULL,
      department TEXT,
      email TEXT
    )
  `);

  await ensureColumn("announcements", "media_path", "TEXT");
  await ensureColumn("announcements", "media_type", "TEXT");

  const passwordHash = await bcrypt.hash(adminConfig.password, 10);
  const existingAdmin = await get(
    "SELECT id FROM users WHERE email = ?",
    [adminConfig.email]
  );

  if (existingAdmin) {
    await run(
      `
        UPDATE users
        SET name = ?, password = ?, role = 'admin'
        WHERE id = ?
      `,
      [adminConfig.name, passwordHash, existingAdmin.id]
    );
    return;
  }

  await run(
    `
      INSERT INTO users (name, email, password, role, profile_pic)
      VALUES (?, ?, ?, 'admin', NULL)
    `,
    [adminConfig.name, adminConfig.email, passwordHash]
  );
}

module.exports = {
  all,
  get,
  initializeDatabase,
  run,
};
