"use client";
import { useEffect, useState } from "react";
import { onIdTokenChanged, signOut, User } from "firebase/auth";
import { configured, firebase } from "@/lib/firebase";
export function useAccount() {
  const [state, setState] = useState<{
    user: User | null;
    owner: boolean;
    ready: boolean;
  }>({ user: null, owner: false, ready: !configured });
  useEffect(() => {
    if (!configured) return;
    let sequence = 0;
    let refreshedUid = "";
    const unsubscribe = onIdTokenChanged(firebase().auth, async (user) => {
      const version = ++sequence;
      try {
        // Refresh once per signed-in identity, so recreated/restored roles do
        // not route using an older cached token. Mark before awaiting: a forced
        // refresh can itself emit another onIdTokenChanged callback.
        const refreshClaims = !!user && refreshedUid !== user.uid;
        refreshedUid = user?.uid || "";
        const token = user ? await user.getIdTokenResult(refreshClaims) : null;
        if (version === sequence)
          setState({ user, owner: token?.claims.owner === true, ready: true });
      } catch {
        if (version === sequence)
          setState({ user: null, owner: false, ready: true });
      }
    });
    return () => {
      sequence++;
      unsubscribe();
    };
  }, []);
  return state;
}
export async function authorizedFetch(
  user: User,
  url: string,
  signal?: AbortSignal,
) {
  const token = await user.getIdToken();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal,
  });
  if (response.status === 401) {
    await signOut(firebase().auth);
    throw new Error("Your session has expired. Please sign in again.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      data.error || "Unable to load your records. Please try again.",
    );
  }
  return response;
}
