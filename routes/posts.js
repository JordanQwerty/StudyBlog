// Post routes: list, view, create and delete posts, comments and search
// secure version

const express = require('express');
const db = require('../database');
const { logEvent } = require('../logger');

const router = express.Router();

// Only lecturers can continue: helper method
function requireLecturer(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'lecturer') {
    // secure: log unauthorised access attempts
    logEvent(req, 'ACCESS_DENIED', req.session.user ? req.session.user.id : null, `${req.method} ${req.originalUrl}`);
    return res.status(403).render('error', { message: 'Only lecturers can do this.' });
  }
  next();
}

// Only logged-in users can continue: helper method
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

// secure: shared error handler - generic message to the user, detail to the logs
function fail(req, res, err, where) {
  logEvent(req, 'SERVER_ERROR', req.session.user ? req.session.user.id : null, `${where}: ${err.message}`);
  res.status(500).render('error', { message: 'Something went wrong. Please try again.' });
}

router.get('/', (req, res) => {
  const sql = `
    SELECT posts.id, posts.title, posts.body, posts.created_at, users.username
    FROM posts JOIN users ON posts.user_id = users.id
    ORDER BY posts.created_at DESC, posts.id DESC`;

  db.all(sql, [], (err, posts) => {
    if (err) return fail(req, res, err, 'home');
    res.render('index', { posts });
  });
});

router.get('/search', (req, res) => {
  const q = req.query.q || '';

  // secure: parameterised query  the search term is data,
  const sql = `
    SELECT posts.id, posts.title, posts.body, posts.created_at, users.username
    FROM posts JOIN users ON posts.user_id = users.id
    WHERE posts.title LIKE ? OR posts.body LIKE ?
    ORDER BY posts.created_at DESC`;
  const term = `%${q}%`;

  db.all(sql, [term, term], (err, results) => {
    if (err) return fail(req, res, err, 'search');
    // secure: q is shown in search.ejs with the escaping tag (reflected XSS prevented)
    res.render('search', { q, results });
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
      if (err) return fail(req, res, err, 'create post');
      logEvent(req, 'POST_CREATED', req.session.user.id, `post=${this.lastID}`);
      res.redirect(`/posts/${this.lastID}`);
    }
  );
});

// Single post with its comments
router.get('/posts/:id', (req, res) => {
  const postSql = `
    SELECT posts.id, posts.title, posts.body, posts.created_at, users.username
    FROM posts JOIN users ON posts.user_id = users.id
    WHERE posts.id = ?`;

  db.get(postSql, [req.params.id], (err, post) => {
    if (err) return fail(req, res, err, 'view post');
    if (!post) return res.status(404).render('error', { message: 'Post not found.' });

    const commentSql = `
      SELECT comments.id, comments.body, comments.created_at, comments.user_id, users.username
      FROM comments JOIN users ON comments.user_id = users.id
      WHERE comments.post_id = ?
      ORDER BY comments.created_at ASC, comments.id ASC`;

    db.all(commentSql, [req.params.id], (err2, comments) => {
      if (err2) return fail(req, res, err2, 'view comments');
      // secure: comments are shown in post.ejs with the escaping tag (stored XSS prevented)
      res.render('post', { post, comments });
    });
  });
});

// Delete post (lecturer only)
router.post('/posts/:id/delete', requireLecturer, (req, res) => {
  db.run('DELETE FROM posts WHERE id = ?', [req.params.id], (err) => {
    if (err) return fail(req, res, err, 'delete post');
    logEvent(req, 'POST_DELETED', req.session.user.id, `post=${req.params.id}`);
    res.redirect('/');
  });
});


// Add comment (any logged-in user)
router.post('/posts/:id/comments', requireLogin, (req, res) => {
  const { body } = req.body || {};
  // secure: input validation
  if (!body || body.trim().length === 0) return res.redirect(`/posts/${req.params.id}`);
  if (body.length > 1000) {
    logEvent(req, 'VALIDATION_FAILED', req.session.user.id, 'comment too long');
    return res.redirect(`/posts/${req.params.id}`);
  }

  db.run(
    'INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)',
    [req.params.id, req.session.user.id, body],
    (err) => {
      if (err) return fail(req, res, err, 'add comment');
      logEvent(req, 'COMMENT_CREATED', req.session.user.id, `post=${req.params.id}`);
      res.redirect(`/posts/${req.params.id}`);
    }
  );
});

// Delete comment (owner or lecturer)
router.post('/comments/:id/delete', requireLogin, (req, res) => {
  db.get('SELECT * FROM comments WHERE id = ?', [req.params.id], (err, comment) => {
    if (err) return fail(req, res, err, 'find comment');
    if (!comment) return res.status(404).render('error', { message: 'Comment not found.' });

    const user = req.session.user;
    // secure: a user may delete only their own comment; a lecturer may delete any
    if (comment.user_id !== user.id && user.role !== 'lecturer') {
      logEvent(req, 'UNAUTHORISED_EDIT', user.id, `comment=${req.params.id}`);
      return res.status(403).render('error', { message: 'You can only delete your own comments.' });
    }

    db.run('DELETE FROM comments WHERE id = ?', [req.params.id], (err2) => {
      if (err2) return fail(req, res, err2, 'delete comment');
      logEvent(req, 'COMMENT_DELETED', user.id, `comment=${req.params.id}`);
      res.redirect(`/posts/${comment.post_id}`);
    });
  });
});

module.exports = router;
