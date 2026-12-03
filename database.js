// Sources
// https://dev.to/michelc/crud-application-with-express-and-sqlite-in-10-steps-me0
// https://dev.to/jahongir2007/how-to-use-sqlite3-in-nodejs-full-clear-documentation-for-beginners-5epd

const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'studyblog.db');

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Could not connect to database:', err.message);
  } else {
    console.log('Connected to SQLite database at', DB_PATH);
  }
});

// Allows for table creation in order
db.serialize(() => {
  db.run('PRAGMA foreign_keys = ON');

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      username        TEXT NOT NULL UNIQUE,
      email           TEXT NOT NULL UNIQUE,
      password_hash   TEXT NOT NULL,
      role            TEXT NOT NULL DEFAULT 'student'
                      CHECK (role IN ('student', 'lecturer')),
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until    DATETIME,
      created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS posts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL,
      title       TEXT NOT NULL,
      body        TEXT NOT NULL,
      created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at  DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS comments (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id     INTEGER NOT NULL,
      user_id     INTEGER NOT NULL,
      body        TEXT NOT NULL,
      created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS logs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER,
      event_type  TEXT NOT NULL,
      ip_address  TEXT NOT NULL,
      details     TEXT,
      created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // secure: seed the lecturer with a bcrypt-hashed password read from .env
  const lecturerPassword = process.env.LECTURER_PASSWORD || 'ChangeMe_InEnv_123';
  const lecturerHash = bcrypt.hashSync(lecturerPassword, 12);
  db.run(
    `INSERT OR IGNORE INTO users (username, email, password_hash, role)
     VALUES (?, ?, ?, 'lecturer')`,
    ['lecturer', 'lecturer@studyblog.local', lecturerHash]
  );

  // seeding sample posts by the lecturer (only when the posts table is empty)
  db.get('SELECT COUNT(*) AS count FROM posts', (err, row) => {
    if (err || row.count > 0) return;

    const samplePosts = [
      ['Welcome to Secure Application Programming',
        'This blog is where we will share notes and discussion for the module. Comment below with any questions.'],
      ['Week 1: SQL Injection',
        'SQL injection happens when user input is joined into a SQL query.'],
      ['Week 2: Cross-Site Scripting (XSS)',
        'XSS lets an attacker run their own JavaScript in another user\'s browser.']
    ];

    // serialize() keeps the inserts in order, so the posts get ids 1, 2, 3
    db.serialize(() => {
      samplePosts.forEach(([title, body]) => {
        db.run(
          `INSERT INTO posts (user_id, title, body)
           SELECT id, ?, ? FROM users WHERE username = 'lecturer'`,
          [title, body]
        );
      });
    });
  });
});

module.exports = db;