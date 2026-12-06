import './globals.css';
import Link from 'next/link';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'LearnPulse — Online Learning & Course Recommendation Platform',
  description: 'Full-stack LMS with hybrid TF-IDF + co-occurrence + skill-gap recommendations',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="border-b bg-white sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
            <Link href="/" className="font-bold text-lg text-indigo-600">
              LearnPulse LMS
            </Link>
            <nav className="flex items-center gap-5 text-sm font-medium text-slate-700">
              <Link href="/" className="hover:text-indigo-600">For You</Link>
              <Link href="/courses" className="hover:text-indigo-600">Catalog</Link>
              <Link href="/goals" className="hover:text-indigo-600">Skill-Gap</Link>
              <Link href="/profile" className="hover:text-indigo-600">My Learning</Link>
              <Link href="/admin" className="hover:text-indigo-600">Analytics</Link>
            </nav>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
