'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function LessonPlayerPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<any>(null);
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [quizResult, setQuizResult] = useState<any>(null);
  const [answers, setAnswers] = useState<number[]>([]);

  useEffect(() => {
    if (!courseId) return;
    fetch(`/api/courses/${courseId}`).then((r) => r.json()).then(setCourse);
  }, [courseId]);

  if (!course) return <div className="p-8 text-slate-500">Loading player...</div>;
  const lesson = course.lessons?.[activeLessonIdx];
  const quiz = course.quizzes?.[0];

  async function markComplete() {
    if (!lesson) return;
    const token = localStorage.getItem('token');
    const enrollRes = await fetch('/api/enrollments/me', {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    const enrolls = await enrollRes.json();
    const current = Array.isArray(enrolls) ? enrolls.find((e: any) => e.courseId === courseId) : null;
    if (!current) return;
    await fetch('/api/progress', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        enrollmentId: current.id,
        lessonId: lesson.id,
        secondsWatched: lesson.durationS,
      }),
    });
    if (activeLessonIdx + 1 < course.lessons.length) {
      setActiveLessonIdx(activeLessonIdx + 1);
    }
  }

  async function submitQuiz() {
    if (!quiz) return;
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/quizzes/${quiz.id}/attempt`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ answers }),
    });
    setQuizResult(await res.json());
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-2 space-y-4">
        <div className="bg-slate-900 text-white rounded-2xl p-6 min-h-[240px] flex flex-col justify-between">
          <div>
            <div className="text-xs text-indigo-300">Lesson {lesson?.order}</div>
            <h1 className="text-xl font-bold mt-1">{lesson?.title}</h1>
          </div>
          <p className="text-sm text-slate-300 mt-4 whitespace-pre-wrap">{lesson?.contentMd}</p>
          <button
            onClick={markComplete}
            className="mt-4 bg-emerald-500 text-slate-950 font-semibold text-sm px-4 py-2 rounded-lg w-fit"
          >
            Complete Lesson (90%+ Watched)
          </button>
        </div>

        {quiz && (
          <div className="bg-white border rounded-2xl p-5 space-y-4">
            <h2 className="font-semibold">{quiz.title}</h2>
            {(quiz.items || []).map((item: any, idx: number) => (
              <div key={idx} className="space-y-1">
                <div className="text-sm font-medium">{idx + 1}. {item.q}</div>
                <div className="flex flex-wrap gap-2">
                  {item.options.map((opt: string, optIdx: number) => (
                    <button
                      key={optIdx}
                      onClick={() => {
                        const next = [...answers];
                        next[idx] = optIdx;
                        setAnswers(next);
                      }}
                      className={`text-xs px-3 py-1.5 rounded border ${
                        answers[idx] === optIdx ? 'bg-indigo-600 text-white' : 'bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              onClick={submitQuiz}
              className="bg-indigo-600 text-white text-sm font-semibold px-4 py-2 rounded-lg"
            >
              Submit Quiz
            </button>
            {quizResult && (
              <div className="text-sm font-medium text-emerald-700">
                Score: {quizResult.scorePct}% ({quizResult.passed ? 'Passed' : 'Try Again'})
                {quizResult.certificate && ` — Certificate ${quizResult.certificate.code} issued!`}
              </div>
            )}
          </div>
        )}
      </div>

      <aside className="bg-white border rounded-2xl p-4 h-fit">
        <h3 className="font-semibold mb-3">Course Lessons</h3>
        <div className="space-y-2">
          {(course.lessons || []).map((l: any, i: number) => (
            <button
              key={l.id}
              onClick={() => setActiveLessonIdx(i)}
              className={`w-full text-left text-sm px-3 py-2 rounded-lg ${
                i === activeLessonIdx ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-50'
              }`}
            >
              {l.order}. {l.title}
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
