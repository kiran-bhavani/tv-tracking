"use client";

import { useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, orderBy, query, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';

export default function ModerationQueue() {
  const { user } = useAuth();
  const [allowed, setAllowed] = useState(false);
  const [reports, setReports] = useState<Array<{ id: string; commentId: string; reason?: string }>>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    user.getIdTokenResult().then((token) => {
      setAllowed(token.claims.moderator === true);
    }).catch(() => setAllowed(false));
  }, [user]);

  useEffect(() => {
    if (!allowed) return;
    getDocs(query(collection(db, 'commentReports'), orderBy('timestamp', 'desc'), limit(40)))
      .then((snap) => {
        setReports(snap.docs.map((item) => ({ id: item.id, ...(item.data() as { commentId: string; reason?: string }) })));
      })
      .catch(() => setError('Could not load reports.'));
  }, [allowed]);

  if (!allowed) return null;

  return (
    <section className="glass-tier-1 rounded-[2rem] p-5 flex flex-col gap-3">
      <h2 className="text-[16px] font-bold text-[var(--md-sys-color-on-surface)]">Comment reports</h2>
      {error && <p className="text-[13px] text-[var(--md-sys-color-error)]">{error}</p>}
      {reports.length === 0 ? (
        <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)]">No open reports.</p>
      ) : (
        reports.map((report) => (
          <div key={report.id} className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[var(--md-sys-color-on-surface)] truncate">
              {report.commentId} · {report.reason || 'reported'}
            </p>
            <button
              type="button"
              className="min-h-11 px-4 rounded-full glass-tier-1 text-[12px] font-semibold"
              onClick={async () => {
                await updateDoc(doc(db, 'comments', report.commentId), { hidden: true });
                setReports((prev) => prev.filter((item) => item.id !== report.id));
              }}
            >
              Hide comment
            </button>
          </div>
        ))
      )}
    </section>
  );
}
