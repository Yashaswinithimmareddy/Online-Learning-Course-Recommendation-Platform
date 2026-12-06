'use client';
import { useEffect, useState } from 'react';
import { CourseCard, type CourseSummary } from '../components/CourseCard';

export default function HomePage() {
  const [recs, setRecs] = useState<CourseSummary[]>([]);
  const [catalog, setCatalog] = useState<CourseSummary[]>([]);

  useEffect(() => {
    fetch('/api/courses')
      .then((r) => r.json())
      .then((all: CourseSummary[]) => {
        setCatalog(all);
        fetch('/api/reco/user?user_id=student-1&k=4')
          .then((r) => r.json())
          .then((j) => {
            const ids: string[] = j.items || [];
            const matched = ids
              .map((id) => all.find((c) => c.id === id))
              .filter(Boolean) as CourseSummary[];
            setRecs(matched.length ? matched : all.slice(0, 4));
          })
          .catch(() => setRecs(all.slice(0, 4)));
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <section className="bg-indigo-600 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Welcome back to LearnPulse</h1>
          <p className="text-indigo-100 text-sm mt-1">
            Personalized courses powered by TF-IDF content similarity, co-occurrence, and skill-gap analysis.
          </p>
        </div>
        <a
          href="/goals"
          className="bg-white text-indigo-700 font-semibold text-sm px-4 py-2 rounded-lg w-fit"
        >
          Plan Skill-Gap Path
        </a>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Recommended For You</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {recs.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Popular Courses</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {catalog.slice(0, 8).map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      </section>
    </div>
  );
}
