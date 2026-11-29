// API routes
// insecure branch - sensitive data exposure

const express = require('express');
const db = require('../database');

const router = express.Router();

// insecure: sensitive data exposure - no login or role check, anyone can call it,
// and SELECT * returns every column, including emails and plain-text passwords
router.get('/api/users', (req, res) => {
  db.all('SELECT * FROM users', [], (err, users) => {
    // insecure: database error details sent back to the user
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    res.json(users);
  });
});

module.exports = router;
