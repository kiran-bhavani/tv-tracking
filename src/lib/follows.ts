import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';

export function followDocId(followerId: string, followingId: string) {
  return `${followerId}_${followingId}`;
}

export async function followUser(followingId: string) {
  const user = auth.currentUser;
  if (!user || user.uid === followingId) return;
  await setDoc(doc(db, 'follows', followDocId(user.uid, followingId)), {
    followerId: user.uid,
    followingId,
    createdAt: new Date().toISOString(),
  });
}

export async function unfollowUser(followingId: string) {
  const user = auth.currentUser;
  if (!user) return;
  await deleteDoc(doc(db, 'follows', followDocId(user.uid, followingId)));
}

export async function isFollowing(followingId: string) {
  const user = auth.currentUser;
  if (!user) return false;
  const snap = await getDocs(
    query(
      collection(db, 'follows'),
      where('followerId', '==', user.uid),
      where('followingId', '==', followingId)
    )
  );
  return !snap.empty;
}

export async function listFollowingIds(uid: string) {
  const snap = await getDocs(query(collection(db, 'follows'), where('followerId', '==', uid)));
  return snap.docs.map((d) => String(d.data().followingId || '')).filter(Boolean);
}

export async function listFollowerIds(uid: string) {
  const snap = await getDocs(query(collection(db, 'follows'), where('followingId', '==', uid)));
  return snap.docs.map((d) => String(d.data().followerId || '')).filter(Boolean);
}
