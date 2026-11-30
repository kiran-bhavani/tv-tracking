"use client";

import { useEffect, useState } from 'react';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import TopNav from '@/components/TopNav';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

export default function FeedPage() {
  const { user } = useAuth();
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setActivities([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'activityFeed'),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const acts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setActivities(acts);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching activity feed:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      <TopNav title="Activity Feed" />
      
      {!user && (
        <div className="px-4 py-8 bg-[var(--md-sys-color-surface-container)] border-b border-[var(--md-sys-color-outline-variant)]/50 text-center">
          <span className="material-symbols-rounded text-[48px] text-[var(--md-sys-color-on-surface-variant)] mx-auto mb-3 opacity-80 block">group</span>
          <h2 className="text-lg font-medium text-[var(--md-sys-color-on-surface)]">Join the Community</h2>
          <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-2 mb-4">
            Sign in to let your friends see what you&apos;re watching!
          </p>
          <Link href="/login" className="inline-block bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] px-6 py-2.5 rounded-full font-medium hover:opacity-90 shadow-sm transition-opacity">
            Sign In
          </Link>
        </div>
      )}

      <div className="px-4 py-6 space-y-6">
        {loading ? (
          <div className="flex justify-center py-10">
            <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">Loading feed...</span>
          </div>
        ) : activities.length === 0 ? (
          <div className="text-center py-10 text-[var(--md-sys-color-on-surface-variant)] font-medium">
            No recent activity. Watch an episode to start the feed!
          </div>
        ) : (
          activities.map((act) => (
            <div key={act.id} className="flex gap-4 border-b border-[var(--md-sys-color-outline-variant)]/30 pb-6 last:border-0">
              <div className="w-12 h-12 rounded-[var(--radius-full)] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start gap-2">
                  <Link
                    href={act.userId ? `/user/${act.userId}` : '#'}
                    className="font-medium text-[var(--md-sys-color-on-surface)] truncate hover:text-[var(--md-sys-color-primary)] transition-colors"
                  >
                    {act.userDisplayName}
                  </Link>
                  <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium whitespace-nowrap flex-shrink-0">
                    {act.timestamp ? formatDistanceToNow(act.timestamp.toDate(), { addSuffix: true }) : 'just now'}
                  </span>
                </div>
                
                <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                  watched <span className="font-bold text-[var(--md-sys-color-primary)]">S{act.seasonNumber} E{act.episodeNumber}</span> of
                </p>
                <Link href={`/show/${act.showId}`} className="inline-flex items-center gap-1.5 mt-2 text-[var(--md-sys-color-on-surface)] font-medium hover:text-[var(--md-sys-color-primary)] transition-colors">
                  <span className="material-symbols-rounded text-[18px]">tv</span>
                  {act.showName}
                </Link>
                {act.episodeName && (
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">&quot;{act.episodeName}&quot;</p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
