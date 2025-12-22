// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA6ZWgZplkSvwRFp8RSZymbsddqy7z370w",
  authDomain: "webaidea-2.firebaseapp.com",
  projectId: "webaidea-2",
  storageBucket: "webaidea-2.firebasestorage.app",
  messagingSenderId: "458079898672",
  appId: "1:458079898672:web:567f77a38500c2167571f5",
  measurementId: "G-ER4MEZ5K28"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);