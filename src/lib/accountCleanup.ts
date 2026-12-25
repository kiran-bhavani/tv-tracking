import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

async function deleteQuery(collectionName: string, field: string, uid: string) {
  const snap = await getDocs(query(collection(db, collectionName), where(field, '==', uid)));
  for (const item of snap.docs) {
    await deleteDoc(item.ref);
  }
}

async function collectVoteDocs(uid: string) {
  const found = new Map<string, Awaited<ReturnType<typeof getDoc>>>();
  const byUser = await getDocs(query(collectionGroup(db, 'votes'), where('userId', '==', uid)));
  for (const vote of byUser.docs) found.set(vote.ref.path, vote);

  for (const collectionName of ['episodeReactions', 'characterVotes'] as const) {
    const parents = await getDocs(collection(db, collectionName));
    for (const parent of parents.docs) {
      const voteSnap = await getDoc(doc(db, collectionName, parent.id, 'votes', uid));
      if (voteSnap.exists()) found.set(voteSnap.ref.path, voteSnap);
    }
  }
  return Array.from(found.values());
}

async function removeEpisodeVotes(uid: string) {
  const votes = await collectVoteDocs(uid);
  for (const vote of votes) {
    const parent = vote.ref.parent.parent;
    if (!parent) continue;
    const nowIso = new Date().toISOString();
    await runTransaction(db, async (tx) => {
      const [aggSnap, voteSnap] = await Promise.all([tx.get(parent), tx.get(vote.ref)]);
      if (!voteSnap.exists()) return;
      if (parent.parent.id === 'episodeReactions') {
        const emotion = String((voteSnap.data() as { emotion?: string } | undefined)?.emotion || '');
        const counts = { ...(aggSnap.data()?.counts || {}) };
        if (emotion) counts[emotion] = Math.max(0, (Number(counts[emotion]) || 0) - 1);
        tx.set(parent, { counts, updatedAt: nowIso });
        tx.delete(vote.ref);
        return;
      }
      if (parent.parent.id === 'characterVotes') {
        const personId = (voteSnap.data() as { personId?: unknown } | undefined)?.personId;
        const votes = { ...(aggSnap.data()?.votes || {}) };
        const key = String(personId);
        if (key in votes) votes[key] = Math.max(0, (Number(votes[key]) || 0) - 1);
        tx.set(parent, { votes, updatedAt: nowIso });
        tx.delete(vote.ref);
      }
    });
  }
}

export async function deleteAccountCloudData(uid: string) {
  await removeEpisodeVotes(uid);
  await deleteQuery('comments', 'userId', uid);
  await deleteQuery('activityFeed', 'userId', uid);
  await deleteQuery('commentReports', 'userId', uid);
  await deleteQuery('follows', 'followerId', uid);
  await deleteQuery('follows', 'followingId', uid);
  await deleteQuery('public_lists', 'authorId', uid);
  await deleteDoc(doc(db, 'public_profiles', uid));
  await deleteDoc(doc(db, 'users', uid));

  const leftoverUser = await getDoc(doc(db, 'users', uid));
  const leftoverProfile = await getDoc(doc(db, 'public_profiles', uid));
  if (leftoverUser.exists() || leftoverProfile.exists()) {
    throw new Error('Could not delete all account data. Please try again.');
  }
}
