"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, onAuthStateChanged, updateProfile } from 'firebase/auth';
import { deleteField, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { cacheManager } from '@/lib/cache';
import { useStore } from '@/store/useStore';
import { applyThemePreference } from '@/lib/theme';
import {
  mergeByTimestamp,
  mergeRecordMaps,
  mergeTombstones,
  mergeWatchlists,
  mergeWatchedEpisodes,
} from '@/lib/libraryMerge';
import { applyHiddenCommentIds } from '@/lib/commentModeration';
import { setSyncStatus } from '@/lib/syncStatus';

export interface OnboardingProfileData {
  displayName: string;
  dob: string;
  photoURL: string;
  languages: string[];
  genres: string[];
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  onboardingComplete: boolean;
  profileError: string | null;
  retryProfileLoad: () => void;
  completeOnboarding: (profileData?: OnboardingProfileData) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  onboardingComplete: false,
  profileError: null,
  retryProfileLoad: () => {},
  completeOnboarding: async () => {},
});

export const useAuth = () => useContext(AuthContext);

function sanitizePhotoUrl(url?: string | null): string {
  if (!url) return '';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 2000);
    }
  } catch {
    // Reject malformed URLs
  }
  return '';
}

async function scrubPublicProfile(uid: string, watchlistPublic: boolean, watchlist: unknown) {
  await setDoc(
    doc(db, 'public_profiles', uid),
    {
      uid,
      watchlist: watchlistPublic ? watchlist || {} : {},
      watchlistPublic,
      movieReviews: deleteField(),
      watchedMovies: deleteField(),
      libraryStatuses: deleteField(),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileReloadKey, setProfileReloadKey] = useState(0);

  const currentUidRef = useRef<string | null>(null);
  const isHydratingRef = useRef(false);

  const retryProfileLoad = () => {
    currentUidRef.current = null;
    setProfileError(null);
    setProfileReloadKey((value) => value + 1);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (newUser) => {
      const prevUid = currentUidRef.current;

      const isUnverifiedPasswordUser = Boolean(
        newUser &&
          !newUser.emailVerified &&
          newUser.providerData.some((p) => p.providerId === 'password')
      );
      if (isUnverifiedPasswordUser) {
        setLoading(false);
        return;
      }

      const nextUid = newUser?.uid ?? null;
      const isInitialOrChange = prevUid !== nextUid;

      if (isInitialOrChange) {
        setLoading(true);
        setProfileError(null);
      }

      if ((prevUid && !nextUid) || (prevUid && nextUid && prevUid !== nextUid)) {
        isHydratingRef.current = true;
        try {
          useStore.getState().resetStore();
          cacheManager.clearAll();
          setOnboardingComplete(false);
          if (prevUid && !nextUid && typeof window !== 'undefined') {
            const raw = sessionStorage.getItem('bp-guest-library');
            if (raw) {
              try {
                const guest = JSON.parse(raw);
                useStore.getState().setStoreData(
                  guest.watchlist || {},
                  guest.watchedEpisodes || {},
                  guest.customLists || [],
                  guest.movieReviews || {},
                  {
                    watchedMovies: guest.watchedMovies,
                    libraryStatuses: guest.libraryStatuses,
                    watchHistory: guest.watchHistory,
                    movieWatchLogs: guest.movieWatchLogs,
                    showRatings: guest.showRatings,
                    watchlistRemoved: guest.watchlistRemoved,
                    episodeRemoved: guest.episodeRemoved,
                  }
                );
              } catch {
                // Ignore a corrupt guest snapshot and keep the signed-out library empty.
              }
            }
            const { clearFirestoreCache } = await import('@/lib/firebase');
            await clearFirestoreCache();
            window.location.reload();
            return;
          }
        } finally {
          isHydratingRef.current = false;
        }
      }

      currentUidRef.current = nextUid;

      if (!newUser) {
        setUser(null);
        setProfileError(null);
        if (isInitialOrChange) setLoading(false);
        return;
      }

      if (isInitialOrChange) {
        const preAuthState = !prevUid ? useStore.getState() : null;
        const hasGuestItems = Boolean(
          preAuthState &&
            (Object.keys(preAuthState.watchlist).length > 0 ||
              Object.keys(preAuthState.watchedEpisodes).length > 0 ||
              Object.keys(preAuthState.watchedMovies).length > 0 ||
              preAuthState.customLists.length > 0)
        );
        if (hasGuestItems && preAuthState && typeof window !== 'undefined') {
          sessionStorage.setItem('bp-guest-library', JSON.stringify({
            watchlist: preAuthState.watchlist,
            watchedEpisodes: preAuthState.watchedEpisodes,
            watchedMovies: preAuthState.watchedMovies,
            customLists: preAuthState.customLists,
            movieReviews: preAuthState.movieReviews,
            libraryStatuses: preAuthState.libraryStatuses,
            watchlistRemoved: preAuthState.watchlistRemoved,
            episodeRemoved: preAuthState.episodeRemoved,
            watchHistory: preAuthState.watchHistory,
            movieWatchLogs: preAuthState.movieWatchLogs,
            showRatings: preAuthState.showRatings,
          }));
        }

        const userRef = doc(db, 'users', newUser.uid);
        const publicProfileRef = doc(db, 'public_profiles', newUser.uid);

        try {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const data = userSnap.data();
            setOnboardingComplete(Boolean(data.onboardingComplete));
            setProfileError(null);

            const local = preAuthState || useStore.getState();
            const mergedRemovedWatchlist = mergeTombstones(local.watchlistRemoved, data.watchlistRemoved);
            const mergedRemovedEpisodes = mergeTombstones(local.episodeRemoved, data.episodeRemoved);
            const mergedWatchlist = hasGuestItems
              ? mergeWatchlists(preAuthState!.watchlist, data.watchlist, preAuthState!.watchlistRemoved, data.watchlistRemoved)
              : mergeWatchlists(local.watchlist, data.watchlist, local.watchlistRemoved, data.watchlistRemoved);
            const mergedWatchedMovies = hasGuestItems
              ? (mergeByTimestamp(preAuthState!.watchedMovies, data.watchedMovies, ['watchedAt']) as Record<number, { watchedAt: string; rewatchCount?: number }>)
              : data.watchedMovies || {};
            const mergedReviews = hasGuestItems
              ? mergeByTimestamp(preAuthState!.movieReviews, data.movieReviews, ['watchedDate'])
              : data.movieReviews || {};
            const mergedStatuses = hasGuestItems
              ? { ...(data.libraryStatuses || {}), ...(preAuthState!.libraryStatuses || {}) }
              : data.libraryStatuses || {};
            const mergedWatchHistory = hasGuestItems
              ? mergeByTimestamp(preAuthState!.watchHistory, data.watchHistory, ['watchedAt', 'timestamp'])
              : data.watchHistory || {};
            const mergedMovieWatchLogs = hasGuestItems
              ? mergeByTimestamp(preAuthState!.movieWatchLogs, data.movieWatchLogs, ['watchedAt', 'timestamp'])
              : data.movieWatchLogs || {};
            const mergedShowRatings = hasGuestItems
              ? mergeByTimestamp(preAuthState!.showRatings, data.showRatings, ['updatedAt'])
              : data.showRatings || {};
            const mergedShowPlaylists = hasGuestItems
              ? { ...(preAuthState!.showPlaylists || {}), ...(data.showPlaylists || {}) }
              : data.showPlaylists || {};
            const mergedRewatchCounts = hasGuestItems
              ? { ...(preAuthState!.rewatchCounts || {}), ...(data.rewatchCounts || {}) }
              : data.rewatchCounts || {};
            const mergedEpisodes = hasGuestItems
              ? mergeWatchedEpisodes(preAuthState!.watchedEpisodes, data.watchedEpisodes, preAuthState!.episodeRemoved, data.episodeRemoved)
              : mergeWatchedEpisodes(local.watchedEpisodes, data.watchedEpisodes, local.episodeRemoved, data.episodeRemoved);
            const cloudLists = Array.isArray(data.customLists) ? data.customLists : [];
            const cloudListIds = new Set(cloudLists.map((l: { id: string }) => l.id));
            const mergedLists = hasGuestItems
              ? [...cloudLists, ...preAuthState!.customLists.filter((l) => !cloudListIds.has(l.id))]
              : cloudLists;

            isHydratingRef.current = true;
            try {
              useStore.getState().setStoreData(
                mergedWatchlist,
                mergedEpisodes,
                mergedLists,
                mergedReviews,
                {
                  watchedMovies: mergedWatchedMovies,
                  showPlaylists: mergedShowPlaylists,
                  libraryStatuses: mergedStatuses,
                  rewatchCounts: mergedRewatchCounts,
                  watchHistory: mergedWatchHistory,
                  movieWatchLogs: mergedMovieWatchLogs,
                  showRatings: mergedShowRatings,
                  themePreference: data.themePreference,
                  hideSpoilers: data.hideSpoilers,
                  myProviders: data.myProviders,
                  watchlistPublic: Boolean(data.watchlistPublic),
                  watchlistRemoved: mergedRemovedWatchlist,
                  episodeRemoved: mergedRemovedEpisodes,
                }
              );
              if (data.themePreference) {
                applyThemePreference(data.themePreference);
              }
              if (Array.isArray(data.hiddenCommentIds)) {
                applyHiddenCommentIds(data.hiddenCommentIds);
              }
            } finally {
              queueMicrotask(() => {
                isHydratingRef.current = false;
              });
            }

            await scrubPublicProfile(newUser.uid, Boolean(data.watchlistPublic), mergedWatchlist).catch(() => {});

            if (hasGuestItems) {
              const nowIso = new Date().toISOString();
              await setDoc(
                userRef,
                {
                  watchlist: mergedWatchlist,
                  watchedEpisodes: mergedEpisodes,
                  watchedMovies: mergedWatchedMovies,
                  customLists: mergedLists,
                  movieReviews: mergedReviews,
                  showPlaylists: mergedShowPlaylists,
                  libraryStatuses: mergedStatuses,
                  rewatchCounts: mergedRewatchCounts,
                  watchHistory: mergedWatchHistory,
                  movieWatchLogs: mergedMovieWatchLogs,
                  showRatings: mergedShowRatings,
                  watchlistRemoved: mergedRemovedWatchlist,
                  episodeRemoved: mergedRemovedEpisodes,
                  updatedAt: nowIso,
                },
                { merge: true }
              ).catch(() => {});
            }
          } else {
            setOnboardingComplete(false);
            setProfileError(null);
            const state = useStore.getState();
            const nowIso = new Date().toISOString();
            const displayName = (newUser.displayName || newUser.email?.split('@')[0] || 'User').slice(0, 120);
            const photoURL = sanitizePhotoUrl(newUser.photoURL);

            await setDoc(userRef, {
              uid: newUser.uid,
              displayName,
              photoURL,
              ...(newUser.email ? { email: newUser.email } : {}),
              watchlist: state.watchlist,
              watchedEpisodes: state.watchedEpisodes,
              watchedMovies: state.watchedMovies,
              customLists: state.customLists,
              movieReviews: state.movieReviews,
              showPlaylists: state.showPlaylists,
              libraryStatuses: state.libraryStatuses,
              rewatchCounts: state.rewatchCounts,
              watchHistory: state.watchHistory,
              movieWatchLogs: state.movieWatchLogs,
              showRatings: state.showRatings,
              watchlistRemoved: state.watchlistRemoved,
              episodeRemoved: state.episodeRemoved,
              themePreference: state.themePreference,
              hideSpoilers: state.hideSpoilers,
              myProviders: state.myProviders,
              watchlistPublic: false,
              onboardingComplete: false,
              createdAt: nowIso,
              updatedAt: nowIso,
            });

            await setDoc(publicProfileRef, {
              uid: newUser.uid,
              displayName,
              photoURL,
              watchlist: {},
              watchlistPublic: false,
              createdAt: nowIso,
              updatedAt: nowIso,
            }).catch(() => {});
          }
        } catch (err) {
          console.error('Error fetching user data:', err);
          setProfileError('Could not load your library. Check your connection and try again.');
        }
      }

      setUser(newUser);
      if (isInitialOrChange) {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [profileReloadKey]);

  useEffect(() => {
    if (!user || profileError) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const dirtyPrivate: Record<string, unknown> = {};
    const dirtyPublic: Record<string, unknown> = {};

    const onHiddenChanged = (event: Event) => {
      const ids = (event as CustomEvent<string[]>).detail;
      if (!Array.isArray(ids)) return;
      dirtyPrivate.hiddenCommentIds = ids;
      setSyncStatus('syncing');
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(flushDirtySync, 1000);
    };
    window.addEventListener('bp:hidden-comments-changed', onHiddenChanged);

    const unsubStore = useStore.subscribe((state, prevState) => {
      if (isHydratingRef.current) return;

      let hasChanges = false;
      if (state.watchlist !== prevState.watchlist) {
        dirtyPrivate.watchlist = state.watchlist;
        dirtyPublic.watchlist = state.watchlistPublic ? state.watchlist : {};
        dirtyPublic.watchlistPublic = state.watchlistPublic;
        hasChanges = true;
      }
      if (state.watchlistPublic !== prevState.watchlistPublic) {
        dirtyPrivate.watchlistPublic = state.watchlistPublic;
        dirtyPublic.watchlistPublic = state.watchlistPublic;
        dirtyPublic.watchlist = state.watchlistPublic ? state.watchlist : {};
        hasChanges = true;
      }
      if (state.watchlistRemoved !== prevState.watchlistRemoved) {
        dirtyPrivate.watchlistRemoved = state.watchlistRemoved;
        hasChanges = true;
      }
      if (state.watchedEpisodes !== prevState.watchedEpisodes) {
        dirtyPrivate.watchedEpisodes = state.watchedEpisodes;
        hasChanges = true;
      }
      if (state.episodeRemoved !== prevState.episodeRemoved) {
        dirtyPrivate.episodeRemoved = state.episodeRemoved;
        hasChanges = true;
      }
      if (state.watchedMovies !== prevState.watchedMovies) {
        dirtyPrivate.watchedMovies = state.watchedMovies;
        hasChanges = true;
      }
      if (state.customLists !== prevState.customLists) {
        dirtyPrivate.customLists = state.customLists;
        hasChanges = true;
      }
      if (state.movieReviews !== prevState.movieReviews) {
        dirtyPrivate.movieReviews = state.movieReviews;
        hasChanges = true;
      }
      if (state.showPlaylists !== prevState.showPlaylists) {
        dirtyPrivate.showPlaylists = state.showPlaylists;
        hasChanges = true;
      }
      if (state.libraryStatuses !== prevState.libraryStatuses) {
        dirtyPrivate.libraryStatuses = state.libraryStatuses;
        hasChanges = true;
      }
      if (state.rewatchCounts !== prevState.rewatchCounts) {
        dirtyPrivate.rewatchCounts = state.rewatchCounts;
        hasChanges = true;
      }
      if (state.watchHistory !== prevState.watchHistory) {
        dirtyPrivate.watchHistory = state.watchHistory;
        hasChanges = true;
      }
      if (state.movieWatchLogs !== prevState.movieWatchLogs) {
        dirtyPrivate.movieWatchLogs = state.movieWatchLogs;
        hasChanges = true;
      }
      if (state.showRatings !== prevState.showRatings) {
        dirtyPrivate.showRatings = state.showRatings;
        hasChanges = true;
      }
      if (state.themePreference !== prevState.themePreference) {
        dirtyPrivate.themePreference = state.themePreference;
        hasChanges = true;
      }
      if (state.hideSpoilers !== prevState.hideSpoilers) {
        dirtyPrivate.hideSpoilers = state.hideSpoilers;
        hasChanges = true;
      }
      if (state.myProviders !== prevState.myProviders) {
        dirtyPrivate.myProviders = state.myProviders;
        hasChanges = true;
      }

      if (!hasChanges) return;

      setSyncStatus('syncing');
      if (debounceTimer) clearTimeout(debounceTimer);

      debounceTimer = setTimeout(flushDirtySync, 1000);
    });

    let retryAttempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleRetry = () => {
      if (retryAttempts >= 4 || retryTimer) return;
      const delayMs = 2000 * 2 ** retryAttempts;
      retryAttempts += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        flushDirtySync();
      }, delayMs);
    };

    const flushDirtySync = () => {
      if (!auth.currentUser || auth.currentUser.uid !== user.uid) return;
      if (Object.keys(dirtyPrivate).length === 0 && Object.keys(dirtyPublic).length === 0) return;

      const nowIso = new Date().toISOString();
      const displayName = (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120);
      const photoURL = sanitizePhotoUrl(user.photoURL);

      const snapshotPrivate = { ...dirtyPrivate };
      const snapshotPublic = { ...dirtyPublic };

      const privatePayload: Record<string, unknown> = {
        ...snapshotPrivate,
        uid: user.uid,
        displayName,
        photoURL,
        updatedAt: nowIso,
      };
      const publicPayload: Record<string, unknown> | null =
        Object.keys(snapshotPublic).length > 0
          ? {
              ...snapshotPublic,
              uid: user.uid,
              displayName,
              photoURL,
              movieReviews: deleteField(),
              watchedMovies: deleteField(),
              libraryStatuses: deleteField(),
              updatedAt: nowIso,
            }
          : null;

      Object.keys(snapshotPrivate).forEach((k) => delete dirtyPrivate[k]);
      Object.keys(snapshotPublic).forEach((k) => delete dirtyPublic[k]);

      setDoc(doc(db, 'users', user.uid), privatePayload, {
        mergeFields: Object.keys(privatePayload),
      })
        .then(() => {
          retryAttempts = 0;
          setSyncStatus('synced');
        })
        .catch((err) => {
          console.error('Error syncing to Firestore:', err);
          Object.entries(snapshotPrivate).forEach(([k, v]) => {
            if (!(k in dirtyPrivate)) dirtyPrivate[k] = v;
          });
          setSyncStatus('error', 'Could not sync your library. Retrying…');
          scheduleRetry();
        });

      if (publicPayload) {
        setDoc(doc(db, 'public_profiles', user.uid), publicPayload, {
          mergeFields: Object.keys(publicPayload),
        }).catch(() => {
          Object.entries(snapshotPublic).forEach(([k, v]) => {
            if (!(k in dirtyPublic)) dirtyPublic[k] = v;
          });
          scheduleRetry();
        });
      }
    };

    const handlePageHide = () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      flushDirtySync();
    };

    window.addEventListener('pagehide', handlePageHide);

    const unsubRemote = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists() || isHydratingRef.current) return;
        const data = snap.data();
        const local = useStore.getState();
        const pending = Object.keys(dirtyPrivate).length > 0;
        const mergedRemovedWatchlist = mergeTombstones(local.watchlistRemoved, data.watchlistRemoved);
        const mergedRemovedEpisodes = mergeTombstones(local.episodeRemoved, data.episodeRemoved);
        const mergedWatchlist = mergeWatchlists(
          local.watchlist,
          data.watchlist,
          local.watchlistRemoved,
          data.watchlistRemoved
        );
        const mergedEpisodes = mergeWatchedEpisodes(
          local.watchedEpisodes,
          data.watchedEpisodes,
          local.episodeRemoved,
          data.episodeRemoved
        );

        const nextLists = pending && dirtyPrivate.customLists
          ? local.customLists
          : (Array.isArray(data.customLists) ? data.customLists : local.customLists);
        const nextReviews = pending && dirtyPrivate.movieReviews
          ? local.movieReviews
          : mergeRecordMaps(local.movieReviews, data.movieReviews, false);
        const nextMovies = pending && dirtyPrivate.watchedMovies
          ? local.watchedMovies
          : mergeRecordMaps(local.watchedMovies, data.watchedMovies, false);

        const changed =
          JSON.stringify(mergedWatchlist) !== JSON.stringify(local.watchlist) ||
          JSON.stringify(mergedEpisodes) !== JSON.stringify(local.watchedEpisodes) ||
          JSON.stringify(mergedRemovedWatchlist) !== JSON.stringify(local.watchlistRemoved) ||
          JSON.stringify(mergedRemovedEpisodes) !== JSON.stringify(local.episodeRemoved) ||
          JSON.stringify(nextLists) !== JSON.stringify(local.customLists) ||
          JSON.stringify(nextReviews) !== JSON.stringify(local.movieReviews) ||
          JSON.stringify(nextMovies) !== JSON.stringify(local.watchedMovies);

        if (!changed) return;

        isHydratingRef.current = true;
        local.setStoreData(mergedWatchlist, mergedEpisodes, nextLists, nextReviews as typeof local.movieReviews, {
          watchedMovies: nextMovies as typeof local.watchedMovies,
          showPlaylists: pending && dirtyPrivate.showPlaylists ? local.showPlaylists : (data.showPlaylists || local.showPlaylists),
          libraryStatuses: pending && dirtyPrivate.libraryStatuses ? local.libraryStatuses : (data.libraryStatuses || local.libraryStatuses),
          rewatchCounts: pending && dirtyPrivate.rewatchCounts ? local.rewatchCounts : (data.rewatchCounts || local.rewatchCounts),
          watchHistory: pending && dirtyPrivate.watchHistory ? local.watchHistory : (data.watchHistory || local.watchHistory),
          movieWatchLogs: pending && dirtyPrivate.movieWatchLogs ? local.movieWatchLogs : (data.movieWatchLogs || local.movieWatchLogs),
          showRatings: pending && dirtyPrivate.showRatings ? local.showRatings : (data.showRatings || local.showRatings),
          themePreference: data.themePreference || local.themePreference,
          hideSpoilers: data.hideSpoilers ?? local.hideSpoilers,
          myProviders: data.myProviders || local.myProviders,
          watchlistPublic: Boolean(data.watchlistPublic),
          watchlistRemoved: mergedRemovedWatchlist,
          episodeRemoved: mergedRemovedEpisodes,
        });
        queueMicrotask(() => {
          isHydratingRef.current = false;
        });
      },
      () => setSyncStatus('error', 'Live sync is unavailable right now.')
    );

    return () => {
      unsubStore();
      unsubRemote();
      window.removeEventListener('bp:hidden-comments-changed', onHiddenChanged);
      window.removeEventListener('pagehide', handlePageHide);
      if (debounceTimer) clearTimeout(debounceTimer);
      if (retryTimer) clearTimeout(retryTimer);
      flushDirtySync();
    };
  }, [user, profileError]);

  const completeOnboarding = async (profileData?: OnboardingProfileData) => {
    if (!user) return;
    try {
      const userRef = doc(db, 'users', user.uid);
      const publicProfileRef = doc(db, 'public_profiles', user.uid);
      const nowIso = new Date().toISOString();

      if (profileData) {
        const safePhoto = sanitizePhotoUrl(profileData.photoURL);
        const safeName = (profileData.displayName || 'BingePulse Viewer').trim().slice(0, 120);
        await updateProfile(user, {
          displayName: safeName,
          photoURL: safePhoto || null,
        });

        await setDoc(
          userRef,
          {
            uid: user.uid,
            onboardingComplete: true,
            dob: profileData.dob,
            languages: profileData.languages,
            likedGenres: profileData.genres,
            displayName: safeName,
            photoURL: safePhoto,
            updatedAt: nowIso,
          },
          { merge: true }
        );

        await setDoc(
          publicProfileRef,
          {
            uid: user.uid,
            displayName: safeName,
            photoURL: safePhoto,
            likedGenres: profileData.genres,
            updatedAt: nowIso,
          },
          { merge: true }
        ).catch(() => {});
      } else {
        await setDoc(
          userRef,
          { uid: user.uid, onboardingComplete: true, updatedAt: nowIso },
          { merge: true }
        );
      }

      setOnboardingComplete(true);
    } catch (err: unknown) {
      console.error('Failed to complete onboarding:', err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, onboardingComplete, profileError, retryProfileLoad, completeOnboarding }}>
      {children}
    </AuthContext.Provider>
  );
}
