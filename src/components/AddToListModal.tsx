"use client";

import { useState, useEffect } from 'react';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'framer-motion';

interface AddToListModalProps {
  isOpen: boolean;
  onClose: () => void;
  showId: number;
}

export default function AddToListModal({ isOpen, onClose, showId }: AddToListModalProps) {
  const customLists = useStore(state => state.customLists);
  const createList = useStore(state => state.createList);
  const addToList = useStore(state => state.addToList);
  const removeFromList = useStore(state => state.removeFromList);
  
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
    createList(newListName.trim(), newListDesc.trim());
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
            {/* Header */}
            <div className="p-6 border-b border-[var(--md-sys-color-outline-variant)]/50 flex justify-between items-center bg-[var(--md-sys-color-surface)]">
              <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">Save to List</h2>
              <button 
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[var(--md-sys-color-surface-container-high)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
              >
                <span className="material-symbols-rounded text-[20px]">close</span>
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto p-4 flex flex-col gap-3">
              {customLists.length === 0 && !isCreating && (
                <div className="text-center py-8 px-4 text-[var(--md-sys-color-on-surface-variant)]">
                  <p className="mb-4 text-[14px] font-medium">You don&apos;t have any custom lists yet.</p>
                </div>
              )}

              {!isCreating ? (
                <>
                  {customLists.map(list => {
                    const isInList = list.shows.includes(showId);
                    return (
                      <button
                        key={list.id}
                        onClick={() => isInList ? removeFromList(list.id, showId) : addToList(list.id, showId)}
                        className="flex items-center justify-between p-4 rounded-[var(--radius-lg)] border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors text-left"
                      >
                        <div>
                          <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px]">{list.name}</h4>
                          {list.description && <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">{list.description}</p>}
                        </div>
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center border transition-colors ${
                          isInList ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' : 'border-[var(--md-sys-color-outline-variant)] text-transparent'
                        }`}>
                          <span className="material-symbols-rounded text-[16px]">check</span>
                        </div>
                      </button>
                    );
                  })}
                  
                  <button 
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
                    <label className="text-[12px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase">List Name</label>
                    <input 
                      type="text" 
                      autoFocus
                      value={newListName}
                      onChange={e => setNewListName(e.target.value)}
                      placeholder="e.g. Binge-worthy Sci-Fi"
                      className="bg-[var(--md-sys-color-surface-container-high)] px-4 py-3 rounded-[var(--radius-md)] border border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] outline-none text-[14px] text-[var(--md-sys-color-on-surface)] transition-all placeholder-[var(--md-sys-color-on-surface-variant)]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[12px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase">Description (Optional)</label>
                    <textarea 
                      value={newListDesc}
                      onChange={e => setNewListDesc(e.target.value)}
                      placeholder="What is this list about?"
                      className="bg-[var(--md-sys-color-surface-container-high)] px-4 py-3 rounded-[var(--radius-md)] border border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] outline-none text-[14px] text-[var(--md-sys-color-on-surface)] transition-all resize-none h-20 placeholder-[var(--md-sys-color-on-surface-variant)]"
                    />
                  </div>
                  <div className="flex gap-3 mt-2">
                    <button 
                      type="button"
                      onClick={() => setIsCreating(false)}
                      className="flex-1 py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] hover:opacity-90 transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      disabled={!newListName.trim()}
                      className="flex-1 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-medium rounded-[var(--radius-full)] disabled:opacity-50 transition-colors"
                    >
                      Create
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
