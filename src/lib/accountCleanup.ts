import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

async function deleteByUser(collectionName: string, uid: string) {
  const snap = await getDocs(query(collection(db, collectionName), where('userId', '==', uid)));
  await Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)));
}

export async function deleteAccountCloudData(uid: string) {
  await Promise.allSettled([
    deleteDoc(doc(db, 'users', uid)),
    deleteDoc(doc(db, 'public_profiles', uid)),
    deleteByUser('comments', uid),
    deleteByUser('activityFeed', uid),
    deleteByUser('commentReports', uid),
    getDocs(query(collection(db, 'follows'), where('followerId', '==', uid))).then((snap) =>
      Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)))
    ),
    getDocs(query(collection(db, 'follows'), where('followingId', '==', uid))).then((snap) =>
      Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)))
    ),
    getDocs(query(collection(db, 'public_lists'), where('authorId', '==', uid))).then((snap) =>
      Promise.allSettled(snap.docs.map((d) => deleteDoc(d.ref)))
    ),
  ]);
}
