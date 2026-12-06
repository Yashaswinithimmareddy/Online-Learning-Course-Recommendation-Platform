'use client';
import { useState } from 'react';
import { CourseCard, type CourseSummary } from '../../components/CourseCard';

export default function SkillGapPage() {
  const [userSkills, setUserSkills] = useState('Python, SQL');
  const [targetSkills, setTargetSkills] = useState('Python, SQL, Scikit-Learn, FastAPI, Docker');
  const [missing, setMissing] = useState<string[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);

  async function analyze() {
    const u = userSkills.split(',').map((s) => s.trim()).filter(Boolean);
    const t = targetSkills.split(',').map((s) => s.trim()).filter(Boolean);
    const [gapRes, allRes] = await Promise.all([
      fetch('/api/reco/skillgap', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ user_skills: u, target_skills: t, k: 8 }),
      }).then((r) => r.json()),
      fetch('/api/courses').then((r) => r.json()),
    ]);
    setMissing(gapRes.missingSkills || []);
    const matched = (gapRes.items || [])
      .map((id: string) => allRes.find((c: CourseSummary) => c.id === id))
      .filter(Boolean);
    setCourses(matched);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Career Skill-Gap Recommender</h1>
      <div className="bg-white border rounded-2xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Your Current Skills</label>
          <input
            value={userSkills}
            onChange={(e) => setUserSkills(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Target Role Skills</label>
          <input
            value={targetSkills}
            onChange={(e) => setTargetSkills(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <button
          onClick={analyze}
          className="bg-indigo-600 text-white text-sm font-semibold px-4 py-2 rounded-lg"
        >
          Recommend Missing-Skill Courses
        </button>
      </div>

      {missing.length > 0 && (
        <div className="text-sm">
          Missing skills identified:{' '}
          <span className="font-semibold text-indigo-700">{missing.join(', ')}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {courses.map((c) => (
          <CourseCard key={c.id} course={c} />
        ))}
      </div>
    </div>
  );
}
