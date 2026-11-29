// Post routes: list, view, create and delete posts

const express = require('express');
const db = require('../database');

const router = express.Router();

// Only lecturers can continue: helper method
function requireLecturer(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'lecturer') {
    return res.status(403).send('Only lecturers can do this.');
  }
  next();
}

router.get('/', (req, res) => {
  const sql = `
    SELECT posts.id, posts.title, posts.body, posts.created_at, users.username
    FROM posts JOIN users ON posts.user_id = users.id
    ORDER BY posts.created_at DESC, posts.id DESC`;

  db.all(sql, [], (err, posts) => {
    // insecure
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    res.render('index', { posts });
  });
});

router.get('/posts/new', requireLecturer, (req, res) => {
  res.render('new-post', { error: null });
});

router.post('/posts', requireLecturer, (req, res) => {
  const { title, body } = req.body || {};

  if (!title || !body) {
    return res.render('new-post', { error: 'Title and body are required.' });
  }

  db.run(
    'INSERT INTO posts (user_id, title, body) VALUES (?, ?, ?)',
    [req.session.user.id, title, body],
    function (err) {
      // insecure
      if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
      res.redirect(`/posts/${this.lastID}`);
    }
  );
});

router.get('/posts/:id', (req, res) => {
  const sql = `
    SELECT posts.id, posts.title, posts.body, posts.created_at, users.username
    FROM posts JOIN users ON posts.user_id = users.id
    WHERE posts.id = ?`;

  db.get(sql, [req.params.id], (err, post) => {
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    if (!post) return res.status(404).send('Post not found');
    res.render('post', { post });
  });
});

// Delete post (lecturer only)
router.post('/posts/:id/delete', requireLecturer, (req, res) => {
  db.run('DELETE FROM posts WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    res.redirect('/');
  });
});

module.exports = router;
