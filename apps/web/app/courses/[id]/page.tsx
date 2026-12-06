'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CourseCard, type CourseSummary } from '../../../components/CourseCard';

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [course, setCourse] = useState<any>(null);
  const [similar, setSimilar] = useState<CourseSummary[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!id) return;
    fetch(`/api/courses/${id}`).then((r) => r.json()).then(setCourse);
    fetch('/api/courses')
      .then((r) => r.json())
      .then((all: CourseSummary[]) => {
        fetch(`/api/reco/similar?course_id=${id}&k=4`)
          .then((r) => r.json())
          .then((res) => {
            const matched = (res.items || [])
              .map((cid: string) => all.find((c) => c.id === cid))
              .filter(Boolean) as CourseSummary[];
            setSimilar(matched);
          });
      });
  }, [id]);

  async function enroll() {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/enrollments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ courseId: id }),
    });
    if (res.ok) {
      router.push(`/learn/${id}`);
    } else {
      setStatusMsg('Sign in first on Profile page to enroll.');
    }
  }

  if (!course) return <div className="p-8 text-center text-slate-500">Loading course...</div>;

  return (
    <div className="space-y-8">
      <div className="bg-white border rounded-2xl p-6 space-y-3">
        <div className="text-xs font-semibold text-indigo-600">{course.level}</div>
        <h1 className="text-2xl font-bold">{course.title}</h1>
        <p className="text-slate-600 text-sm">{course.desc}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          {(course.skills || []).map((s: string) => (
            <span key={s} className="text-xs bg-slate-100 px-2.5 py-1 rounded-full">
              {s}
            </span>
          ))}
        </div>
        <div className="pt-4 flex items-center gap-3">
          <button
            onClick={enroll}
            className="bg-indigo-600 text-white text-sm font-semibold px-5 py-2.5 rounded-lg"
          >
            Enroll & Start Learning
          </button>
          {statusMsg && <span className="text-xs text-rose-600">{statusMsg}</span>}
        </div>
      </div>

      <section className="bg-white border rounded-2xl p-6">
        <h2 className="font-semibold text-lg mb-3">Syllabus ({course.lessons?.length || 0} Lessons)</h2>
        <ul className="divide-y">
          {(course.lessons || []).map((l: any) => (
            <li key={l.id} className="py-2.5 flex justify-between text-sm">
              <span>{l.order}. {l.title}</span>
              <span className="text-slate-500">{Math.round(l.durationS / 60)} min</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold text-lg mb-3">Similar Courses</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {similar.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      </section>
    </div>
  );
}
