const express = require('express');
const db = require('../database');
const { logEvent } = require('../logger');

const router = express.Router();

// secure: the users API now requires a logged-in lecturer, and returns only
// safe fields never the password hash or anything sensitive.
router.get('/api/users', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'lecturer') {
    logEvent(req, 'ACCESS_DENIED', req.session.user ? req.session.user.id : null, 'GET /api/users');
    return res.status(403).json({ error: 'Forbidden' });
  }

  // secure: explicit column list, no password_hash
  db.all('SELECT id, username, role, created_at FROM users', [], (err, users) => {
    if (err) {
      logEvent(req, 'SERVER_ERROR', req.session.user.id, `api/users: ${err.message}`);
      return res.status(500).json({ error: 'Something went wrong.' });
    }
    res.json(users);
  });
});

module.exports = router;
