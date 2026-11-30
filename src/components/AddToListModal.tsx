"use client";

import { useState, useEffect } from 'react';
import { useStore, MediaType, normalizeCustomListItems } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';

interface AddToListModalProps {
  isOpen: boolean;
  onClose: () => void;
  showId: number;
  mediaType?: MediaType;
}

export default function AddToListModal({ isOpen, onClose, showId, mediaType = 'tv' }: AddToListModalProps) {
  const customLists = useStore((state) => state.customLists);
  const watchlist = useStore((state) => state.watchlist);
  const createList = useStore((state) => state.createList);
  const addToList = useStore((state) => state.addToList);
  const removeFromList = useStore((state) => state.removeFromList);

  const [isCreating, setIsCreating] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    createList(newListName.trim(), newListDesc.trim(), [{ id: showId, mediaType }]);
    setIsCreating(false);
    setNewListName('');
    setNewListDesc('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="bg-[var(--md-sys-color-surface-container)] w-full sm:max-w-md rounded-[var(--radius-xl)] sm:rounded-[var(--radius-2xl)] overflow-hidden flex flex-col max-h-[80vh] shadow-sm relative border border-[var(--md-sys-color-outline-variant)]/50"
          >
            <div className="p-6 border-b border-[var(--md-sys-color-outline-variant)]/50 flex justify-between items-center bg-[var(--md-sys-color-surface)]">
              <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">Save to List</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-10 h-10 rounded-full bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
              >
                <span className="material-symbols-rounded text-[20px]">close</span>
              </button>
            </div>

            <div className="overflow-y-auto p-4 flex flex-col gap-3">
              {customLists.length === 0 && !isCreating && (
                <div className="text-center py-8 px-4 text-[var(--md-sys-color-on-surface-variant)]">
                  <p className="mb-4 text-[14px] font-medium">You don&apos;t have any custom lists yet.</p>
                </div>
              )}

              {!isCreating ? (
                <>
                  {customLists.map((list) => {
                    const items = normalizeCustomListItems(list, watchlist);
                    const isInList = items.some((i) => i.id === showId && i.mediaType === mediaType);
                    return (
                      <button
                        type="button"
                        key={list.id}
                        onClick={() =>
                          isInList
                            ? removeFromList(list.id, showId, mediaType)
                            : addToList(list.id, showId, mediaType)
                        }
                        className="flex items-center justify-between p-4 rounded-[var(--radius-lg)] border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors text-left"
                      >
                        <div>
                          <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px]">
                            {list.name}
                          </h4>
                          {list.description && (
                            <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                              {list.description}
                            </p>
                          )}
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center border transition-colors ${
                            isInList
                              ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                              : 'border-[var(--md-sys-color-outline-variant)] text-transparent'
                          }`}
                        >
                          <span className="material-symbols-rounded text-[16px]">check</span>
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setIsCreating(true)}
                    className="mt-2 flex items-center justify-center gap-2 w-full py-4 rounded-[var(--radius-lg)] border border-dashed border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:border-[var(--md-sys-color-primary)] transition-colors font-medium"
                  >
                    <span className="material-symbols-rounded text-[20px]">add</span>
                    Create New List
                  </button>
                </>
              ) : (
                <form onSubmit={handleCreate} className="flex flex-col gap-4 p-2">
                  <h3 className="font-medium text-[var(--md-sys-color-on-surface)]">Create a New List</h3>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="add-list-name" className="text-[12px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase">
                      List Name
                    </label>
                    <input
                      id="add-list-name"
                      type="text"
                      autoFocus
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      placeholder="e.g. Binge-worthy Sci-Fi"
                      className="bg-[var(--md-sys-color-surface-container-high)] px-4 py-3 rounded-[var(--radius-md)] border border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] outline-none text-[14px] text-[var(--md-sys-color-on-surface)] transition-all placeholder-[var(--md-sys-color-on-surface-variant)]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="add-list-desc" className="text-[12px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase">
                      Description (Optional)
                    </label>
                    <textarea
                      id="add-list-desc"
                      value={newListDesc}
                      onChange={(e) => setNewListDesc(e.target.value)}
                      placeholder="A short description about this collection..."
                      rows={3}
                      className="bg-[var(--md-sys-color-surface-container-high)] px-4 py-3 rounded-[var(--radius-md)] border border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] outline-none text-[14px] text-[var(--md-sys-color-on-surface)] transition-all placeholder-[var(--md-sys-color-on-surface-variant)] resize-none"
                    />
                  </div>
                  <div className="flex gap-3 mt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreating(false)}
                      className="flex-1 py-3 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] hover:opacity-90 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!newListName.trim()}
                      className="flex-1 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-medium rounded-[var(--radius-full)] hover:opacity-90 disabled:opacity-50 transition-colors"
                    >
                      Create & Add
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
