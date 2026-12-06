import crypto from 'node:crypto';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  return derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf);
}

export const SEED_COURSES = [
  {
    id: 'course-py-etl',
    title: 'Python for Data Engineering & ETL Pipelines',
    subtitle: 'Build production batch and incremental ETL workflows',
    desc: 'Master Python, pandas, SQLAlchemy, and data validation to build fault-tolerant ETL pipelines and analytical warehouses.',
    level: 'BEGINNER',
    skills: ['Python', 'SQL', 'Pandas', 'ETL'],
    tags: ['python', 'etl', 'data-engineering', 'pipelines'],
    lessons: [
      { title: 'Designing Idempotent ETL Pipelines', durationS: 420, contentMd: '# Idempotent ETL\nLearn partitioning, backfills, and schema contracts.' },
      { title: 'Transforming DataFrames with Pandas', durationS: 540, contentMd: '# Pandas Vectorization\nReplace slow loops with vectorized joins and aggregations.' },
      { title: 'Loading Warehouses & Exporting Parquet/CSV', durationS: 480, contentMd: '# Warehouse Loads\nUpserts, staging tables, and batch checkpoints.' },
    ],
    quiz: {
      id: 'quiz-py-etl',
      title: 'Data Engineering Fundamentals Check',
      passPct: 70,
      items: [
        { q: 'Why should ETL jobs be idempotent?', options: ['To allow safe retries without duplicates', 'To disable SQL indexes', 'To bypass schema validation'], answerIndex: 0 },
        { q: 'Which pandas operation avoids Python row-by-row loops?', options: ['iterrows()', 'Vectorized column operations', 'sleep()'], answerIndex: 1 },
      ],
    },
  },
  {
    id: 'course-ml-sklearn',
    title: 'Applied Machine Learning & Recommender Systems',
    subtitle: 'TF-IDF, cosine similarity, collaborative filtering & evaluation',
    desc: 'Build hybrid recommendation engines using Python, scikit-learn, TF-IDF vectorization, item-item co-occurrence, and precision@k metrics.',
    level: 'INTERMEDIATE',
    skills: ['Python', 'Scikit-Learn', 'Machine Learning', 'TF-IDF'],
    tags: ['ml', 'recommender', 'sklearn', 'nlp'],
    lessons: [
      { title: 'TF-IDF & Cosine Similarity for Content Retrieval', durationS: 510, contentMd: '# Content Similarity\nRepresent course metadata as sparse n-gram vectors.' },
      { title: 'Item-Item Co-Occurrence & Hybrid Ranking', durationS: 600, contentMd: '# Hybrid Ranking\nCombine behavioral co-occurrence with content relevance and diversity.' },
    ],
    quiz: {
      id: 'quiz-ml-sklearn',
      title: 'Recommender Systems Quiz',
      passPct: 70,
      items: [
        { q: 'What problem does content-based TF-IDF solve for new courses?', options: ['Item cold-start', 'SQL deadlocks', 'CSS layout shifts'], answerIndex: 0 },
        { q: 'Which similarity metric compares TF-IDF vectors by angle?', options: ['Cosine similarity', 'Levenshtein distance', 'Hamming weight'], answerIndex: 0 },
      ],
    },
  },
  {
    id: 'course-nestjs-api',
    title: 'Production REST APIs with NestJS, Prisma & PostgreSQL',
    subtitle: 'Modular backend architecture, JWT auth, and DTO validation',
    desc: 'Architect clean NestJS microservices with Prisma ORM, PostgreSQL migrations, JWT role guards, and automated Jest tests.',
    level: 'INTERMEDIATE',
    skills: ['TypeScript', 'NestJS', 'Prisma', 'PostgreSQL'],
    tags: ['nestjs', 'typescript', 'backend', 'api'],
    lessons: [
      { title: 'NestJS Modules, Controllers & DI', durationS: 450, contentMd: '# NestJS Architecture\nDependency injection and clean domain boundaries.' },
      { title: 'JWT Auth, Role Guards & class-validator DTOs', durationS: 520, contentMd: '# Security\nGuard routes by role and validate every payload.' },
      { title: 'Prisma Schemas, Relations & Indexes', durationS: 560, contentMd: '# Prisma ORM\nModel 1:N and M:N relationships cleanly.' },
    ],
    quiz: {
      id: 'quiz-nestjs-api',
      title: 'NestJS & Prisma Mastery Check',
      passPct: 70,
      items: [
        { q: 'Which NestJS feature enforces request payload shapes?', options: ['ValidationPipe with DTOs', 'Helmet headers', 'Cookie parser'], answerIndex: 0 },
        { q: 'What does @UseGuards(JwtAuthGuard) protect?', options: ['Authenticated routes', 'Static CSS files', 'Docker volumes'], answerIndex: 0 },
      ],
    },
  },
  {
    id: 'course-nextjs-ui',
    title: 'Modern Full-Stack UI with Next.js App Router & Tailwind',
    subtitle: 'Responsive dashboards, video players, and E2E testing',
    desc: 'Create fast React applications using Next.js App Router, Tailwind CSS, interactive state management, and Playwright end-to-end tests.',
    level: 'BEGINNER',
    skills: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS'],
    tags: ['nextjs', 'react', 'frontend', 'tailwind'],
    lessons: [
      { title: 'App Router Layouts & Client Components', durationS: 390, contentMd: '# App Router\nCompose shared navigation and dynamic route segments.' },
      { title: 'Interactive Learning Players & Progress Bars', durationS: 480, contentMd: '# Player UX\nTrack watch time and trigger completion quizzes.' },
    ],
    quiz: {
      id: 'quiz-nextjs-ui',
      title: 'Next.js Frontend Quiz',
      passPct: 70,
      items: [
        { q: 'Which file defines a dynamic route segment in Next.js App Router?', options: ['[id]/page.tsx', 'route.css', 'next.env'], answerIndex: 0 },
        { q: 'Which tool runs browser end-to-end tests in our stack?', options: ['Playwright', 'Prettier', 'PostCSS'], answerIndex: 0 },
      ],
    },
  },
  {
    id: 'course-fastapi-ml',
    title: 'High-Speed ML Microservices with FastAPI & Pydantic',
    subtitle: 'Serve scikit-learn models behind typed REST endpoints',
    desc: 'Package Python ML pipelines into FastAPI services with Pydantic validation, health probes, and hot-reload model endpoints.',
    level: 'INTERMEDIATE',
    skills: ['Python', 'FastAPI', 'Docker', 'REST APIs'],
    tags: ['fastapi', 'python', 'microservices', 'mlops'],
    lessons: [
      { title: 'Typed Contracts with Pydantic BaseModel', durationS: 400, contentMd: '# Pydantic\nValidate request schemas automatically.' },
      { title: 'Batch Reload & Low-Latency Inference', durationS: 470, contentMd: '# Inference\nPrecompute sparse matrices during /_load.' },
    ],
    quiz: {
      id: 'quiz-fastapi-ml',
      title: 'FastAPI Microservices Quiz',
      passPct: 70,
      items: [
        { q: 'Which library validates FastAPI request bodies?', options: ['Pydantic', 'Matplotlib', 'Seaborn'], answerIndex: 0 },
        { q: 'Why precompute TF-IDF matrices on /_load?', options: ['Fast query-time similarity', 'Skip Python imports', 'Avoid JSON'], answerIndex: 0 },
      ],
    },
  },
  {
    id: 'course-search-meili',
    title: 'Instant Search & Filtering with Meilisearch & Redis',
    subtitle: 'Typo-tolerant indexing, facets, and low-latency caching',
    desc: 'Design sub-50ms course discovery with Meilisearch filterable attributes, index sync hooks, and Redis caching queues.',
    level: 'INTERMEDIATE',
    skills: ['Meilisearch', 'Redis', 'Search', 'Node.js'],
    tags: ['search', 'meilisearch', 'redis', 'caching'],
    lessons: [
      { title: 'Configuring Filterable & Searchable Attributes', durationS: 410, contentMd: '# Search Indexing\nKeep documents synced on course create and update.' },
      { title: 'Typo Tolerance & Faceted Discovery', durationS: 440, contentMd: '# Discovery\nFilter by level, skills, and minimum rating.' },
    ],
    quiz: {
      id: 'quiz-search-meili',
      title: 'Search & Caching Quiz',
      passPct: 70,
      items: [
        { q: 'When should courses be synced to the search index?', options: ['On create, update, and rating change', 'Once per year', 'Never'], answerIndex: 0 },
        { q: 'What is Redis commonly used for in an LMS?', options: ['Sessions, caching, and job queues', 'Storing 4K video binaries', 'Rendering SVG'], answerIndex: 0 },
      ],
    },
  },
  {
    id: 'course-docker-k8s',
    title: 'Docker Compose & Production Deployment for Microservices',
    subtitle: 'Multi-container orchestration for Web, API, DB, Redis & ML',
    desc: 'Containerize full-stack polyglot systems with multi-stage Dockerfiles, healthchecks, service dependencies, and observability.',
    level: 'ADVANCED',
    skills: ['Docker', 'CI/CD', 'Kubernetes', 'Observability'],
    tags: ['docker', 'devops', 'containers', 'deployment'],
    lessons: [
      { title: 'Multi-Service Docker Compose Networking', durationS: 500, contentMd: '# Compose\nWire Postgres, Redis, Meilisearch, NestJS, FastAPI, and Next.js.' },
      { title: 'Healthchecks, Logs & KPI Monitoring', durationS: 530, contentMd: '# Hardening\nTrack conversion, completion, and CTR metrics.' },
    ],
    quiz: {
      id: 'quiz-docker-k8s',
      title: 'Containers & Hardening Quiz',
      passPct: 70,
      items: [
        { q: 'How do services in docker-compose address Postgres?', options: ['By service hostname (e.g. db:5432)', 'By browser URL', 'Via CSS'], answerIndex: 0 },
        { q: 'Why run multi-stage Docker builds?', options: ['Smaller, more secure runtime images', 'Disable networking', 'Skip tests'], answerIndex: 0 },
      ],
    },
  },
  {
    id: 'course-sql-analytics',
    title: 'PostgreSQL Performance & Product Analytics Engineering',
    subtitle: 'Indexes, funnel queries, and retention KPIs',
    desc: 'Write analytical SQL queries for LMS conversion funnels, cohort retention, and query optimization with composite indexes.',
    level: 'ADVANCED',
    skills: ['PostgreSQL', 'SQL', 'Analytics'],
    tags: ['postgres', 'sql', 'analytics', 'kpi'],
    lessons: [
      { title: 'Composite Indexes for Event Tables', durationS: 460, contentMd: '# Indexing\nSpeed up user_id + timestamp queries.' },
      { title: 'Funnel & CTR KPI Queries', durationS: 510, contentMd: '# KPIs\nMeasure view-to-enroll and recommendation CTR.' },
    ],
    quiz: {
      id: 'quiz-sql-analytics',
      title: 'PostgreSQL Analytics Quiz',
      passPct: 70,
      items: [
        { q: 'Which index helps filter interactions by user and time?', options: ['Composite index on (userId, ts)', 'Random hash', 'No index'], answerIndex: 0 },
        { q: 'How is enroll conversion rate defined?', options: ['Enrollments / Course Views', 'Ratings / Lessons', 'Views / Users'], answerIndex: 0 },
      ],
    },
  },
];

