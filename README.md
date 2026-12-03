# StudyBlog

A small Node.js / Express / EJS / SQLite blog built for the Secure Application Programming project (CA3). It exists in two versions:

- `insecure` branch - contains deliberate vulnerabilities (SQL Injection, XSS, Sensitive Data Exposure).
- `secure` branch - the same app with those issues fixed, plus logging/monitoring and security headers.

The insecure branch is intentionally vulnerable. Do not deploy it or use real data with it.

## Requirements

Node.js 18+ and npm

## Setup

1. Clone the repo

```
git clone https://github.com/JordanQwerty/StudyBlog.git
cd StudyBlog
```

2. Pick a branch

```
git checkout secure
```

3. Install dependencies

```
npm install
```

4. Configure environment (secure branch), then edit .env and set SESSION_SECRET and LECTURER_PASSWORD

```
cp .env.example .env
```

5. Run it

```
npm run dev
```


