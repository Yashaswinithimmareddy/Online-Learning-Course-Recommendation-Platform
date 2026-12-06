import os
import sys
from pathlib import Path
from flask import Flask, jsonify, request
from flask_cors import CORS

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "apps" / "reco"))

from engine import HybridRecommender  # noqa: E402

app = Flask(__name__)
CORS(app)
engine = HybridRecommender()


@app.get("/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "engine": "sklearn-tfidf-hybrid",
            "coursesLoaded": len(engine.courses),
            "eventsLoaded": len(engine.events),
        }
    )


@app.post("/_load")
def load():
    payload = request.get_json(force=True) or {}
    courses = payload.get("courses", [])
    events = payload.get("events", [])
    return jsonify(engine.load(courses, events))


@app.get("/recommend/user")
def recommend_user():
    user_id = request.args.get("user_id", "")
    k = int(request.args.get("k", 12))
    items = engine.recommend_user(user_id, k=k)
    return jsonify({"user_id": user_id, "items": [i["id"] for i in items], "details": items})


@app.get("/recommend/similar")
def recommend_similar():
    course_id = request.args.get("course_id", "")
    k = int(request.args.get("k", 12))
    items = engine.recommend_similar(course_id, k=k)
    return jsonify({"course_id": course_id, "items": [i["id"] for i in items], "details": items})


@app.post("/recommend/skillgap")
def recommend_skillgap():
    payload = request.get_json(force=True) or {}
    user_skills = payload.get("user_skills", [])
    target_skills = payload.get("target_skills", [])
    k = int(payload.get("k", 12))
    res = engine.recommend_skillgap(user_skills, target_skills, k=k)
    return jsonify(
        {
            "missingSkills": res["missingSkills"],
            "items": [i["id"] for i in res["items"]],
            "details": res["items"],
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("RECO_PORT", "8000"))
    app.run(host="127.0.0.1", port=port, debug=False)
