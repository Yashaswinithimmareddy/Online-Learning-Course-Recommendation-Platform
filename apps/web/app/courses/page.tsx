'use client';
import { useEffect, useState } from 'react';
import { CourseCard, type CourseSummary } from '../../components/CourseCard';

export default function CatalogPage() {
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [skill, setSkill] = useState('');
  const [courses, setCourses] = useState<CourseSummary[]>([]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (level) params.set('level', level);
    if (skill) params.set('skill', skill);
    fetch(`/api/search/courses?${params.toString()}`)
      .then((r) => r.json())
      .then((res) => setCourses(res.hits || []))
      .catch(() => {});
  }, [q, level, skill]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Course Catalog</h1>
      <div className="bg-white p-4 rounded-xl border flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search courses (typo-tolerant)..."
          className="border rounded-lg px-3 py-2 text-sm flex-1 min-w-[200px]"
        />
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All Levels</option>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
        </select>
        <input
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          placeholder="Filter by skill (e.g. Python)"
          className="border rounded-lg px-3 py-2 text-sm"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {courses.map((c) => (
          <CourseCard key={c.id} course={c} />
        ))}
      </div>
    </div>
  );
}
