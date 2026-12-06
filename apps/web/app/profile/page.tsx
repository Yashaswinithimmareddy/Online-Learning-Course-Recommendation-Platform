'use client';
import { useEffect, useState } from 'react';

export default function ProfilePage() {
  const [email, setEmail] = useState('asha@learnpulse.dev');
  const [password, setPassword] = useState('student123');
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [certs, setCerts] = useState<any[]>([]);

  async function loadProfile(token: string) {
    const [e, c] = await Promise.all([
      fetch('/api/enrollments/me', { headers: { authorization: `Bearer ${token}` } }).then((r) => r.json()),
      fetch('/api/certificates/me', { headers: { authorization: `Bearer ${token}` } }).then((r) => r.json()),
    ]);
    if (Array.isArray(e)) setEnrollments(e);
    if (Array.isArray(c)) setCerts(c);
  }

  useEffect(() => {
    const t = localStorage.getItem('token');
    if (t) loadProfile(t);
  }, []);

  async function login() {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (data.token) {
      localStorage.setItem('token', data.token);
      loadProfile(data.token);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Learning & Certificates</h1>
      <div className="bg-white border rounded-2xl p-4 flex flex-wrap gap-3 items-end">
        <input value={email} onChange={(e) => setEmail(e.target.value)} className="border rounded px-3 py-2 text-sm" />
        <input value={password} type="password" onChange={(e) => setPassword(e.target.value)} className="border rounded px-3 py-2 text-sm" />
        <button onClick={login} className="bg-indigo-600 text-white text-sm px-4 py-2 rounded-lg font-semibold">
          Sign In
        </button>
      </div>

      <section className="bg-white border rounded-2xl p-5">
        <h2 className="font-semibold mb-3">Enrollments ({enrollments.length})</h2>
        <div className="space-y-2 text-sm">
          {enrollments.map((e) => (
            <div key={e.id} className="flex justify-between border-b pb-2">
              <span>{e.course?.title}</span>
              <span className="font-semibold">{e.status}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border rounded-2xl p-5">
        <h2 className="font-semibold mb-3">Certificates ({certs.length})</h2>
        <div className="space-y-2 text-sm">
          {certs.map((c) => (
            <div key={c.id} className="flex justify-between border-b pb-2">
              <span>{c.course?.title}</span>
              <span className="font-mono text-emerald-700">{c.code}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
