import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";
import { getAppCheck } from "firebase-admin/app-check";
export function admin() {
  const projectId = process.env.FIREBASE_PROJECT_ID,
    clientEmail = process.env.FIREBASE_CLIENT_EMAIL,
    privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (!projectId || !clientEmail || !privateKey)
    throw new Error("Firebase server configuration missing");
  const app =
    getApps()[0] ??
    initializeApp({
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      credential: cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, "\n"),
      }),
    });
  return {
    db: getFirestore(app),
    check: getAppCheck(app),
    auth: getAuth(app),
    bucket: getStorage(app).bucket(),
  };
}
