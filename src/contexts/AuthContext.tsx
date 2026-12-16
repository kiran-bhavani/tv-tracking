"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, onAuthStateChanged, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { cacheManager } from '@/lib/cache';
import { useStore, ThemePreference } from '@/store/useStore';
import { dedupeWatchedEpisodes } from '@/lib/utils';

function applyThemeToDom(pref: ThemePreference) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('bingepulse-color-scheme', pref);
  } catch {
    // Ignore storage errors
  }
  const resolved =
    pref === 'system'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : pref;
  document.documentElement.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', resolved);
}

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
  completeOnboarding: (profileData?: OnboardingProfileData) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  onboardingComplete: false,
  completeOnboarding: async () => {},
});

export const useAuth = () => useContext(AuthContext);

function sanitizePhotoUrl(url?: string | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed.slice(0, 2000);
  }
  return '';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  const currentUidRef = useRef<string | null>(null);
  const isHydratingRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (newUser) => {
      const prevUid = currentUidRef.current;

      // Skip unverified email/password accounts (e.g. during sign-up before signOut)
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
      }

      // Sign-out or direct account switch (uidA -> uidB): clear previous user's state cleanly
      if ((prevUid && !nextUid) || (prevUid && nextUid && prevUid !== nextUid)) {
        isHydratingRef.current = true;
        try {
          useStore.getState().resetStore();
          cacheManager.clearAll();
          setOnboardingComplete(false);
        } finally {
          isHydratingRef.current = false;
        }
      }

      currentUidRef.current = nextUid;

      if (!newUser) {
        setUser(null);
        if (isInitialOrChange) setLoading(false);
        return;
      }

      if (isInitialOrChange) {
        // Snapshot local guest items before hydrating (if signing in from guest mode, prevUid was null)
        const preAuthState = !prevUid ? useStore.getState() : null;
        const hasGuestItems = Boolean(
          preAuthState &&
            (Object.keys(preAuthState.watchlist).length > 0 ||
              Object.keys(preAuthState.watchedEpisodes).length > 0 ||
              Object.keys(preAuthState.watchedMovies).length > 0 ||
              preAuthState.customLists.length > 0)
        );

        const userRef = doc(db, 'users', newUser.uid);
        const publicProfileRef = doc(db, 'public_profiles', newUser.uid);

        try {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const data = userSnap.data();
            setOnboardingComplete(Boolean(data.onboardingComplete));

            const mergedWatchlist = hasGuestItems
              ? { ...(preAuthState!.watchlist || {}), ...(data.watchlist || {}) }
              : data.watchlist || {};
            const mergedWatchedMovies = hasGuestItems
              ? { ...(preAuthState!.watchedMovies || {}), ...(data.watchedMovies || {}) }
              : data.watchedMovies || {};
            const mergedReviews = hasGuestItems
              ? { ...(preAuthState!.movieReviews || {}), ...(data.movieReviews || {}) }
              : data.movieReviews || {};
            const mergedStatuses = hasGuestItems
              ? { ...(preAuthState!.libraryStatuses || {}), ...(data.libraryStatuses || {}) }
              : data.libraryStatuses || {};
            const mergedWatchHistory = hasGuestItems
              ? { ...(preAuthState!.watchHistory || {}), ...(data.watchHistory || {}) }
              : data.watchHistory || {};
            const mergedMovieWatchLogs = hasGuestItems
              ? { ...(preAuthState!.movieWatchLogs || {}), ...(data.movieWatchLogs || {}) }
              : data.movieWatchLogs || {};
            const mergedShowRatings = hasGuestItems
              ? { ...(preAuthState!.showRatings || {}), ...(data.showRatings || {}) }
              : data.showRatings || {};
            const mergedEpisodes: Record<number, any[]> = { ...(data.watchedEpisodes || {}) };
            if (hasGuestItems) {
              Object.entries(preAuthState!.watchedEpisodes || {}).forEach(([sid, eps]) => {
                const numId = Number(sid);
                mergedEpisodes[numId] = dedupeWatchedEpisodes([
                  ...(mergedEpisodes[numId] || []),
                  ...(eps || []),
                ]);
              });
            }
            const cloudLists = Array.isArray(data.customLists) ? data.customLists : [];
            const cloudListIds = new Set(cloudLists.map((l: any) => l.id));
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
                  showPlaylists: data.showPlaylists,
                  libraryStatuses: mergedStatuses,
                  rewatchCounts: data.rewatchCounts,
                  watchHistory: mergedWatchHistory,
                  movieWatchLogs: mergedMovieWatchLogs,
                  showRatings: mergedShowRatings,
                  themePreference: data.themePreference,
                  hideSpoilers: data.hideSpoilers,
                  myProviders: data.myProviders,
                }
              );
              if (data.themePreference) {
                applyThemeToDom(data.themePreference);
              }
            } finally {
              queueMicrotask(() => {
                isHydratingRef.current = false;
              });
            }

            // Persist merged guest items back to Firestore if guest had local items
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
                  libraryStatuses: mergedStatuses,
                  watchHistory: mergedWatchHistory,
                  movieWatchLogs: mergedMovieWatchLogs,
                  showRatings: mergedShowRatings,
                  updatedAt: nowIso,
                },
                { merge: true }
              ).catch(() => {});
              await setDoc(
                publicProfileRef,
                {
                  watchlist: mergedWatchlist,
                  watchedMovies: mergedWatchedMovies,
                  movieReviews: mergedReviews,
                  libraryStatuses: mergedStatuses,
                  watchHistory: mergedWatchHistory,
                  movieWatchLogs: mergedMovieWatchLogs,
                  showRatings: mergedShowRatings,
                  updatedAt: nowIso,
                },
                { merge: true }
              ).catch(() => {});
            }
          } else {
            setOnboardingComplete(false);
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
              themePreference: state.themePreference,
              hideSpoilers: state.hideSpoilers,
              myProviders: state.myProviders,
              onboardingComplete: false,
              createdAt: nowIso,
              updatedAt: nowIso,
            });

            await setDoc(publicProfileRef, {
              uid: newUser.uid,
              displayName,
              photoURL,
              watchlist: state.watchlist,
              movieReviews: state.movieReviews,
              watchedMovies: state.watchedMovies,
              libraryStatuses: state.libraryStatuses,
              createdAt: nowIso,
              updatedAt: nowIso,
            }).catch(() => {});
          }
        } catch (err) {
          console.error("Error fetching user data:", err);
        }
      }

      setUser(newUser);
      if (isInitialOrChange) {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Sync only dirty slices back to Firestore (debounced 1s)
  useEffect(() => {
    if (!user) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const dirtyPrivate: Record<string, unknown> = {};
    const dirtyPublic: Record<string, unknown> = {};

    const unsubStore = useStore.subscribe((state, prevState) => {
      if (isHydratingRef.current) return;

      let hasChanges = false;
      if (state.watchlist !== prevState.watchlist) {
        dirtyPrivate.watchlist = state.watchlist;
        dirtyPublic.watchlist = state.watchlist;
        hasChanges = true;
      }
      if (state.watchedEpisodes !== prevState.watchedEpisodes) {
        dirtyPrivate.watchedEpisodes = state.watchedEpisodes;
        hasChanges = true;
      }
      if (state.watchedMovies !== prevState.watchedMovies) {
        dirtyPrivate.watchedMovies = state.watchedMovies;
        dirtyPublic.watchedMovies = state.watchedMovies;
        hasChanges = true;
      }
      if (state.customLists !== prevState.customLists) {
        dirtyPrivate.customLists = state.customLists;
        hasChanges = true;
      }
      if (state.movieReviews !== prevState.movieReviews) {
        dirtyPrivate.movieReviews = state.movieReviews;
        dirtyPublic.movieReviews = state.movieReviews;
        hasChanges = true;
      }
      if (state.showPlaylists !== prevState.showPlaylists) {
        dirtyPrivate.showPlaylists = state.showPlaylists;
        hasChanges = true;
      }
      if (state.libraryStatuses !== prevState.libraryStatuses) {
        dirtyPrivate.libraryStatuses = state.libraryStatuses;
        dirtyPublic.libraryStatuses = state.libraryStatuses;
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

      if (debounceTimer) clearTimeout(debounceTimer);

      debounceTimer = setTimeout(flushDirtySync, 1000);
    });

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
              updatedAt: nowIso,
            }
          : null;

      Object.keys(snapshotPrivate).forEach((k) => delete dirtyPrivate[k]);
      Object.keys(snapshotPublic).forEach((k) => delete dirtyPublic[k]);

      // Use mergeFields so top-level map replacements actually delete removed/unwatched keys in Firestore
      setDoc(doc(db, 'users', user.uid), privatePayload, {
        mergeFields: Object.keys(privatePayload),
      }).catch((err) => {
        console.error("Error syncing to Firestore:", err);
        Object.entries(snapshotPrivate).forEach(([k, v]) => {
          if (!(k in dirtyPrivate)) dirtyPrivate[k] = v;
        });
      });

      if (publicPayload) {
        setDoc(doc(db, 'public_profiles', user.uid), publicPayload, {
          mergeFields: Object.keys(publicPayload),
        }).catch(() => {
          Object.entries(snapshotPublic).forEach(([k, v]) => {
            if (!(k in dirtyPublic)) dirtyPublic[k] = v;
          });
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

    return () => {
      unsubStore();
      window.removeEventListener('pagehide', handlePageHide);
      if (debounceTimer) clearTimeout(debounceTimer);
      flushDirtySync();
    };
  }, [user]);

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
    } catch (err: any) {
      console.error("Failed to complete onboarding:", err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, onboardingComplete, completeOnboarding }}>
      {children}
    </AuthContext.Provider>
  );
}
