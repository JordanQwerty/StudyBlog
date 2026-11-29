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

// Only logged-in users can continue: helper method
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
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


router.get('/search', (req, res) => {
  const q = req.query.q || '';

  // insecure: sql injection - search term joined straight into the sql query (not parameterised)
  const sql = `
    SELECT posts.id, posts.title, posts.body, posts.created_at, users.username
    FROM posts JOIN users ON posts.user_id = users.id
    WHERE posts.title LIKE '%${q}%' OR posts.body LIKE '%${q}%'
    ORDER BY posts.created_at DESC`;

  db.all(sql, (err, results) => {
    // insecure: database error details sent back to the user
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    // insecure: reflected XSS - q is shown in search.ejs with the unescaped tag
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
      // insecure
      if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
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
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    if (!post) return res.status(404).send('Post not found');

    const commentSql = `
      SELECT comments.id, comments.body, comments.created_at, comments.user_id, users.username
      FROM comments JOIN users ON comments.user_id = users.id
      WHERE comments.post_id = ?
      ORDER BY comments.created_at ASC, comments.id ASC`;

    db.all(commentSql, [req.params.id], (err2, comments) => {
      // insecure: database error details sent back to the user
      if (err2) return res.status(500).send(`<pre>${err2.stack}</pre>`);
      // insecure: stored XSS - comments are shown in post.ejs with the unescaped tag
      res.render('post', { post, comments });
    });
  });
});

// Delete post (lecturer only)
router.post('/posts/:id/delete', requireLecturer, (req, res) => {
  // ON DELETE CASCADE removes the post's comments too
  db.run('DELETE FROM posts WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    res.redirect('/');
  });
});



// Add comment (any logged-in user)
router.post('/posts/:id/comments', requireLogin, (req, res) => {
  const { body } = req.body || {};
  if (!body) return res.redirect(`/posts/${req.params.id}`);

  // insecure: stored XSS - comment saved exactly as typed, no validation or encoding.
  // The query itself is parameterised; the XSS happens when the comment is displayed.
  db.run(
    'INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, ?)',
    [req.params.id, req.session.user.id, body],
    (err) => {
      // insecure: database error details sent back to the user
      if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
      res.redirect(`/posts/${req.params.id}`);
    }
  );
});

// Delete comment (owner or lecturer)
router.post('/comments/:id/delete', requireLogin, (req, res) => {
  db.get('SELECT * FROM comments WHERE id = ?', [req.params.id], (err, comment) => {
    // insecure: database error details sent back to the user
    if (err) return res.status(500).send(`<pre>${err.stack}</pre>`);
    if (!comment) return res.status(404).send('Comment not found');

    const user = req.session.user;
    if (comment.user_id !== user.id && user.role !== 'lecturer') {
      return res.status(403).send('You can only delete your own comments.');
    }

    db.run('DELETE FROM comments WHERE id = ?', [req.params.id], () => {
      res.redirect(`/posts/${comment.post_id}`);
    });
  });
});

module.exports = router;
