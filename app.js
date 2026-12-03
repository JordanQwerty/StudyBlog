// secure: load environment variables from .env before anything reads process.env
require('dotenv').config();

const express = require('express');
const path = require('path');
const session = require('express-session');
const helmet = require('helmet');
const db = require("./database");

const authRoutes = require("./routes/auth");
const postRoutes = require("./routes/posts");
const apiRoutes = require("./routes/api");
const adminRoutes = require("./routes/admin");

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// secure: security headers (Content-Security-Policy, X-Frame-Options,
// X-Content-Type-Options, removes X-Powered-By, etc.) in one line
app.use(helmet());

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// secure: session secret from .env, and hardened cookie flags
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 60 * 1000
  }
}));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// Routes
app.use(authRoutes);
app.use(postRoutes); // home page, posts, comments and search
app.use(apiRoutes);
app.use(adminRoutes); // lecturer-only security log viewer

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
