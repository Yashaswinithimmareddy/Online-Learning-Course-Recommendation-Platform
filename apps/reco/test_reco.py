from engine import HybridRecommender


SAMPLE_COURSES = [
    {
        "id": "c1",
        "title": "Python for Data Engineering",
        "desc": "Build ETL pipelines with Python, pandas, and SQL.",
        "level": "BEGINNER",
        "tags": ["python", "etl", "data"],
        "skills": ["Python", "SQL", "Pandas"],
    },
    {
        "id": "c2",
        "title": "Machine Learning with Scikit-Learn",
        "desc": "Supervised and unsupervised ML models, TF-IDF, and evaluation in Python.",
        "level": "INTERMEDIATE",
        "tags": ["ml", "python", "sklearn"],
        "skills": ["Python", "Scikit-Learn", "Machine Learning"],
    },
    {
        "id": "c3",
        "title": "Full-Stack TypeScript with NestJS & Next.js",
        "desc": "Production REST APIs with NestJS, Prisma, PostgreSQL, and Next.js frontend.",
        "level": "INTERMEDIATE",
        "tags": ["typescript", "nestjs", "nextjs"],
        "skills": ["TypeScript", "NestJS", "Next.js", "PostgreSQL"],
    },
    {
        "id": "c4",
        "title": "Docker & Kubernetes for Backend Engineers",
        "desc": "Containerize microservices and orchestrate deployments.",
        "level": "ADVANCED",
        "tags": ["docker", "kubernetes", "devops"],
        "skills": ["Docker", "Kubernetes", "CI/CD"],
    },
]

SAMPLE_EVENTS = [
    {"user_id": "u1", "course_id": "c1", "event": "enroll"},
    {"user_id": "u1", "course_id": "c2", "event": "view"},
    {"user_id": "u2", "course_id": "c1", "event": "enroll"},
    {"user_id": "u2", "course_id": "c2", "event": "enroll"},
    {"user_id": "u3", "course_id": "c3", "event": "enroll"},
]


def test_similar_and_user_recommendations():
    rec = HybridRecommender()
    status = rec.load(SAMPLE_COURSES, SAMPLE_EVENTS)
    assert status == {"ok": True, "courses": 4, "events": 5}

    sim = rec.recommend_similar("c1", k=2)
    assert len(sim) == 2
    assert sim[0]["id"] == "c2"

    u1_recs = rec.recommend_user("u1", k=2)
    assert all(item["id"] not in {"c1", "c2"} for item in u1_recs)

    cold_recs = rec.recommend_user("cold_user", k=2)
    assert len(cold_recs) == 2
    assert cold_recs[0]["reason"] == "popular_cold_start"


def test_skillgap_recommendations():
    rec = HybridRecommender()
    rec.load(SAMPLE_COURSES, SAMPLE_EVENTS)
    gap = rec.recommend_skillgap(
        user_skills=["Python", "SQL"],
        target_skills=["Python", "SQL", "Scikit-Learn", "Docker"],
        k=3,
    )
    assert set(gap["missingSkills"]) == {"Scikit-Learn", "Docker"}
    ids = [item["id"] for item in gap["items"]]
    assert "c2" in ids
    assert "c4" in ids
