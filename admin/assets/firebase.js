/**
 * Firebase JS SDK bootstrap (modular v10, loaded straight from gstatic so the
 * panel needs no build step and no node_modules).
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, DATABASE_ID } from "./config.js";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Second argument is the database id — the project uses a named database.
export const db = getFirestore(app, DATABASE_ID);
