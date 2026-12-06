import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, seedDatabase, verifyPassword } from './seed_data.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');

const JWT_SECRET = process.env.JWT_SECRET || 'local-dev-jwt-secret';
const RECO_URL = process.env.RECO_SERVICE_URL || 'http://127.0.0.1:8000';

function base64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function signJwt(payload, expiresInSec = 7 * 86400) {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64Url(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + expiresInSec }));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  if (sig !== expected) return null;
  const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
  return parsed;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function fuzzyMatch(text, query) {
  if (!query) return true;
  const hay = text.toLowerCase();
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const words = hay.split(/[^a-z0-9]+/).filter(Boolean);
  return tokens.every((tok) => {
    if (hay.includes(tok)) return true;
    const maxDist = tok.length >= 6 ? 2 : 1;
    return words.some((w) => Math.abs(w.length - tok.length) <= maxDist && levenshtein(w, tok) <= maxDist);
  });
}

export function initDatabase(dbPath = path.join(DATA_DIR, 'lms.db')) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT,
      role TEXT NOT NULL DEFAULT 'STUDENT',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT,
      desc TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'BEGINNER',
      tags_json TEXT NOT NULL DEFAULT '[]',
      thumb_url TEXT,
      author_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (author_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS course_skills (
      course_id TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      PRIMARY KEY (course_id, skill_id),
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      title TEXT NOT NULL,
      video_url TEXT,
      content_md TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      duration_s INTEGER NOT NULL,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS enrollments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      started_at TEXT NOT NULL,
      completed_at TEXT,
      UNIQUE (user_id, course_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS progress (
      id TEXT PRIMARY KEY,
      enrollment_id TEXT NOT NULL,
      lesson_id TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      seconds_watched INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE (enrollment_id, lesson_id),
      FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE,
      FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS ratings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      stars INTEGER NOT NULL,
      comment TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, course_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS interactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      event TEXT NOT NULL,
      ts TEXT NOT NULL,
      meta_json TEXT
    );
    CREATE TABLE IF NOT EXISTS wishlists (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (user_id, course_id)
    );
    CREATE TABLE IF NOT EXISTS quizzes (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      lesson_id TEXT,
      title TEXT NOT NULL,
      items_json TEXT NOT NULL,
      pass_pct INTEGER NOT NULL DEFAULT 70
    );
    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id TEXT PRIMARY KEY,
      quiz_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      score_pct INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      ts TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      issued_at TEXT NOT NULL,
      UNIQUE (user_id, course_id)
    );
  `);
  seedDatabase(db);
  return db;
}

function enrichCourse(db, row) {
  const skills = db
    .prepare('SELECT s.name FROM skills s JOIN course_skills cs ON s.id = cs.skill_id WHERE cs.course_id = ?')
    .all(row.id)
    .map((r) => r.name);
  const lessons = db
    .prepare('SELECT id, title, video_url AS videoUrl, content_md AS contentMd, sort_order AS "order", duration_s AS durationS FROM lessons WHERE course_id = ? ORDER BY sort_order ASC')
    .all(row.id);
  const ratings = db
    .prepare('SELECT r.id, r.stars, r.comment, r.created_at AS createdAt, u.name AS userName FROM ratings r JOIN users u ON u.id = r.user_id WHERE r.course_id = ? ORDER BY r.created_at DESC')
    .all(row.id);
  const quizzes = db
    .prepare('SELECT id, title, items_json, pass_pct AS passPct FROM quizzes WHERE course_id = ?')
    .all(row.id)
    .map((q) => ({ id: q.id, title: q.title, items: JSON.parse(q.items_json), passPct: q.passPct }));
  const avgRating = ratings.length
    ? Number((ratings.reduce((sum, r) => sum + r.stars, 0) / ratings.length).toFixed(2))
    : 0;

  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    desc: row.desc,
    level: row.level,
    tags: JSON.parse(row.tags_json || '[]'),
    thumbUrl: row.thumb_url,
    authorId: row.author_id,
    createdAt: row.created_at,
    skills,
    lessons,
    quizzes,
    ratings,
    avgRating,
    ratingsCount: ratings.length,
  };
}

export function exportEtlFiles(db, outDir = DATA_DIR) {
  fs.mkdirSync(outDir, { recursive: true });
  const courses = db.prepare('SELECT * FROM courses ORDER BY created_at ASC').all().map((c) => enrichCourse(db, c));
  const events = db.prepare('SELECT user_id, course_id, event, ts FROM interactions ORDER BY ts ASC').all();

  fs.writeFileSync(path.join(outDir, 'courses_catalog.json'), JSON.stringify(courses, null, 2));
  const csvLines = ['user_id,course_id,event,ts', ...events.map((e) => `${e.user_id},${e.course_id},${e.event},${e.ts}`)];
  fs.writeFileSync(path.join(outDir, 'interactions_export.csv'), csvLines.join('\n') + '\n');

  return { courses, events };
}

export async function syncRecommender(db, recoUrl = RECO_URL) {
  const { courses, events } = exportEtlFiles(db);
  const payload = {
    courses: courses.map((c) => ({
      id: c.id,
      title: c.title,
      desc: c.desc,
      level: c.level,
      tags: c.tags,
      skills: c.skills,
    })),
    events,
  };
  const res = await fetch(`${recoUrl}/_load`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createAppServer({ dbPath, recoUrl = RECO_URL } = {}) {
  const db = initDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type, authorization',
        'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      });
      return res.end();
    }

    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const user = verifyJwt(token);

    try {
      // Static web UI
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      if (req.method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, { status: 'ok', service: 'lms-api-local' });
      }

      // Auth
      if (req.method === 'POST' && pathname === '/auth/register') {
        const body = await readBody(req);
        if (!body.email || !body.password) return sendJson(res, 400, { error: 'Email and password required' });
        const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(body.email);
        if (exists) return sendJson(res, 400, { error: 'Email already registered' });
        const id = `user-${crypto.randomBytes(4).toString('hex')}`;
        const role = ['STUDENT', 'INSTRUCTOR', 'ADMIN'].includes(body.role) ? body.role : 'STUDENT';
        db.prepare('INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(id, body.email, hashPassword(body.password), body.name || body.email.split('@')[0], role, new Date().toISOString());
        const jwt = signJwt({ sub: id, email: body.email, role });
        return sendJson(res, 201, { token: jwt, user: { id, email: body.email, name: body.name || body.email.split('@')[0], role } });
      }

      if (req.method === 'POST' && pathname === '/auth/login') {
        const body = await readBody(req);
        const row = db.prepare('SELECT * FROM users WHERE email = ?').get(body.email || '');
        if (!row || !verifyPassword(body.password || '', row.password_hash)) {
          return sendJson(res, 401, { error: 'Invalid credentials' });
        }
        const jwt = signJwt({ sub: row.id, email: row.email, role: row.role });
        return sendJson(res, 200, {
          token: jwt,
          user: { id: row.id, email: row.email, name: row.name, role: row.role },
        });
      }

      if (req.method === 'GET' && pathname === '/auth/me') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const row = db.prepare('SELECT id, email, name, role, created_at AS createdAt FROM users WHERE id = ?').get(user.sub);
        return sendJson(res, 200, row);
      }

      // Courses
      if (req.method === 'GET' && pathname === '/courses') {
        const rows = db.prepare('SELECT * FROM courses ORDER BY created_at DESC').all();
        return sendJson(res, 200, rows.map((r) => enrichCourse(db, r)));
      }

      if (req.method === 'POST' && pathname === '/courses') {
        if (!user || !['INSTRUCTOR', 'ADMIN'].includes(user.role)) {
          return sendJson(res, 403, { error: 'Instructor or Admin role required' });
        }
        const body = await readBody(req);
        const id = `course-${crypto.randomBytes(4).toString('hex')}`;
        const now = new Date().toISOString();
        db.prepare('INSERT INTO courses (id, title, subtitle, desc, level, tags_json, thumb_url, author_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, body.title, body.subtitle || '', body.desc || '', body.level || 'BEGINNER', JSON.stringify(body.tags || []), body.thumbUrl || '', user.sub, now);
        for (const s of body.skills || []) {
          const sid = `skill-${s.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          db.prepare('INSERT OR IGNORE INTO skills (id, name) VALUES (?, ?)').run(sid, s);
          const sk = db.prepare('SELECT id FROM skills WHERE name = ?').get(s);
          db.prepare('INSERT OR IGNORE INTO course_skills (course_id, skill_id) VALUES (?, ?)').run(id, sk.id);
        }
        const created = enrichCourse(db, db.prepare('SELECT * FROM courses WHERE id = ?').get(id));
        return sendJson(res, 201, created);
      }

      const courseMatch = pathname.match(/^\/courses\/([^/]+)$/);
      if (req.method === 'GET' && courseMatch) {
        const row = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseMatch[1]);
        if (!row) return sendJson(res, 404, { error: 'Course not found' });
        return sendJson(res, 200, enrichCourse(db, row));
      }

      const lessonAddMatch = pathname.match(/^\/courses\/([^/]+)\/lessons$/);
      if (req.method === 'POST' && lessonAddMatch) {
        if (!user || !['INSTRUCTOR', 'ADMIN'].includes(user.role)) {
          return sendJson(res, 403, { error: 'Instructor or Admin role required' });
        }
        const body = await readBody(req);
        const lid = `${lessonAddMatch[1]}-l-${crypto.randomBytes(3).toString('hex')}`;
        db.prepare('INSERT INTO lessons (id, course_id, title, video_url, content_md, sort_order, duration_s) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(lid, lessonAddMatch[1], body.title, body.videoUrl || '', body.contentMd || '', body.order || 1, body.durationS || 300);
        return sendJson(res, 201, { id: lid, courseId: lessonAddMatch[1], title: body.title });
      }

      const rateMatch = pathname.match(/^\/courses\/([^/]+)\/ratings$/);
      if (req.method === 'POST' && rateMatch) {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const body = await readBody(req);
        const stars = Math.max(1, Math.min(5, Number(body.stars || 5)));
        const now = new Date().toISOString();
        const rid = `rat-${crypto.randomBytes(4).toString('hex')}`;
        db.prepare(`
          INSERT INTO ratings (id, user_id, course_id, stars, comment, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(user_id, course_id) DO UPDATE SET stars = excluded.stars, comment = excluded.comment
        `).run(rid, user.sub, rateMatch[1], stars, body.comment || '', now);
        db.prepare('INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(`ev-${crypto.randomBytes(4).toString('hex')}`, user.sub, rateMatch[1], 'rate', now, JSON.stringify({ stars }));
        return sendJson(res, 201, { ok: true, courseId: rateMatch[1], stars, comment: body.comment || '' });
      }

      const wishMatch = pathname.match(/^\/courses\/([^/]+)\/wishlist$/);
      if ((req.method === 'POST' || req.method === 'DELETE') && wishMatch) {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const existing = db.prepare('SELECT id FROM wishlists WHERE user_id = ? AND course_id = ?').get(user.sub, wishMatch[1]);
        if (existing) {
          db.prepare('DELETE FROM wishlists WHERE id = ?').run(existing.id);
          return sendJson(res, 200, { wishlisted: false });
        }
        const now = new Date().toISOString();
        db.prepare('INSERT INTO wishlists (id, user_id, course_id, created_at) VALUES (?, ?, ?, ?)')
          .run(`wish-${crypto.randomBytes(4).toString('hex')}`, user.sub, wishMatch[1], now);
        db.prepare('INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(`ev-${crypto.randomBytes(4).toString('hex')}`, user.sub, wishMatch[1], 'wishlist', now, '{}');
        return sendJson(res, 201, { wishlisted: true });
      }

      if (req.method === 'GET' && pathname === '/wishlists/me') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const rows = db.prepare('SELECT c.* FROM courses c JOIN wishlists w ON w.course_id = c.id WHERE w.user_id = ?').all(user.sub);
        return sendJson(res, 200, rows.map((r) => enrichCourse(db, r)));
      }

      // Search & Filters (Meilisearch-compatible typo tolerance)
      if (req.method === 'GET' && pathname === '/search/courses') {
        const q = url.searchParams.get('q') || '';
        const level = url.searchParams.get('level') || '';
        const skill = url.searchParams.get('skill') || '';
        const minRating = Number(url.searchParams.get('minRating') || '0');
        const all = db.prepare('SELECT * FROM courses').all().map((r) => enrichCourse(db, r));
        const hits = all.filter((c) => {
          if (level && c.level !== level) return false;
          if (skill && !c.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return false;
          if (minRating > 0 && c.avgRating < minRating) return false;
          const searchBlob = `${c.title} ${c.subtitle} ${c.desc} ${c.skills.join(' ')} ${c.tags.join(' ')}`;
          return fuzzyMatch(searchBlob, q);
        });
        return sendJson(res, 200, { hits, total: hits.length, query: q });
      }

      // Enrollments, Progress, Quizzes, Certificates
      if (req.method === 'POST' && pathname === '/enrollments') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const body = await readBody(req);
        const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(body.courseId || '');
        if (!course) return sendJson(res, 404, { error: 'Course not found' });
        const now = new Date().toISOString();
        let enr = db.prepare('SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?').get(user.sub, body.courseId);
        if (!enr) {
          const eid = `enr-${crypto.randomBytes(4).toString('hex')}`;
          db.prepare('INSERT INTO enrollments (id, user_id, course_id, status, started_at) VALUES (?, ?, ?, ?, ?)')
            .run(eid, user.sub, body.courseId, 'ACTIVE', now);
          enr = db.prepare('SELECT * FROM enrollments WHERE id = ?').get(eid);
        }
        db.prepare('INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(`ev-${crypto.randomBytes(4).toString('hex')}`, user.sub, body.courseId, 'enroll', now, '{}');
        return sendJson(res, 201, enr);
      }

      if (req.method === 'GET' && pathname === '/enrollments/me') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const rows = db.prepare('SELECT * FROM enrollments WHERE user_id = ? ORDER BY started_at DESC').all(user.sub);
        const enriched = rows.map((e) => {
          const courseRow = db.prepare('SELECT * FROM courses WHERE id = ?').get(e.course_id);
          const prog = db.prepare('SELECT lesson_id AS lessonId, completed, seconds_watched AS secondsWatched FROM progress WHERE enrollment_id = ?').all(e.id);
          return { ...e, course: enrichCourse(db, courseRow), progress: prog };
        });
        return sendJson(res, 200, enriched);
      }

      if (req.method === 'POST' && pathname === '/progress') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const body = await readBody(req);
        const enr = db.prepare('SELECT * FROM enrollments WHERE id = ? AND user_id = ?').get(body.enrollmentId || '', user.sub);
        if (!enr) return sendJson(res, 404, { error: 'Enrollment not found' });
        const lesson = db.prepare('SELECT * FROM lessons WHERE id = ? AND course_id = ?').get(body.lessonId || '', enr.course_id);
        if (!lesson) return sendJson(res, 404, { error: 'Lesson not found' });
        const seconds = Number(body.secondsWatched || 0);
        const completed = seconds >= Math.floor(lesson.duration_s * 0.9) ? 1 : 0;
        const now = new Date().toISOString();
        const pid = `prog-${crypto.randomBytes(4).toString('hex')}`;
        db.prepare(`
          INSERT INTO progress (id, enrollment_id, lesson_id, completed, seconds_watched, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(enrollment_id, lesson_id) DO UPDATE SET
            seconds_watched = MAX(seconds_watched, excluded.seconds_watched),
            completed = MAX(completed, excluded.completed),
            updated_at = excluded.updated_at
        `).run(pid, enr.id, lesson.id, completed, seconds, now);
        db.prepare('INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(`ev-${crypto.randomBytes(4).toString('hex')}`, user.sub, enr.course_id, completed ? 'finish_lesson' : 'start_lesson', now, JSON.stringify({ lessonId: lesson.id, secondsWatched: seconds }));
        return sendJson(res, 200, { enrollmentId: enr.id, lessonId: lesson.id, secondsWatched: seconds, completed: Boolean(completed) });
      }

      const quizMatch = pathname.match(/^\/quizzes\/([^/]+)\/attempt$/);
      if (req.method === 'POST' && quizMatch) {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const quiz = db.prepare('SELECT * FROM quizzes WHERE id = ?').get(quizMatch[1]);
        if (!quiz) return sendJson(res, 404, { error: 'Quiz not found' });
        const body = await readBody(req);
        const answers = Array.isArray(body.answers) ? body.answers : [];
        const items = JSON.parse(quiz.items_json);
        const correct = items.reduce((acc, it, idx) => (answers[idx] === it.answerIndex ? acc + 1 : acc), 0);
        const scorePct = items.length ? Math.round((correct / items.length) * 100) : 0;
        const passed = scorePct >= quiz.pass_pct;
        const now = new Date().toISOString();
        const aid = `att-${crypto.randomBytes(4).toString('hex')}`;
        db.prepare('INSERT INTO quiz_attempts (id, quiz_id, user_id, score_pct, passed, ts) VALUES (?, ?, ?, ?, ?, ?)')
          .run(aid, quiz.id, user.sub, scorePct, passed ? 1 : 0, now);

        let certificate = null;
        if (passed) {
          db.prepare('INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
            .run(`ev-${crypto.randomBytes(4).toString('hex')}`, user.sub, quiz.course_id, 'quiz_pass', now, JSON.stringify({ scorePct }));
          const enr = db.prepare('SELECT * FROM enrollments WHERE user_id = ? AND course_id = ?').get(user.sub, quiz.course_id);
          if (enr) {
            const lessons = db.prepare('SELECT id FROM lessons WHERE course_id = ?').all(quiz.course_id);
            const done = db.prepare('SELECT lesson_id FROM progress WHERE enrollment_id = ? AND completed = 1').all(enr.id).map((p) => p.lesson_id);
            const allDone = lessons.length > 0 && lessons.every((l) => done.includes(l.id));
            if (allDone) {
              db.prepare("UPDATE enrollments SET status = 'COMPLETED', completed_at = ? WHERE id = ?").run(now, enr.id);
              const existingCert = db.prepare('SELECT * FROM certificates WHERE user_id = ? AND course_id = ?').get(user.sub, quiz.course_id);
              if (existingCert) {
                certificate = existingCert;
              } else {
                const cid = `cert-${crypto.randomBytes(4).toString('hex')}`;
                const code = `LP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
                db.prepare('INSERT INTO certificates (id, user_id, course_id, code, issued_at) VALUES (?, ?, ?, ?, ?)')
                  .run(cid, user.sub, quiz.course_id, code, now);
                certificate = db.prepare('SELECT * FROM certificates WHERE id = ?').get(cid);
              }
            }
          }
        }
        return sendJson(res, 201, { attemptId: aid, scorePct, passed, certificate });
      }

      if (req.method === 'GET' && pathname === '/certificates/me') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const rows = db
          .prepare('SELECT c.id, c.code, c.issued_at AS issuedAt, co.id AS courseId, co.title AS courseTitle, co.level FROM certificates c JOIN courses co ON co.id = c.course_id WHERE c.user_id = ? ORDER BY c.issued_at DESC')
          .all(user.sub);
        return sendJson(res, 200, rows);
      }

      // Interactions & ETL
      if (req.method === 'POST' && pathname === '/interactions') {
        if (!user) return sendJson(res, 401, { error: 'Unauthorized' });
        const body = await readBody(req);
        const now = new Date().toISOString();
        db.prepare('INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
          .run(`ev-${crypto.randomBytes(4).toString('hex')}`, user.sub, body.courseId, body.event, now, JSON.stringify(body.meta || {}));
        return sendJson(res, 201, { ok: true });
      }

      if (req.method === 'POST' && pathname === '/interactions/sync-reco') {
        const result = await syncRecommender(db, recoUrl);
        return sendJson(res, 200, result);
      }

      // Proxy recommendation routes
      if (req.method === 'GET' && pathname === '/reco/user') {
        const uid = url.searchParams.get('user_id') || (user?.sub ?? 'user-stu-1');
        const k = url.searchParams.get('k') || '4';
        const r = await fetch(`${recoUrl}/recommend/user?user_id=${encodeURIComponent(uid)}&k=${k}`);
        return sendJson(res, r.status, await r.json());
      }

      if (req.method === 'GET' && pathname === '/reco/similar') {
        const cid = url.searchParams.get('course_id') || '';
        const k = url.searchParams.get('k') || '4';
        const r = await fetch(`${recoUrl}/recommend/similar?course_id=${encodeURIComponent(cid)}&k=${k}`);
        return sendJson(res, r.status, await r.json());
      }

      if (req.method === 'POST' && pathname === '/reco/skillgap') {
        const body = await readBody(req);
        const r = await fetch(`${recoUrl}/recommend/skillgap`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        return sendJson(res, r.status, await r.json());
      }

      // Analytics KPIs
      if (req.method === 'GET' && pathname === '/analytics/kpis') {
        const views = db.prepare("SELECT COUNT(*) AS c FROM interactions WHERE event = 'view'").get().c;
        const recoClicks = db.prepare("SELECT COUNT(*) AS c FROM interactions WHERE event = 'reco_click'").get().c;
        const enrolls = db.prepare('SELECT COUNT(*) AS c FROM enrollments').get().c;
        const completedEnrolls = db.prepare("SELECT COUNT(*) AS c FROM enrollments WHERE status = 'COMPLETED'").get().c;
        const totalProg = db.prepare('SELECT COUNT(*) AS c FROM progress').get().c;
        const doneProg = db.prepare('SELECT COUNT(*) AS c FROM progress WHERE completed = 1').get().c;
        const attempts = db.prepare('SELECT COUNT(*) AS c FROM quiz_attempts').get().c;
        const passed = db.prepare('SELECT COUNT(*) AS c FROM quiz_attempts WHERE passed = 1').get().c;
        const totalEvents = db.prepare('SELECT COUNT(*) AS c FROM interactions').get().c;

        return sendJson(res, 200, {
          views,
          enrolls,
          completedEnrollments: completedEnrolls,
          totalInteractions: totalEvents,
          enrollConversionPct: views ? Number(((enrolls / views) * 100).toFixed(2)) : 0,
          lessonCompletionPct: totalProg ? Number(((doneProg / totalProg) * 100).toFixed(2)) : 0,
          quizPassRatePct: attempts ? Number(((passed / attempts) * 100).toFixed(2)) : 0,
          recommendationCtrPct: views ? Number(((recoClicks / views) * 100).toFixed(2)) : 0,
        });
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  });

  server.db = db;
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3001);
  const server = createAppServer();
  server.listen(port, '127.0.0.1', async () => {
    console.log(`LMS local API & Web UI listening on http://127.0.0.1:${port}`);
    try {
      const synced = await syncRecommender(server.db);
      console.log('Synced recommender:', synced);
    } catch {
      console.log('Note: Start Python recommender on port 8000 (`python local-runner/reco_service.py`) for live recommendations.');
    }
  });
}
