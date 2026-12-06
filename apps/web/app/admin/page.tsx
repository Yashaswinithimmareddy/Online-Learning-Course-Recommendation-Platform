'use client';
import { useEffect, useState } from 'react';

export default function AdminAnalyticsPage() {
  const [kpis, setKpis] = useState<any>(null);

  useEffect(() => {
    fetch('/api/analytics/kpis').then((r) => r.json()).then(setKpis).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Platform Analytics & KPIs</h1>
      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Stat label="Course Views" value={kpis.views} />
          <Stat label="Total Enrollments" value={kpis.enrolls} />
          <Stat label="Enroll Conversion" value={`${kpis.enrollConversionPct}%`} />
          <Stat label="Lesson Completion" value={`${kpis.lessonCompletionPct}%`} />
          <Stat label="Quiz Pass Rate" value={`${kpis.quizPassRatePct}%`} />
          <Stat label="Recommendation CTR" value={`${kpis.recommendationCtrPct}%`} />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white border rounded-2xl p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}
