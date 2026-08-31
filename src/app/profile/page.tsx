"use client";

import { useEffect, useState } from 'react';
import TopNav from '@/components/TopNav';
import { useStore } from '@/store/useStore';
import { User as UserIcon, Clock, Tv, Film, TrendingUp, Edit3, Share } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import WrappedModal from '@/components/WrappedModal';

function Toast({ message, type, onDismiss }: { message: string; type: 'success' | 'error' | 'info'; onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);
  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={`fixed top-4 left-4 right-4 z-[100] flex items-center gap-3 p-4 rounded-2xl shadow-2xl border ${
        type === 'error'
          ? 'bg-red-500/10 border-red-500/20 text-red-400'
          : 'bg-green-500/10 border-green-500/20 text-green-400'
      }`}
    >
      {type === 'error'
        ? <AlertCircle className="w-5 h-5 flex-shrink-0" />
        : <CheckCircle2 className="w-5 h-5 flex-shrink-0" />}
      <p className="text-sm font-semibold flex-1 whitespace-pre-line">{message}</p>
    </motion.div>
  );
}
import ManageListModal from '@/components/ManageListModal';
import AchievementBadges from '@/components/AchievementBadges';

export default function ProfilePage() {
  const [mounted, setMounted] = useState(false);
  const { user } = useAuth();
  const watchedEpisodes = useStore(state => state.watchedEpisodes);
  const watchlistMap = useStore(state => state.watchlist);
  const customLists = useStore(state => state.customLists);
  const [sharingId, setSharingId] = useState<string | null>(null);
  
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  
  // Custom Lists Management
  const [managingList, setManagingList] = useState<any | null>(null);
  const [showWrappedModal, setShowWrappedModal] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background">
        <TopNav title="Profile" />
        <div className="flex justify-center mt-20 text-[var(--md-sys-color-on-surface-variant)]">Loading...</div>
      </div>
    );
  }

  const handleShareList = async (list: any) => {
    if (!user) {
      setToast({ message: "You must be logged in to share lists.", type: "error" });
      return;
    }
    setSharingId(list.id);
    try {
      const listRef = doc(db, 'public_lists', list.id);
      await setDoc(listRef, {
        ...list,
        authorId: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'User',
        updatedAt: new Date().toISOString()
      });
      
      const shareUrl = `${window.location.origin}/list/${list.id}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setToast({ message: "Link copied to clipboard! Anyone with this link can view your list.", type: "success" });
      } else {
        setToast({ message: `Your list is public! Copy this link to share it:\n\n${shareUrl}`, type: "success" });
      }
    } catch (err) {
      console.error("Failed to share list:", err);
      setToast({ message: "Failed to generate share link.", type: "error" });
    } finally {
      setSharingId(null);
    }
  };

  let totalEpisodes = 0;
  let totalMovies = 0;
  let totalMinutes = 0;
  const genreCounts: Record<string, number> = {};
  
  Object.keys(watchedEpisodes).forEach(id => {
    const show = watchlistMap[Number(id)];
    if (show) {
      if (show.type === 'movie') {
        totalMovies += 1;
        totalMinutes += show.runtime || 120;
        show.genres?.forEach(g => {
          genreCounts[g.name] = (genreCounts[g.name] || 0) + 1;
        });
      } else {
        const showEpisodes = watchedEpisodes[Number(id)] || [];
        const count = showEpisodes.filter(e => typeof e === 'object' && e !== null).length;
        totalEpisodes += count;
        totalMinutes += count * (show.runtime || 45);
        show.genres?.forEach(g => {
          genreCounts[g.name] = (genreCounts[g.name] || 0) + count;
        });
      }
    }
  });

  const months = Math.floor(totalMinutes / (60 * 24 * 30));
  const days = Math.floor((totalMinutes % (60 * 24 * 30)) / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);

  const topGenres = Object.entries(genreCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-background pb-32">
      <AnimatePresence>
        {toast && <Toast key="toast" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}
      </AnimatePresence>

      <TopNav title="Profile" />
      
      <div className="flex flex-col items-center pt-8 pb-6 border-b border-[var(--md-sys-color-outline-variant)]/50">
        <div className="w-24 h-24 rounded-[var(--radius-full)] bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center mb-4 relative overflow-hidden border-2 border-[var(--md-sys-color-primary)]">
          {user?.photoURL ? (
            <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <span className="material-symbols-rounded text-[48px] text-[var(--md-sys-color-on-surface-variant)]">person</span>
          )}
        </div>
        <h2 className="text-2xl font-medium text-[var(--md-sys-color-on-surface)]">
          {user?.displayName || 'TV Fanatic'}
        </h2>
        <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1 flex items-center gap-2">
          {user?.email}
        </p>

        {user && (
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => setShowWrappedModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full text-[12px] font-medium transition-colors shadow-sm hover:opacity-90"
            >
              <span className="material-symbols-rounded text-[16px]">auto_awesome</span>
              <span>View My Wrapped</span>
            </button>
            <Link
              href={`/user/${user.uid}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] hover:opacity-90 rounded-full text-[12px] font-medium transition-colors"
            >
              <span className="material-symbols-rounded text-[16px]">share</span>
              <span>Public Profile</span>
            </Link>
          </div>
        )}
      </div>

      <div className="px-4 py-8">
        <h3 className="text-lg font-medium text-[var(--md-sys-color-on-surface)] mb-6 flex items-center gap-2">
          <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-primary)]">schedule</span> 
          Time Spent Watching
        </h3>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ staggerChildren: 0.1 }}
          className="flex justify-between items-end gap-2 text-center"
        >
          <motion.div className="flex-1 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] py-6 flex flex-col justify-center items-center shadow-sm">
            <span className="text-4xl font-medium text-[var(--md-sys-color-on-surface)]">{months}</span>
            <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium uppercase mt-1 tracking-wider">Months</span>
          </motion.div>
          <motion.div className="flex-1 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] py-6 flex flex-col justify-center items-center shadow-sm">
            <span className="text-4xl font-medium text-[var(--md-sys-color-on-surface)]">{days}</span>
            <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium uppercase mt-1 tracking-wider">Days</span>
          </motion.div>
          <motion.div className="flex-1 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] py-6 flex flex-col justify-center items-center shadow-sm">
            <span className="text-4xl font-medium text-[var(--md-sys-color-primary)]">{hours}</span>
            <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium uppercase mt-1 tracking-wider">Hours</span>
          </motion.div>
        </motion.div>
      </div>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="px-4 py-4 grid grid-cols-2 gap-4"
      >
        <div className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[var(--md-sys-color-secondary-container)] flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-on-secondary-container)]">tv</span>
          </div>
          <div>
            <div className="text-2xl font-medium text-[var(--md-sys-color-on-surface)]">{totalEpisodes}</div>
            <div className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">Episodes</div>
          </div>
        </div>

        <div className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] p-4 flex items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[var(--md-sys-color-secondary-container)] flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-on-secondary-container)]">movie</span>
          </div>
          <div>
            <div className="text-2xl font-medium text-[var(--md-sys-color-on-surface)]">{totalMovies}</div>
            <div className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider">Movies</div>
          </div>
        </div>
      </motion.div>

      {/* Achievement Badges & Binge Stats */}
      <div className="px-4 py-6">
        <AchievementBadges />
      </div>


      {topGenres.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="px-4 py-6"
        >
          <h3 className="text-lg font-medium text-[var(--md-sys-color-on-surface)] mb-4 flex items-center gap-2">
            <span className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-primary)]">trending_up</span>
            Top Genres
          </h3>
          <div className="space-y-4 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] p-5 shadow-sm">
            {topGenres.map(([genre, count], index) => {
              const maxCount = topGenres[0][1];
              const percentage = Math.max(5, Math.round((count / maxCount) * 100));
              return (
                <div key={genre} className="flex flex-col gap-2">
                  <div className="flex justify-between text-[14px] font-medium">
                    <span className="text-[var(--md-sys-color-on-surface)]">{genre}</span>
                    <span className="text-[var(--md-sys-color-on-surface-variant)] text-[12px]">{count} titles</span>
                  </div>
                  <div className="h-2 w-full bg-[var(--md-sys-color-surface-container-highest)] rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${percentage}%` }}
                      transition={{ duration: 1, delay: 0.5 + (index * 0.2), ease: "easeOut" }}
                      className="h-full bg-[var(--md-sys-color-primary)] rounded-full" 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      <div className="px-4 py-6 border-t border-[var(--md-sys-color-outline-variant)]/50 mt-4">
        <div className="mb-6 flex justify-between items-end">
          <div>
            <h3 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">My Lists</h3>
            <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">Curate and share your favorite shows</p>
          </div>
          <button 
            onClick={() => setManagingList('NEW')}
            className="flex items-center gap-1 text-[12px] font-medium bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] px-4 py-2 rounded-full shadow-sm hover:opacity-90 transition-colors"
          >
            <span className="material-symbols-rounded text-[16px]">add</span>
            New List
          </button>
        </div>
        
        {customLists.length === 0 ? (
          <div className="text-center py-10 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] border border-dashed border-[var(--md-sys-color-outline)]">
            <span className="material-symbols-rounded text-[40px] text-[var(--md-sys-color-on-surface-variant)] opacity-50 mb-3 block">movie</span>
            <p className="text-[var(--md-sys-color-on-surface-variant)] text-[14px] font-medium">You haven&apos;t created any custom lists yet.</p>
            <p className="text-[var(--md-sys-color-on-surface-variant)] text-[12px] mt-1">Add shows to a list from their details page.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customLists.map((list) => (
              <motion.div 
                key={list.id} 
                whileHover={{ scale: 1.02 }}
                className="group bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] p-5 shadow-sm hover:bg-[var(--md-sys-color-surface-container-high)] transition-all relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--md-sys-color-primary)]/5 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
                
                <div className="relative z-10 flex flex-col h-full">
                  <div className="flex-1 mb-6">
                    <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-lg mb-1">{list.name}</h4>
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] line-clamp-2">{list.description}</p>
                  </div>
                  
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-xs font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10 px-3 py-1 rounded-full">
                      {list.shows.length} {list.shows.length === 1 ? 'item' : 'items'}
                    </span>
                    
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setManagingList(list)}
                        className="p-2 bg-[var(--md-sys-color-surface-container-highest)] hover:bg-[var(--md-sys-color-surface-container-highest)]/80 text-[var(--md-sys-color-on-surface)] rounded-full transition-colors flex items-center justify-center"
                        title="Manage List"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      
                      <button 
                        onClick={() => handleShareList(list)}
                        disabled={sharingId === list.id}
                        className="px-4 py-2 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]-foreground text-xs font-bold rounded-full transition-all flex items-center gap-2 hover:bg-[var(--md-sys-color-primary)]/90 disabled:opacity-70"
                      >
                        {sharingId === list.id ? (
                          <div className="w-4 h-4 border-2 border-[var(--md-sys-color-primary)]-foreground/30 border-t-accent-foreground rounded-full animate-spin" />
                        ) : (
                          <Share className="w-4 h-4" />
                        )}
                        Share
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 py-8 flex flex-col items-center">
        {!user && (
          <>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mb-4 text-center">
              Sign in to save your stats to the cloud and never lose your watchlist.
            </p>
            <Link href="/login" className="px-8 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]-foreground rounded-full font-bold shadow-lg block text-center">
              Sign In
            </Link>
          </>
        )}
      </div>

      {managingList && (
        <ManageListModal 
          list={managingList === 'NEW' ? null : managingList}
          onClose={() => setManagingList(null)}
          onShare={handleShareList}
        />
      )}
      <AnimatePresence>
        {showWrappedModal && (
          <WrappedModal
            userName={user?.displayName || user?.email?.split('@')[0] || 'User'}
            onClose={() => setShowWrappedModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
