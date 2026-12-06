from __future__ import annotations

from collections import defaultdict
from typing import Any
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


EVENT_WEIGHTS = {
    "view": 1.0,
    "wishlist": 2.0,
    "start_lesson": 2.5,
    "finish_lesson": 3.5,
    "enroll": 4.0,
    "rate": 4.5,
    "quiz_pass": 5.0,
}


class HybridRecommender:
    """Hybrid TF-IDF content + co-occurrence + skill-gap course recommender."""

    def __init__(self) -> None:
        self.courses = pd.DataFrame()
        self.events = pd.DataFrame()
        self.tfidf: TfidfVectorizer | None = None
        self.matrix: Any = None
        self.id_to_idx: dict[str, int] = {}
        self.cooccurrence: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
        self.popularity: dict[str, float] = {}

    def load(self, courses: list[dict[str, Any]], events: list[dict[str, Any]]) -> dict[str, Any]:
        self.courses = pd.DataFrame(courses)
        self.events = pd.DataFrame(events) if events else pd.DataFrame(columns=["user_id", "course_id", "event", "ts"])

        if self.courses.empty:
            self.tfidf = None
            self.matrix = None
            self.id_to_idx = {}
            self.cooccurrence = defaultdict(lambda: defaultdict(float))
            self.popularity = {}
            return {"ok": True, "courses": 0, "events": 0}

        for col in ("id", "title", "desc", "tags", "skills", "level"):
            if col not in self.courses.columns:
                self.courses[col] = ""

        def normalize_list_col(val: Any) -> str:
            if isinstance(val, list):
                return " ".join(str(x) for x in val)
            return str(val or "")

        corpus = (
            self.courses["title"].fillna("")
            + " "
            + self.courses["desc"].fillna("")
            + " "
            + self.courses["tags"].apply(normalize_list_col)
            + " "
            + self.courses["skills"].apply(normalize_list_col)
        )

        self.tfidf = TfidfVectorizer(max_features=20000, ngram_range=(1, 2), stop_words="english")
        self.matrix = self.tfidf.fit_transform(corpus)
        self.id_to_idx = {cid: i for i, cid in enumerate(self.courses["id"].tolist())}

        self._build_collaborative_signals()
        return {"ok": True, "courses": len(self.courses), "events": len(self.events)}

    def _build_collaborative_signals(self) -> None:
        self.cooccurrence = defaultdict(lambda: defaultdict(float))
        self.popularity = defaultdict(float)
        if self.events.empty:
            return

        user_courses: dict[str, dict[str, float]] = defaultdict(dict)
        for _, row in self.events.iterrows():
            uid = str(row.get("user_id", ""))
            cid = str(row.get("course_id", ""))
            ev = str(row.get("event", "view"))
            if not uid or not cid:
                continue
            w = EVENT_WEIGHTS.get(ev, 1.0)
            self.popularity[cid] += w
            user_courses[uid][cid] = max(user_courses[uid].get(cid, 0.0), w)

        for _, items in user_courses.items():
            cids = list(items.keys())
            for i in range(len(cids)):
                for j in range(i + 1, len(cids)):
                    a, b = cids[i], cids[j]
                    pair_w = min(items[a], items[b])
                    self.cooccurrence[a][b] += pair_w
                    self.cooccurrence[b][a] += pair_w

    def _course_meta(self, cid: str) -> dict[str, Any]:
        ix = self.id_to_idx[cid]
        row = self.courses.iloc[ix]
        skills = row["skills"] if isinstance(row["skills"], list) else []
        return {
            "id": cid,
            "title": str(row.get("title", "")),
            "level": str(row.get("level", "")),
            "skills": skills,
        }

    def recommend_similar(self, course_id: str, k: int = 12) -> list[dict[str, Any]]:
        if self.courses.empty or course_id not in self.id_to_idx or self.matrix is None:
            return []
        ix = self.id_to_idx[course_id]
        sims = cosine_similarity(self.matrix[ix], self.matrix).ravel()
        co_scores = self.cooccurrence.get(course_id, {})
        max_co = max(co_scores.values(), default=1.0) or 1.0

        scored: list[tuple[str, float, float, float]] = []
        for idx, cid in enumerate(self.courses["id"].tolist()):
            if cid == course_id:
                continue
            content_sim = float(sims[idx])
            co_sim = float(co_scores.get(cid, 0.0)) / max_co
            hybrid = 0.7 * content_sim + 0.3 * co_sim
            scored.append((cid, hybrid, content_sim, co_sim))

        scored.sort(key=lambda x: x[1], reverse=True)
        return [
            {
                **self._course_meta(cid),
                "score": round(score, 4),
                "contentSim": round(csim, 4),
                "cooccurrenceSim": round(cosim, 4),
            }
            for cid, score, csim, cosim in scored[:k]
        ]

    def recommend_user(self, user_id: str, k: int = 12) -> list[dict[str, Any]]:
        if self.courses.empty:
            return []

        hist: list[str] = []
        if not self.events.empty:
            hist = self.events[self.events["user_id"] == user_id]["course_id"].unique().tolist()

        if not hist:
            # Cold-start: rank by weighted popularity
            all_ids = self.courses["id"].tolist()
            ranked = sorted(all_ids, key=lambda cid: self.popularity.get(cid, 0.0), reverse=True)
            return [
                {
                    **self._course_meta(cid),
                    "score": round(float(self.popularity.get(cid, 0.0)), 4),
                    "reason": "popular_cold_start",
                }
                for cid in ranked[:k]
            ]

        cand_scores: dict[str, float] = defaultdict(float)
        max_pop = max(self.popularity.values(), default=1.0) or 1.0
        for seed in hist:
            for item in self.recommend_similar(seed, k=len(self.courses)):
                cid = item["id"]
                if cid in hist:
                    continue
                pop_boost = 0.15 * (self.popularity.get(cid, 0.0) / max_pop)
                cand_scores[cid] += item["score"] + pop_boost

        ranked = sorted(cand_scores.items(), key=lambda x: x[1], reverse=True)[:k]
        return [
            {
                **self._course_meta(cid),
                "score": round(score, 4),
                "reason": "hybrid_user_history",
            }
            for cid, score in ranked
        ]

    def recommend_skillgap(
        self,
        user_skills: list[str],
        target_skills: list[str],
        k: int = 12,
    ) -> dict[str, Any]:
        if self.courses.empty:
            return {"missingSkills": [], "items": []}

        user_norm = {s.strip().lower() for s in user_skills if s.strip()}
        target_norm = {s.strip().lower() for s in target_skills if s.strip()}
        missing_norm = target_norm - user_norm
        missing_display = [s for s in target_skills if s.strip().lower() in missing_norm]

        if not missing_norm:
            return {"missingSkills": [], "items": []}

        max_pop = max(self.popularity.values(), default=1.0) or 1.0
        results: list[tuple[str, float, list[str]]] = []
        for _, row in self.courses.iterrows():
            cid = str(row["id"])
            c_skills = row["skills"] if isinstance(row["skills"], list) else []
            matched = [s for s in c_skills if s.strip().lower() in missing_norm]
            if not matched:
                continue
            coverage = len(matched) / max(len(missing_norm), 1)
            pop_score = self.popularity.get(cid, 0.0) / max_pop
            score = 0.75 * coverage + 0.25 * pop_score
            results.append((cid, score, matched))

        results.sort(key=lambda x: x[1], reverse=True)
        return {
            "missingSkills": missing_display,
            "items": [
                {
                    **self._course_meta(cid),
                    "score": round(score, 4),
                    "coversMissingSkills": matched,
                }
                for cid, score, matched in results[:k]
            ],
        }
