"use client";

import { useState } from 'react';
import { deleteDoc, doc, updateDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { hideCommentLocally } from '@/lib/commentModeration';
import { showAppToast } from '@/components/ui/ToastProvider';

export default function CommentActions({
  comment,
  onHidden,
}: {
  comment: { id: string; userId?: string; text?: string; isNative?: boolean };
  onHidden?: (id: string) => void;
}) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text || '');
  const isOwner = Boolean(user && comment.userId && user.uid === comment.userId);
  const isNative = Boolean(comment.isNative && comment.id);

  if (!isNative) return null;

  const hide = () => {
    hideCommentLocally(comment.id);
    onHidden?.(comment.id);
    showAppToast('Comment hidden on this device', 'info');
  };

  const report = async () => {
    if (!user) {
      showAppToast('Sign in to report a comment', 'info');
      return;
    }
    try {
      await addDoc(collection(db, 'commentReports'), {
        commentId: comment.id,
        userId: user.uid,
        reason: 'inappropriate',
        timestamp: serverTimestamp(),
      });
      hide();
      showAppToast('Thanks — we received your report', 'success');
    } catch {
      showAppToast('Could not send report. Please try again.', 'error');
    }
  };

  const saveEdit = async () => {
    const text = draft.trim().slice(0, 2000);
    if (!text) return;
    try {
      await updateDoc(doc(db, 'comments', comment.id), {
        text,
        editedAt: new Date().toISOString(),
      });
      setEditing(false);
      showAppToast('Comment updated', 'success');
    } catch {
      showAppToast('Could not edit comment.', 'error');
    }
  };

  const remove = async () => {
    try {
      await deleteDoc(doc(db, 'comments', comment.id));
      showAppToast('Comment deleted', 'success');
    } catch {
      showAppToast('Could not delete comment.', 'error');
    }
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {editing ? (
        <div className="w-full flex flex-col gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            rows={3}
            className="w-full rounded-2xl bg-[var(--bp-input-bg)] border border-[var(--bp-glass-border)] p-3 text-[14px]"
          />
          <div className="flex gap-2">
            <button type="button" onClick={saveEdit} className="min-h-11 px-3 rounded-full text-[12px] font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)]">
              Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="min-h-11 px-3 rounded-full text-[12px] font-semibold glass-tier-1">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          {isOwner && (
            <>
              <button type="button" onClick={() => setEditing(true)} className="min-h-11 px-3 rounded-full text-[12px] font-semibold glass-tier-1">
                Edit
              </button>
              <button type="button" onClick={remove} className="min-h-11 px-3 rounded-full text-[12px] font-semibold text-[var(--md-sys-color-error)] glass-tier-1">
                Delete
              </button>
            </>
          )}
          <button type="button" onClick={hide} className="min-h-11 px-3 rounded-full text-[12px] font-semibold glass-tier-1">
            Hide
          </button>
          {!isOwner && (
            <button type="button" onClick={report} className="min-h-11 px-3 rounded-full text-[12px] font-semibold glass-tier-1">
              Report
            </button>
          )}
        </>
      )}
    </div>
  );
}
