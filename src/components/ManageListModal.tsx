"use client";

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, Trash2, Search, Loader2, Plus, AlertCircle, CheckCircle2, ArrowUp, ArrowDown } from 'lucide-react';
import Image from 'next/image';
import { useStore, CustomList, CustomListItem, normalizeCustomListItems } from '@/store/useStore';
import { getMovieDetails, getShowDetails, searchMulti } from '@/lib/tmdb-client';
import { cacheManager } from '@/lib/cache';
import { getImageUrl, getMediaKey } from '@/lib/utils';
import { deleteDoc, doc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

interface ManageListModalProps {
  list: CustomList | null;
  onClose: () => void;
  onShare?: (list: CustomList) => void;
}

function Toast({
  message,
  type,
  onDismiss,
}: {
  message: string;
  type: 'success' | 'error' | 'info';
  onDismiss: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 4000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      className={`fixed top-4 left-4 right-4 z-[110] flex items-center gap-3 p-4 rounded-2xl shadow-2xl border max-w-md mx-auto ${
        type === 'error'
          ? 'bg-red-950/95 border-red-500/40 text-red-300'
          : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-300'
      }`}
    >
      {type === 'error' ? (
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
      ) : (
        <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
      )}
      <p className="text-sm font-semibold flex-1 whitespace-pre-line">{message}</p>
    </motion.div>
  );
}

function ConfirmModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center px-4 pb-6 sm:pb-0">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onCancel}
      />
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className="relative w-full max-w-sm bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] rounded-3xl p-6 shadow-2xl"
      >
        <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center mb-4 mx-auto">
          <Trash2 className="w-7 h-7 text-red-500" />
        </div>
        <h3 className="text-xl font-black text-center mb-2 text-[var(--md-sys-color-on-surface)]">
          Delete List?
        </h3>
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] text-center mb-6 leading-relaxed">
          Are you sure you want to permanently delete this list (and any public share link)?
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-bold rounded-xl text-sm hover:opacity-90 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl text-sm hover:bg-red-700 transition-colors"
          >
            Delete
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function ManageListModal({ list, onClose }: ManageListModalProps) {
  const isCreateMode = !list;
  const watchlist = useStore((state) => state.watchlist);
  const createList = useStore((state) => state.createList);
  const updateList = useStore((state) => state.updateList);
  const deleteList = useStore((state) => state.deleteList);

  const [name, setName] = useState(list?.name || '');
  const [description, setDescription] = useState(list?.description || '');
  const [isRanked, setIsRanked] = useState(list?.isRanked || false);

  const [showsData, setShowsData] = useState<any[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(!isCreateMode);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showConfirmDelete) {
          setShowConfirmDelete(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showConfirmDelete]);

  useEffect(() => {
    async function loadShows() {
      if (!list) {
        setLoadingInitial(false);
        return;
      }
      const items = normalizeCustomListItems(list, watchlist);
      if (items.length === 0) {
        setLoadingInitial(false);
        return;
      }

      const results = await Promise.allSettled(
        items.map(async (item) => {
          const cacheKey = `details_${item.mediaType}_${item.id}`;
          const cached = cacheManager.get<any>(cacheKey);
          if (cached) return { ...cached, media_type: item.mediaType };

          if (item.mediaType === 'movie') {
            const m = await getMovieDetails(item.id);
            cacheManager.set(cacheKey, m);
            return { ...m, media_type: 'movie' };
          }
          const tv = await getShowDetails(item.id);
          cacheManager.set(cacheKey, tv);
          return { ...tv, media_type: 'tv' };
        })
      );

      const validShows = items.map((item, idx) => {
        const res = results[idx];
        if (res.status === 'fulfilled' && res.value?.id) {
          return res.value;
        }
        const wlItem = watchlist[getMediaKey(item.id, item.mediaType)];
        return {
          id: item.id,
          name: wlItem?.name || `Title #${item.id}`,
          poster_path: wlItem?.poster_path || null,
          media_type: item.mediaType,
        };
      });

      setShowsData(validShows);
      setLoadingInitial(false);
    }
    loadShows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const data = await searchMulti(searchQuery);
        const validResults = (data.results || []).filter(
          (item: any) =>
            (item.media_type === 'tv' || item.media_type === 'movie') && item.poster_path
        );
        setSearchResults(validResults.slice(0, 5));
      } catch (err) {
        console.error("Search failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery]);

  const handleSave = () => {
    if (!name.trim()) {
      setToast({ message: "List name cannot be empty", type: "error" });
      return;
    }

    const items: CustomListItem[] = showsData.map((s) => ({
      id: s.id,
      mediaType: s.media_type === 'movie' || s.title ? 'movie' : 'tv',
    }));

    if (isCreateMode) {
      createList(name.trim().slice(0, 120), description.trim().slice(0, 1000), items, isRanked);
    } else {
      updateList(list.id, name.trim().slice(0, 120), description.trim().slice(0, 1000), items, isRanked);
    }

    onClose();
  };

  const handleAddSearchResult = (item: any) => {
    const type = item.media_type === 'movie' ? 'movie' : 'tv';
    if (showsData.some((s) => s.id === item.id && (s.media_type || (s.title ? 'movie' : 'tv')) === type)) {
      setSearchQuery('');
      return;
    }
    setShowsData((prev) => [...prev, { ...item, media_type: type }]);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleRemoveItem = (showId: number, mediaType: string) => {
    setShowsData((prev) =>
      prev.filter(
        (s) => !(s.id === showId && (s.media_type || (s.title ? 'movie' : 'tv')) === mediaType)
      )
    );
  };

  const handleMoveItem = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= showsData.length) return;
    const copy = [...showsData];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setShowsData(copy);
  };

  const handleDeleteList = async () => {
    if (!list) return;
    deleteList(list.id);
    if (auth.currentUser) {
      deleteDoc(doc(db, 'public_lists', list.id)).catch(() => {});
    }
    setShowConfirmDelete(false);
    onClose();
  };

  return (
    <>
      <AnimatePresence>
        {toast && <Toast key="toast" message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}
        {showConfirmDelete && (
          <ConfirmModal
            key="confirmDelete"
            onConfirm={handleDeleteList}
            onCancel={() => setShowConfirmDelete(false)}
          />
        )}
      </AnimatePresence>

      <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        />

        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-xl bg-[var(--md-sys-color-surface-container)] border-t border-border sm:border sm:rounded-3xl shadow-2xl flex flex-col h-[90dvh] sm:h-[85dvh] overflow-hidden"
        >
          <div className="flex justify-between items-center p-5 border-b border-border/50 bg-background/50 backdrop-blur-md sticky top-0 z-20">
            <h3 className="font-black text-xl text-[var(--md-sys-color-on-surface)]">
              {isCreateMode ? 'Create New List' : 'Edit List'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close list editor"
              className="p-2.5 bg-[var(--md-sys-color-surface-container-highest)] rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto p-5 hide-scrollbar flex-1 relative">
            <div className="space-y-4 mb-8">
              <div>
                <label htmlFor="list-name-input" className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider block mb-1.5">
                  List Name
                </label>
                <input
                  id="list-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Favorite Movies of 2026"
                  className="w-full bg-[var(--md-sys-color-surface-container-highest)]/50 border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none focus:border-[var(--md-sys-color-primary)] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="list-desc-input" className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider block mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  id="list-desc-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add some context about this list..."
                  rows={2}
                  className="w-full bg-[var(--md-sys-color-surface-container-highest)]/50 border border-[var(--md-sys-color-outline-variant)] rounded-xl px-4 py-3 text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none focus:border-[var(--md-sys-color-primary)] transition-colors resize-none"
                />
              </div>

              <label className="flex items-center justify-between p-3 bg-[var(--md-sys-color-surface-container-highest)]/30 rounded-xl border border-[var(--md-sys-color-outline-variant)] cursor-pointer group select-none">
                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Ranked List (Show #1, #2, #3 badges)
                </span>
                <input
                  type="checkbox"
                  checked={isRanked}
                  onChange={(e) => setIsRanked(e.target.checked)}
                  className="w-4 h-4 rounded border-[var(--md-sys-color-outline-variant)] accent-[var(--md-sys-color-primary)]"
                />
              </label>
            </div>

            <div className="mb-8 relative z-10">
              <label htmlFor="list-search-input" className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-2 block">
                Add Shows or Movies
              </label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                <input
                  id="list-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] transition-colors shadow-inner"
                  placeholder="Search for a title to add..."
                />
                {isSearching && (
                  <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] animate-spin" />
                )}
              </div>

              <AnimatePresence>
                {searchResults.length > 0 && searchQuery && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute top-full left-0 right-0 mt-2 bg-[var(--md-sys-color-surface-container)] border border-border rounded-xl shadow-2xl overflow-hidden z-20"
                  >
                    {searchResults.map((item) => {
                      const title = item.name || item.title;
                      const type = item.media_type === 'movie' ? 'movie' : 'tv';
                      const isAdded = showsData.some(
                        (s) => s.id === item.id && (s.media_type || (s.title ? 'movie' : 'tv')) === type
                      );

                      return (
                        <div
                          key={`${type}_${item.id}`}
                          className="flex items-center gap-3 p-3 hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors border-b border-border/50 last:border-0"
                        >
                          <div className="w-10 h-14 relative rounded-md overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0">
                            <Image
                              src={getImageUrl(item.poster_path, 'w92')}
                              alt={title}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1 overflow-hidden">
                            <h4 className="font-bold text-sm text-[var(--md-sys-color-on-surface)] truncate">
                              {title}
                            </h4>
                            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] uppercase">
                              {item.media_type}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddSearchResult(item)}
                            disabled={isAdded}
                            aria-label={isAdded ? `${title} already added` : `Add ${title} to list`}
                            className={`p-2.5 rounded-full flex items-center justify-center transition-colors ${
                              isAdded
                                ? 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                                : 'bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)]'
                            }`}
                          >
                            {isAdded ? <CheckIcon className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                          </button>
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-bold text-[var(--md-sys-color-on-surface)]">
                  Items in List ({showsData.length})
                </h4>
              </div>

              {loadingInitial ? (
                <div className="flex justify-center items-center py-10">
                  <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-on-surface-variant)]" />
                </div>
              ) : showsData.length === 0 ? (
                <div className="text-center py-10 bg-[var(--md-sys-color-surface-container-highest)]/30 rounded-xl border border-dashed border-border text-sm text-[var(--md-sys-color-on-surface-variant)]">
                  Your list is empty. Search above to add items!
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 pb-6">
                  {showsData.map((show, idx) => {
                    const mediaType = show.media_type || (show.title ? 'movie' : 'tv');
                    return (
                      <motion.div
                        key={`${mediaType}_${show.id}`}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: idx * 0.03 }}
                        className="relative aspect-[2/3] rounded-xl overflow-hidden border border-border/50 group shadow-sm bg-[var(--md-sys-color-surface-container-highest)]"
                      >
                        <Image
                          src={getImageUrl(show.poster_path, 'w342')}
                          alt={show.name || show.title || 'Title'}
                          fill
                          sizes="120px"
                          className="object-cover"
                        />
                        {isRanked && (
                          <span className="absolute top-1.5 left-1.5 bg-black/80 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                            #{idx + 1}
                          </span>
                        )}
                        <div className="absolute inset-0 bg-black/65 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-all flex flex-col items-center justify-center gap-2 backdrop-blur-[1px]">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleMoveItem(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move earlier"
                              className="w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center disabled:opacity-30 hover:bg-white/25"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveItem(idx, 1)}
                              disabled={idx === showsData.length - 1}
                              aria-label="Move later"
                              className="w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center disabled:opacity-30 hover:bg-white/25"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(show.id, mediaType)}
                            aria-label="Remove from list"
                            className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shadow-2xl hover:scale-110 transition-transform"
                            title="Remove from list"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="p-5 border-t border-border bg-background/80 backdrop-blur-md flex justify-between items-center z-10 shadow-[0_-10px_40px_rgba(0,0,0,0.1)]">
            {!isCreateMode && (
              <button
                type="button"
                onClick={() => setShowConfirmDelete(true)}
                className="text-xs font-bold text-red-500 hover:bg-red-500/10 px-4 py-2.5 rounded-full transition-colors"
              >
                Delete List
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              className={`px-8 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full font-black text-sm shadow-lg hover:opacity-90 transition-all ${
                isCreateMode ? 'w-full' : 'ml-auto'
              }`}
            >
              <div className="flex items-center gap-2 justify-center">
                <Save className="w-4 h-4" />
                {isCreateMode ? 'Create List' : 'Save Changes'}
              </div>
            </button>
          </div>
        </motion.div>
      </div>
    </>
  );
}

function CheckIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
