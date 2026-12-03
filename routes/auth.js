// AuthRoutes register, login, logout
// secure version

const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database');
const { logEvent } = require('../logger');

const router = express.Router();

// registration
router.get('/register', (req, res) => {
  res.render('register', { error: null });
});

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body || {};

  // secure: input validation
  if (!username || !email || !password) {
    return res.render('register', { error: 'All fields are required.' });
  }
  if (password.length < 8) {
    return res.render('register', { error: 'Password must be at least 8 characters.' });
  }

  try {
    // secure: hash the password with bcrypt before storing it (no plain text)
    const hash = await bcrypt.hash(password, 12);
    db.run(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, hash],
      function (error) {
        if (error) {
          // secure: generic message to the user, full detail only in the logs
          logEvent(req, 'REGISTER_FAILED', null, `username=${username} error=${error.message}`);
          return res.render('register', { error: 'Could not create account. The username or email may already be in use.' });
        }
        logEvent(req, 'USER_REGISTERED', this.lastID, `username=${username}`);
        res.redirect('/login');
      }
    );
  } catch (err) {
    logEvent(req, 'SERVER_ERROR', null, `register: ${err.message}`);
    res.status(500).render('register', { error: 'Something went wrong. Please try again.' });
  }
});

// Login
router.get('/login', (req, res) => {
  res.render('login', { error: null });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};

  // secure: parameterised query
  db.get('SELECT * FROM users WHERE username = ?', [username], async (error, user) => {
    if (error) {
      // secure: generic message to the user, full detail only in the logs
      logEvent(req, 'SERVER_ERROR', null, `login: ${error.message}`);
      return res.status(500).render('login', { error: 'Something went wrong. Please try again.' });
    }

    // secure: the password is checked in code with bcrypt, not inside the SQL
    const ok = user && await bcrypt.compare(password, user.password_hash);

    // secure: fail securely
    if (!ok) {
      logEvent(req, 'LOGIN_FAILED', user ? user.id : null, `username=${username}`);
      return res.render('login', { error: 'Invalid username or password' });
    }

    // secure: regenerate the session id on login to prevent session fixation
    req.session.regenerate((err) => {
      if (err) {
        logEvent(req, 'SERVER_ERROR', user.id, `session regenerate: ${err.message}`);
        return res.status(500).render('login', { error: 'Something went wrong. Please try again.' });
      }
      req.session.user = { id: user.id, username: user.username, role: user.role };
      logEvent(req, 'LOGIN_SUCCESS', user.id, `username=${user.username}`);
      res.redirect('/');
    });
  });
});

// Logout
router.get('/logout', (req, res) => {
  const userId = req.session.user ? req.session.user.id : null;
  req.session.destroy(() => {
    logEvent(req, 'LOGOUT', userId, '');
    res.redirect('/');
  });
});

module.exports = router;