export function seedDatabase(db) {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount > 0) return;

  const insertUser = db.prepare(
    'INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const now = new Date().toISOString();
  const users = [
    ['user-inst-1', 'instructor@learnpulse.dev', hashPassword('instructor123'), 'Dr. Kavya Rao', 'INSTRUCTOR', now],
    ['user-admin-1', 'admin@learnpulse.dev', hashPassword('admin123'), 'Platform Admin', 'ADMIN', now],
    ['user-stu-1', 'asha@learnpulse.dev', hashPassword('student123'), 'Asha Reddy', 'STUDENT', now],
    ['user-stu-2', 'rohan@learnpulse.dev', hashPassword('student123'), 'Rohan Mehta', 'STUDENT', now],
    ['user-stu-3', 'meera@learnpulse.dev', hashPassword('student123'), 'Meera Nair', 'STUDENT', now],
  ];
  for (const u of users) insertUser.run(...u);

  const insertSkill = db.prepare('INSERT OR IGNORE INTO skills (id, name) VALUES (?, ?)');
  const getSkill = db.prepare('SELECT id FROM skills WHERE name = ?');
  const insertCourse = db.prepare(
    'INSERT INTO courses (id, title, subtitle, desc, level, tags_json, thumb_url, author_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const linkSkill = db.prepare('INSERT OR IGNORE INTO course_skills (course_id, skill_id) VALUES (?, ?)');
  const insertLesson = db.prepare(
    'INSERT INTO lessons (id, course_id, title, video_url, content_md, sort_order, duration_s) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const insertQuiz = db.prepare(
    'INSERT INTO quizzes (id, course_id, lesson_id, title, items_json, pass_pct) VALUES (?, ?, ?, ?, ?, ?)',
  );

  for (const c of SEED_COURSES) {
    insertCourse.run(
      c.id,
      c.title,
      c.subtitle,
      c.desc,
      c.level,
      JSON.stringify(c.tags),
      '',
      'user-inst-1',
      now,
    );
    for (const s of c.skills) {
      const sid = `skill-${s.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      insertSkill.run(sid, s);
      const row = getSkill.get(s);
      linkSkill.run(c.id, row.id);
    }
    let lastLessonId = null;
    c.lessons.forEach((l, idx) => {
      const lid = `${c.id}-l${idx + 1}`;
      lastLessonId = lid;
      insertLesson.run(lid, c.id, l.title, `https://cdn.learnpulse.dev/videos/${lid}.mp4`, l.contentMd, idx + 1, l.durationS);
    });
    if (c.quiz) {
      insertQuiz.run(c.quiz.id, c.id, lastLessonId, c.quiz.title, JSON.stringify(c.quiz.items), c.quiz.passPct);
    }
  }

  // Seed realistic historical interactions, enrollments, and ratings for collaborative signals
  const insertInteraction = db.prepare(
    'INSERT INTO interactions (id, user_id, course_id, event, ts, meta_json) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertRating = db.prepare(
    'INSERT INTO ratings (id, user_id, course_id, stars, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insertEnrollment = db.prepare(
    'INSERT INTO enrollments (id, user_id, course_id, status, started_at, completed_at) VALUES (?, ?, ?, ?, ?, ?)',
  );

  const seedEvents = [
    ['user-stu-1', 'course-py-etl', 'view'],
    ['user-stu-1', 'course-py-etl', 'enroll'],
    ['user-stu-1', 'course-py-etl', 'finish_lesson'],
    ['user-stu-2', 'course-py-etl', 'view'],
    ['user-stu-2', 'course-py-etl', 'enroll'],
    ['user-stu-2', 'course-ml-sklearn', 'view'],
    ['user-stu-2', 'course-ml-sklearn', 'enroll'],
    ['user-stu-2', 'course-fastapi-ml', 'enroll'],
    ['user-stu-3', 'course-nestjs-api', 'view'],
    ['user-stu-3', 'course-nestjs-api', 'enroll'],
    ['user-stu-3', 'course-nextjs-ui', 'enroll'],
    ['user-stu-3', 'course-search-meili', 'view'],
    ['user-stu-3', 'course-docker-k8s', 'reco_click'],
  ];
  seedEvents.forEach(([uid, cid, ev], i) => {
    insertInteraction.run(`seed-ev-${i + 1}`, uid, cid, ev, now, '{}');
  });

  insertEnrollment.run('enr-seed-1', 'user-stu-1', 'course-py-etl', 'ACTIVE', now, null);
  insertEnrollment.run('enr-seed-2', 'user-stu-2', 'course-py-etl', 'COMPLETED', now, now);
  insertEnrollment.run('enr-seed-3', 'user-stu-2', 'course-ml-sklearn', 'ACTIVE', now, null);
  insertEnrollment.run('enr-seed-4', 'user-stu-3', 'course-nestjs-api', 'ACTIVE', now, null);

  insertRating.run('rat-1', 'user-stu-2', 'course-py-etl', 5, 'Crystal clear ETL patterns!', now);
  insertRating.run('rat-2', 'user-stu-2', 'course-ml-sklearn', 5, 'Great hybrid recommender walkthrough.', now);
  insertRating.run('rat-3', 'user-stu-3', 'course-nestjs-api', 4, 'Strong Prisma and JWT examples.', now);
  insertRating.run('rat-4', 'user-stu-3', 'course-nextjs-ui', 5, 'Clean App Router structure.', now);
}
