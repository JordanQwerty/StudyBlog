// secure: lecturer-only security log viewer (monitoring)

const express = require('express');
const db = require('../database');
const { logEvent } = require('../logger');

const router = express.Router();

function requireLecturer(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'lecturer') {
    logEvent(req, 'ACCESS_DENIED', req.session.user ? req.session.user.id : null, 'GET /admin/logs');
    return res.status(403).render('error', { message: 'Only lecturers can do this.' });
  }
  next();
}

router.get('/admin/logs', requireLecturer, (req, res) => {
  const sql = `
    SELECT logs.id, logs.event_type, logs.ip_address, logs.details, logs.created_at, users.username
    FROM logs LEFT JOIN users ON logs.user_id = users.id
    ORDER BY logs.created_at DESC, logs.id DESC
    LIMIT 100`;

  db.all(sql, [], (err, logs) => {
    if (err) {
      logEvent(req, 'SERVER_ERROR', req.session.user.id, `admin/logs: ${err.message}`);
      return res.status(500).render('error', { message: 'Something went wrong.' });
    }
    res.render('logs', { logs });
  });
});

module.exports = router;
