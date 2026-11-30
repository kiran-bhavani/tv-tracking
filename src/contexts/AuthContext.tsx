"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, onAuthStateChanged, updateProfile } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { cacheManager } from '@/lib/cache';
import { useStore } from '@/store/useStore';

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
      const isInitialOrChange = prevUid !== (newUser?.uid ?? null);

      if (isInitialOrChange) {
        setLoading(true);
      }

      currentUidRef.current = newUser?.uid || null;
      setUser(newUser);

      // Clear local watch state & cached user data on explicit sign-out or user switch
      if (!newUser && prevUid) {
        isHydratingRef.current = true;
        try {
          useStore.getState().resetStore();
          cacheManager.clearAll();
          setOnboardingComplete(false);
        } finally {
          isHydratingRef.current = false;
        }
      }

      if (newUser && isInitialOrChange) {
        const userRef = doc(db, 'users', newUser.uid);
        const publicProfileRef = doc(db, 'public_profiles', newUser.uid);
        try {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const data = userSnap.data();
            setOnboardingComplete(Boolean(data.onboardingComplete));
            isHydratingRef.current = true;
            try {
              useStore.getState().setStoreData(
                data.watchlist || {},
                data.watchedEpisodes || {},
                data.customLists || [],
                data.movieReviews || {},
                {
                  watchedMovies: data.watchedMovies,
                  showPlaylists: data.showPlaylists,
                  libraryStatuses: data.libraryStatuses,
                  rewatchCounts: data.rewatchCounts,
                  themePreference: data.themePreference,
                  hideSpoilers: data.hideSpoilers,
                  myProviders: data.myProviders,
                }
              );
            } finally {
              // Allow React/Zustand synchronous subscriber flush before unguarding
              queueMicrotask(() => {
                isHydratingRef.current = false;
              });
            }

            // Ensure public_profiles stays in sync cleanly without leaking PII
            const state = useStore.getState();
            setDoc(
              publicProfileRef,
              {
                uid: newUser.uid,
                displayName: (data.displayName || newUser.displayName || newUser.email?.split('@')[0] || 'User').slice(0, 120),
                photoURL: sanitizePhotoUrl(data.photoURL ?? newUser.photoURL),
                watchlist: state.watchlist,
                movieReviews: state.movieReviews,
                watchedMovies: state.watchedMovies,
                libraryStatuses: state.libraryStatuses,
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            ).catch(() => {});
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

      debounceTimer = setTimeout(() => {
        const nowIso = new Date().toISOString();
        const displayName = (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120);
        const photoURL = sanitizePhotoUrl(user.photoURL);

        const privatePayload = {
          ...dirtyPrivate,
          uid: user.uid,
          displayName,
          photoURL,
          updatedAt: nowIso,
        };
        const publicPayload = Object.keys(dirtyPublic).length > 0
          ? {
              ...dirtyPublic,
              uid: user.uid,
              displayName,
              photoURL,
              updatedAt: nowIso,
            }
          : null;

        Object.keys(dirtyPrivate).forEach((k) => delete dirtyPrivate[k]);
        Object.keys(dirtyPublic).forEach((k) => delete dirtyPublic[k]);

        setDoc(doc(db, 'users', user.uid), privatePayload, { merge: true }).catch((err) =>
          console.error("Error syncing to Firestore:", err)
        );
        if (publicPayload) {
          setDoc(doc(db, 'public_profiles', user.uid), publicPayload, { merge: true }).catch(() => {});
        }
      }, 1000);
    });

    return () => {
      unsubStore();
      if (debounceTimer) clearTimeout(debounceTimer);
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
        await updateProfile(user, {
          displayName: profileData.displayName,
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
            displayName: profileData.displayName,
            photoURL: safePhoto,
            updatedAt: nowIso,
          },
          { merge: true }
        );

        await setDoc(
          publicProfileRef,
          {
            uid: user.uid,
            displayName: profileData.displayName,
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
