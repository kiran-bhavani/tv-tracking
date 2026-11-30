import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from './firebase';

export async function logActivity(
  showId: number,
  showName: string,
  seasonNumber: number,
  episodeNumber: number,
  episodeName: string
) {
  if (!auth.currentUser) return;
  if (!Number.isInteger(showId) || showId <= 0) return;

  try {
    const userDisplayName = (
      auth.currentUser.displayName ||
      auth.currentUser.email?.split('@')[0] ||
      'User'
    ).slice(0, 120);

    await addDoc(collection(db, 'activityFeed'), {
      userId: auth.currentUser.uid,
      userDisplayName: userDisplayName || 'User',
      showId,
      showName: String(showName || 'Unknown Show').slice(0, 300),
      seasonNumber: Math.max(0, Math.min(500, Math.trunc(seasonNumber))),
      episodeNumber: Math.max(0, Math.min(50000, Math.trunc(episodeNumber))),
      episodeName: episodeName ? String(episodeName).slice(0, 300) : null,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
}
