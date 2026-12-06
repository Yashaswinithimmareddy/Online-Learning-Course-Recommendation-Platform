'use client';
import Link from 'next/link';

export interface CourseSummary {
  id: string;
  title: string;
  subtitle?: string;
  level: string;
  skills?: string[];
  thumbUrl?: string;
  avgRating?: number;
}

export function CourseCard({ course }: { course: CourseSummary }) {
  return (
    <Link
      href={`/courses/${course.id}`}
      className="bg-white border rounded-xl overflow-hidden hover:shadow-md transition flex flex-col"
    >
      <div className="h-32 bg-gradient-to-br from-indigo-500 to-purple-600 flex items-end p-3 text-white font-semibold">
        {course.thumbUrl ? (
          <img src={course.thumbUrl} alt={course.title} className="w-full h-full object-cover" />
        ) : (
          <span className="text-xs uppercase tracking-wider bg-black/30 px-2 py-0.5 rounded">
            {course.level}
          </span>
        )}
      </div>
      <div className="p-3 flex-1 flex flex-col justify-between">
        <div>
          <div className="font-semibold text-sm line-clamp-2">{course.title}</div>
          <div className="text-xs text-slate-500 mt-1">
            {course.level} • {(course.skills ?? []).slice(0, 2).join(', ')}
          </div>
        </div>
        {typeof course.avgRating === 'number' && course.avgRating > 0 && (
          <div className="text-xs text-amber-600 font-medium mt-2">
            ★ {course.avgRating.toFixed(1)}
          </div>
        )}
      </div>
    </Link>
  );
}
