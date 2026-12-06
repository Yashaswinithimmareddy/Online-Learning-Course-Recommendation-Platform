import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "apps" / "reco"))
sys.path.insert(0, str(ROOT / "local-runner"))

from test_reco import test_similar_and_user_recommendations, test_skillgap_recommendations  # noqa: E402,F401
from reco_service import app  # noqa: E402


def test_flask_endpoints():
    client = app.test_client()
    res = client.post(
        "/_load",
        json={
            "courses": [
                {
                    "id": "c1",
                    "title": "Python & FastAPI Microservices",
                    "desc": "Build Python APIs with FastAPI and Docker.",
                    "level": "INTERMEDIATE",
                    "tags": ["python", "fastapi"],
                    "skills": ["Python", "FastAPI", "Docker"],
                },
                {
                    "id": "c2",
                    "title": "Applied Machine Learning",
                    "desc": "Train TF-IDF and scikit-learn models in Python.",
                    "level": "INTERMEDIATE",
                    "tags": ["ml", "python"],
                    "skills": ["Python", "Scikit-Learn", "Machine Learning"],
                },
                {
                    "id": "c3",
                    "title": "Next.js & Tailwind UI Systems",
                    "desc": "Build modern React interfaces with Next.js.",
                    "level": "BEGINNER",
                    "tags": ["nextjs", "react"],
                    "skills": ["Next.js", "React", "TypeScript"],
                },
            ],
            "events": [
                {"user_id": "u1", "course_id": "c1", "event": "enroll"},
                {"user_id": "u2", "course_id": "c1", "event": "enroll"},
                {"user_id": "u2", "course_id": "c2", "event": "enroll"},
            ],
        },
    )
    assert res.status_code == 200
    assert res.get_json()["courses"] == 3

    sim = client.get("/recommend/similar?course_id=c1&k=2").get_json()
    assert sim["items"][0] == "c2"

    user_rec = client.get("/recommend/user?user_id=u1&k=2").get_json()
    assert "c2" in user_rec["items"]

    gap = client.post(
        "/recommend/skillgap",
        json={
            "user_skills": ["Python"],
            "target_skills": ["Python", "FastAPI", "Docker", "React"],
            "k": 3,
        },
    ).get_json()
    assert set(gap["missingSkills"]) == {"FastAPI", "Docker", "React"}
    assert "c1" in gap["items"]
    assert "c3" in gap["items"]
