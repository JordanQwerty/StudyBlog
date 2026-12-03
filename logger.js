// secure: logging and monitoring helper

const db = require('./database');

function logEvent(req, eventType, userId, details) {
  const safeDetails = (details || '').slice(0, 255); // avoids log flooding attempts
  const ip = (req && req.ip) ? req.ip : 'unknown';

  db.run(
    'INSERT INTO logs (user_id, event_type, ip_address, details) VALUES (?, ?, ?, ?)',
    [userId || null, eventType, ip, safeDetails],
    (err) => {
      if (err) console.error('Could not write log:', err.message);
    }
  );
}

module.exports = { logEvent };
