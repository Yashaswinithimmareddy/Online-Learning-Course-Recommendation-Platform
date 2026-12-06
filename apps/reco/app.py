from typing import Any
from fastapi import FastAPI
from pydantic import BaseModel
from engine import HybridRecommender

app = FastAPI(title="LMS Hybrid Course Recommender", version="1.0.0")
engine = HybridRecommender()


class LoadPayload(BaseModel):
    courses: list[dict[str, Any]]
    events: list[dict[str, Any]] = []


class SkillGapPayload(BaseModel):
    user_skills: list[str]
    target_skills: list[str]
    k: int = 12


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "coursesLoaded": len(engine.courses),
        "eventsLoaded": len(engine.events),
    }


@app.post("/_load")
def load(payload: LoadPayload) -> dict[str, Any]:
    return engine.load(payload.courses, payload.events)


@app.get("/recommend/user")
def recommend_user(user_id: str, k: int = 12) -> dict[str, Any]:
    items = engine.recommend_user(user_id, k=k)
    return {"user_id": user_id, "items": [i["id"] for i in items], "details": items}


@app.get("/recommend/similar")
def recommend_similar(course_id: str, k: int = 12) -> dict[str, Any]:
    items = engine.recommend_similar(course_id, k=k)
    return {"course_id": course_id, "items": [i["id"] for i in items], "details": items}


@app.post("/recommend/skillgap")
def skill_gap(payload: SkillGapPayload) -> dict[str, Any]:
    res = engine.recommend_skillgap(payload.user_skills, payload.target_skills, k=payload.k)
    return {
        "missingSkills": res["missingSkills"],
        "items": [i["id"] for i in res["items"]],
        "details": res["items"],
    }
