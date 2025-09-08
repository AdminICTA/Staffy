// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, CACHE_SIZE_UNLIMITED } from "firebase/firestore";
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
const db = initializeFirestore(app, {
  cacheSizeBytes: CACHE_SIZE_UNLIMITED
});
const storage = getStorage(app);


export { app, auth, db, storage };
