"use client";
import { User, signOut } from "firebase/auth";
import { firebase } from "@/lib/firebase";
export type OwnerStatus = { uid: string; email: string };
export async function ownerRequest<T>(
  user: User,
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const token = await user.getIdToken();
  const isForm = data instanceof FormData;
  const response = await fetch(`/api/owner/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(data && !isForm ? { "Content-Type": "application/json" } : {}),
    },
    ...(data ? { body: isForm ? data : JSON.stringify(data) } : {}),
    cache: "no-store",
    signal,
  });
  if (response.status === 401) await signOut(firebase().auth);
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Unable to complete this action.");
  return result as T;
}
