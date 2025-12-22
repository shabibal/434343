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
  appId: "1:458079898672:web:75a1a6f07621b6587571f5",
  measurementId: "G-TPP1RQTFJD"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
