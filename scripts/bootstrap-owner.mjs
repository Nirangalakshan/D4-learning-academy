import { randomBytes } from "node:crypto";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
async function main() {
  const email = process.argv[2]?.trim();
  if (!email || !email.includes("@"))
    throw new Error(
      "Usage: node --env-file=.env scripts/bootstrap-owner.mjs OWNER_EMAIL",
    );
  const app = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
    }),
  });
  const auth = getAuth(app),
    db = getFirestore(app);
  let account,
    created = false;
  try {
    account = await auth.getUserByEmail(email);
  } catch (error) {
    if (error.code !== "auth/user-not-found") throw error;
    account = await auth.createUser({
      email,
      displayName: "D4 Academy Owner",
      password: randomBytes(48).toString("base64url"),
      emailVerified: false,
    });
    created = true;
  }
  try {
    await db.runTransaction(async (tx) => {
      const ref = db.doc("system/owner");
      const pin = await tx.get(ref);
      if (pin.exists && pin.data().uid !== account.uid)
        throw new Error(
          "An owner is already pinned. Owner transfer requires a separate verified recovery process.",
        );
      if (!pin.exists)
        tx.create(ref, {
          uid: account.uid,
          email,
          createdAt: FieldValue.serverTimestamp(),
        });
    });
  } catch (error) {
    if (created) await auth.deleteUser(account.uid);
    throw error;
  }
  await auth.setCustomUserClaims(account.uid, {
    ...account.customClaims,
    owner: true,
  });
  console.log("Owner account ready:", email);
  console.log("New account:", created);
  console.log(
    "Use Forgot password on /login to set your password. Then open /admin with your owner email/password. No email was sent and no password was printed.",
  );
}
main().catch((error) => {
  console.error(
    "Owner setup failed:",
    error.code || error.name || "UnknownError",
  );
  process.exitCode = 1;
});
