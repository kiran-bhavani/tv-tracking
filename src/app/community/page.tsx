"use client";

import { useEffect, useState } from 'react';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import TopNav from '@/components/TopNav';
import { User, Eye, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { motion } from 'framer-motion';

function FeedItem({ comment, index }: { comment: any, index: number }) {
  const [revealed, setRevealed] = useState(!comment.isSpoiler);
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="flex gap-3 p-4 border-b border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-background)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors"
    >
      <div className="w-10 h-10 rounded-[var(--radius-full)] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center flex-shrink-0 mt-1">
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <div className="flex items-center gap-2">
            <Link
              href={comment.userId ? `/user/${comment.userId}` : '#'}
              className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px] hover:text-[var(--md-sys-color-primary)] transition-colors"
            >
              {comment.userDisplayName || 'Anonymous'}
            </Link>
            <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              {comment.timestamp ? formatDistanceToNow(comment.timestamp.toDate(), { addSuffix: true }) : 'just now'}
            </span>
          </div>
          {comment.isSpoiler && (
            <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)] px-1.5 py-0.5 rounded-[4px]">Spoiler</span>
          )}
        </div>
        
        <div className="mb-2">
          <Link href={`/show/${comment.showId}`} className="text-[12px] font-medium text-[var(--md-sys-color-primary)] hover:underline">
            {comment.showName || `Show #${comment.showId}`} • S{comment.seasonNumber}E{comment.episodeNumber}
          </Link>
        </div>
        
        <div className={`relative transition-all duration-[var(--motion-duration-medium2)] ${!revealed ? 'cursor-pointer group mt-1' : 'mt-1'}`} onClick={() => !revealed && setRevealed(true)}>
          <div className={!revealed ? 'blur-md opacity-50 pointer-events-none select-none' : ''}>
            {comment.text && (
              <p className="text-[14px] text-[var(--md-sys-color-on-surface)] leading-relaxed break-words">
                {comment.text}
              </p>
            )}
            
            {comment.mediaUrl && (
              <div className="mt-3 relative rounded-[var(--radius-lg)] overflow-hidden border border-[var(--md-sys-color-outline-variant)]/50 inline-block max-w-[250px]">
                <img src={comment.mediaUrl} alt="Reaction GIF" className="w-full h-auto object-cover" loading="lazy" />
              </div>
            )}
          </div>
          
          {!revealed && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-[var(--md-sys-color-surface-container-high)]/90 backdrop-blur-sm border border-[var(--md-sys-color-outline-variant)] px-3 py-1.5 rounded-full flex items-center gap-2 shadow-sm group-hover:scale-105 transition-transform">
                <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-on-surface)]">visibility</span>
                <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)]">Tap to Reveal</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function CommunityPage() {
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'comments'),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setComments(fetched);
      setLoading(false);
    }, (err) => {
      console.error("Community Feed Error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      <TopNav title="Community Feed" />
      
      <div className="pt-2 px-4 pb-4 border-b border-[var(--md-sys-color-outline-variant)]/50 sticky top-[68px] bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md z-10 flex items-center gap-2 shadow-sm">
        <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)]">group</span>
        <span className="text-[14px] font-medium text-[var(--md-sys-color-on-surface-variant)]">What everyone is watching</span>
      </div>

      <div className="flex flex-col">
        {loading ? (
          <div className="p-8 text-center text-[var(--md-sys-color-on-surface-variant)] text-[14px] font-medium">
            <span className="animate-pulse">Loading global feed...</span>
          </div>
        ) : comments.length === 0 ? (
          <div className="p-8 text-center text-[var(--md-sys-color-on-surface-variant)] text-[14px]">
            It&apos;s quiet... too quiet.
          </div>
        ) : (
          comments.map((comment, index) => (
            <FeedItem key={comment.id} comment={comment} index={index} />
          ))
        )}
      </div>
    </div>
  );
}
