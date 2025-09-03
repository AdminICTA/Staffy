// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, enableIndexedDbPersistence } from "firebase/firestore";
import { getStorage } from "firebase/storage";


// Your web app's Firebase configuration
// IMPORTANT: Replace with your actual Firebase project configuration
const firebaseConfig = {
  apiKey: "AIzaSyBnK8GbjyFp6ORqL4Caa4nQ7WNJaYjdC8g",
  authDomain: "staffmatrix.firebaseapp.com",
  projectId: "staffmatrix",
  storageBucket: "staffmatrix.appspot.com",
  messagingSenderId: "494633148741",
  appId: "1:494633148741:web:414e8088faebfb53151e2c", // Replace this with the App ID from your Firebase console
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// Enable offline persistence
enableIndexedDbPersistence(db)
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled
      // in one tab at a time.
      console.warn('Firestore persistence failed: multiple tabs open.');
    } else if (err.code == 'unimplemented') {
      // The current browser does not support all of the
      // features required to enable persistence.
       console.warn('Firestore persistence is not available in this browser.');
    }
  });


export { app, auth, db, storage };