import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createAppServer, exportEtlFiles } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUTPUTS_DIR = path.join(ROOT, 'outputs');
const CERTS_DIR = path.join(OUTPUTS_DIR, 'certificates');

const logs = [];
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  logs.push(line);
  console.log(line);
}

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function api(baseUrl, route, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

function renderCertificateHtml(cert, userName, courseTitle) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Certificate ${cert.code}</title></head>
<body style="font-family:system-ui,sans-serif;background:#f8fafc;padding:40px;">
  <div style="max-width:720px;margin:auto;background:#fff;border:6px solid #4f46e5;border-radius:16px;padding:48px;text-align:center;">
    <div style="color:#4f46e5;font-weight:700;letter-spacing:2px;font-size:13px;">LEARNPULSE LMS • VERIFIED CERTIFICATE</div>
    <h1 style="font-size:32px;margin:18px 0 8px;">Certificate of Completion</h1>
    <p style="color:#475569;">This certifies that</p>
    <h2 style="font-size:26px;color:#0f172a;margin:8px 0;">${userName}</h2>
    <p style="color:#475569;">has successfully completed all lessons and passed the assessment for</p>
    <h3 style="font-size:22px;color:#4f46e5;margin:12px 0;">${courseTitle}</h3>
    <div style="margin-top:28px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:13px;color:#64748b;">
      Credential ID: <strong>${cert.code}</strong> • Issued: ${cert.issued_at}
    </div>
  </div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(CERTS_DIR, { recursive: true });

  const dbPath = path.join(DATA_DIR, 'lms.db');
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

  const recoPort = 8011;
  const apiPort = 3011;
  const recoUrl = `http://127.0.0.1:${recoPort}`;
  const apiUrl = `http://127.0.0.1:${apiPort}`;

  log('Starting Python scikit-learn Recommender service...');
  const recoProc = spawn('python', [path.join(__dirname, 'reco_service.py')], {
    env: { ...process.env, RECO_PORT: String(recoPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const server = createAppServer({ dbPath, recoUrl });
  await new Promise((resolve) => server.listen(apiPort, '127.0.0.1', resolve));

  try {
    const recoHealth = await waitForHealth(`${recoUrl}/health`);
    const apiHealth = await waitForHealth(`${apiUrl}/health`);
    log(`Services ready -> API: ${apiHealth.status}, Reco: ${recoHealth.status} (${recoHealth.engine})`);

    const snapshots = {};

    // 1. Auth: Register a new student & login as existing student + instructor
    const regRes = await api(apiUrl, '/auth/register', {
      method: 'POST',
      body: { email: 'priya.sharma@learnpulse.dev', password: 'password123', name: 'Priya Sharma' },
    });
    assert.equal(regRes.status, 201);
    const priyaToken = regRes.data.token;
    const priyaUser = regRes.data.user;
    snapshots.authRegister = { status: regRes.status, user: priyaUser };
    log(`Registered student ${priyaUser.email} (${priyaUser.id})`);

    const instLogin = await api(apiUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'instructor@learnpulse.dev', password: 'instructor123' },
    });
    assert.equal(instLogin.status, 200);
    const instToken = instLogin.data.token;

    const stuLogin = await api(apiUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'asha@learnpulse.dev', password: 'student123' },
    });
    assert.equal(stuLogin.status, 200);
    const ashaToken = stuLogin.data.token;
    snapshots.authLogin = { status: stuLogin.status, user: stuLogin.data.user };

    // 2. Instructor creates a new course + lesson (Step 3 & 4)
    const createdCourse = await api(apiUrl, '/courses', {
      method: 'POST',
      token: instToken,
      body: {
        title: 'Vector Search & Retrieval-Augmented Generation',
        subtitle: 'Embeddings, semantic indexing, and hybrid ranking',
        desc: 'Combine dense embeddings with lexical TF-IDF and Meilisearch filters for production RAG.',
        level: 'ADVANCED',
        skills: ['Python', 'Search', 'TF-IDF', 'FastAPI'],
        tags: ['rag', 'search', 'embeddings', 'python'],
      },
    });
    assert.equal(createdCourse.status, 201);
    const newLesson = await api(apiUrl, `/courses/${createdCourse.data.id}/lessons`, {
      method: 'POST',
      token: instToken,
      body: {
        title: 'Hybrid Lexical + Vector Retrieval',
        contentMd: '# Hybrid Retrieval\nCombine BM25/TF-IDF with dense embeddings.',
        order: 1,
        durationS: 360,
      },
    });
    assert.equal(newLesson.status, 201);
    snapshots.courseCreated = createdCourse.data;
    log(`Instructor created course ${createdCourse.data.id} with 1 new lesson`);

    // 3. Catalog & Typo-tolerant Search (Step 4)
    const catalog = await api(apiUrl, '/courses');
    assert.equal(catalog.status, 200);
    assert.ok(catalog.data.length >= 9);

    const searchTypo = await api(apiUrl, '/search/courses?q=pythn&level=BEGINNER');
    assert.equal(searchTypo.status, 200);
    assert.ok(searchTypo.data.hits.length >= 1, 'Typo-tolerant search for "pythn" should match Python courses');

    const searchSkill = await api(apiUrl, '/search/courses?skill=FastAPI');
    assert.equal(searchSkill.status, 200);
    assert.ok(searchSkill.data.hits.length >= 2);
    snapshots.searchTypo = { query: 'pythn', level: 'BEGINNER', hitCount: searchTypo.data.total, titles: searchTypo.data.hits.map((h) => h.title) };
    snapshots.searchBySkill = { skill: 'FastAPI', hitCount: searchSkill.data.total, titles: searchSkill.data.hits.map((h) => h.title) };
    log(`Search verified: typo query "pythn" -> ${searchTypo.data.total} hits; skill "FastAPI" -> ${searchSkill.data.total} hits`);

    // 4. Sync ETL -> Recommender (Step 5 & 6)
    const syncRes = await api(apiUrl, '/interactions/sync-reco', { method: 'POST', token: instToken });
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.data.ok, true);
    log(`Synced recommender via ETL: ${syncRes.data.courses} courses, ${syncRes.data.events} events`);

    // 5. Recommendations across 3 slots (Step 5 & 9)
    const recoUserAsha = await api(apiUrl, '/reco/user?user_id=user-stu-1&k=4');
    const recoColdPriya = await api(apiUrl, `/reco/user?user_id=${priyaUser.id}&k=4`);
    const recoSimilar = await api(apiUrl, '/reco/similar?course_id=course-py-etl&k=4');
    const recoSkillGap = await api(apiUrl, '/reco/skillgap', {
      method: 'POST',
      body: {
        user_skills: ['Python', 'SQL'],
        target_skills: ['Python', 'SQL', 'Scikit-Learn', 'FastAPI', 'Docker'],
        k: 4,
      },
    });
    assert.ok(recoUserAsha.data.items.length > 0);
    assert.ok(recoColdPriya.data.items.length > 0);
    assert.ok(recoSimilar.data.items.includes('course-ml-sklearn'));
    assert.ok(recoSkillGap.data.missingSkills.includes('Docker'));
    log(`Recommendations verified: Asha=${recoUserAsha.data.items.join(',')}; Similar(py-etl)=${recoSimilar.data.items[0]}`);

    // 6. Wishlist, Enroll, Lesson Progress (90%+), Quiz Attempt -> Certificate (Step 7 & 8)
    const wish = await api(apiUrl, '/courses/course-ml-sklearn/wishlist', { method: 'POST', token: ashaToken });
    assert.equal(wish.data.wishlisted, true);

    await api(apiUrl, '/interactions', {
      method: 'POST',
      token: ashaToken,
      body: { courseId: 'course-ml-sklearn', event: 'reco_click', meta: { slot: 'home_for_you' } },
    });

    const enrollRes = await api(apiUrl, '/enrollments', {
      method: 'POST',
      token: ashaToken,
      body: { courseId: 'course-ml-sklearn' },
    });
    assert.equal(enrollRes.status, 201);
    const enrollmentId = enrollRes.data.id;

    const mlCourse = await api(apiUrl, '/courses/course-ml-sklearn');
    for (const lesson of mlCourse.data.lessons) {
      const prog = await api(apiUrl, '/progress', {
        method: 'POST',
        token: ashaToken,
        body: {
          enrollmentId,
          lessonId: lesson.id,
          secondsWatched: Math.ceil(lesson.durationS * 0.95),
        },
      });
      assert.equal(prog.status, 200);
      assert.equal(prog.data.completed, true);
    }

    const quizId = mlCourse.data.quizzes[0].id;
    const quizAttempt = await api(apiUrl, `/quizzes/${quizId}/attempt`, {
      method: 'POST',
      token: ashaToken,
      body: { answers: [0, 0] },
    });
    assert.equal(quizAttempt.status, 201);
    assert.equal(quizAttempt.data.passed, true);
    assert.equal(quizAttempt.data.scorePct, 100);
    assert.ok(quizAttempt.data.certificate, 'Certificate must be issued when all lessons complete and quiz passes');

    const cert = quizAttempt.data.certificate;
    fs.writeFileSync(path.join(CERTS_DIR, `${cert.code}.json`), JSON.stringify(cert, null, 2));
    fs.writeFileSync(
      path.join(CERTS_DIR, `${cert.code}.html`),
      renderCertificateHtml(cert, stuLogin.data.user.name, mlCourse.data.title),
    );
    snapshots.enrollmentAndCertificate = {
      enrollmentId,
      quizScorePct: quizAttempt.data.scorePct,
      certificate: cert,
    };
    log(`Completed course-ml-sklearn, passed quiz 100%, issued certificate ${cert.code}`);

    // 7. Rating & Analytics KPIs + Final ETL export (Step 6 & 10)
    const ratingRes = await api(apiUrl, '/courses/course-ml-sklearn/ratings', {
      method: 'POST',
      token: ashaToken,
      body: { stars: 5, comment: 'Excellent TF-IDF and co-occurrence breakdown!' },
    });
    assert.equal(ratingRes.status, 201);

    const kpis = await api(apiUrl, '/analytics/kpis');
    assert.equal(kpis.status, 200);
    assert.ok(kpis.data.enrolls >= 5);
    assert.ok(kpis.data.quizPassRatePct === 100);

    const finalSync = await api(apiUrl, '/interactions/sync-reco', { method: 'POST', token: instToken });
    const etlSnapshot = exportEtlFiles(server.db, DATA_DIR);
    log(`Final ETL export: ${etlSnapshot.courses.length} courses -> data/courses_catalog.json, ${etlSnapshot.events.length} events -> data/interactions_export.csv`);

    // Write all captured output artifacts
    const recoSnapshot = {
      generatedAt: new Date().toISOString(),
      syncStatus: finalSync.data,
      homeForYou_Asha: recoUserAsha.data,
      coldStart_Priya: recoColdPriya.data,
      similarCourses_PythonETL: recoSimilar.data,
      skillGap_DataToMLOps: recoSkillGap.data,
    };

    const report = {
      status: 'PASSED',
      executedAt: new Date().toISOString(),
      checks: [
        'Auth register, login, JWT verification & role guard',
        'Instructor course & lesson creation',
        'Typo-tolerant & faceted course search',
        'ETL export (JSON + CSV) & scikit-learn recommender /_load',
        'Hybrid recommendations: /recommend/user, /recommend/similar, /recommend/skillgap',
        'Wishlist, enrollment, 90%+ lesson progress completion',
        'Quiz grading (100%) & automatic certificate generation',
        'Course rating & Analytics KPIs',
      ],
      metrics: {
        totalCourses: etlSnapshot.courses.length,
        totalInteractions: etlSnapshot.events.length,
        issuedCertificateCode: cert.code,
        kpis: kpis.data,
      },
    };

    fs.writeFileSync(path.join(OUTPUTS_DIR, 'api_responses.json'), JSON.stringify(snapshots, null, 2));
    fs.writeFileSync(path.join(OUTPUTS_DIR, 'recommendations_snapshot.json'), JSON.stringify(recoSnapshot, null, 2));
    fs.writeFileSync(path.join(OUTPUTS_DIR, 'analytics_kpis.json'), JSON.stringify(kpis.data, null, 2));
    fs.writeFileSync(path.join(OUTPUTS_DIR, 'e2e_verification_report.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(OUTPUTS_DIR, 'execution_log.txt'), logs.join('\n') + '\n');

    log('All E2E assertions passed and all artifacts saved to data/ and outputs/.');
  } finally {
    server.close();
    recoProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('E2E failed:', err);
  process.exit(1);
});
