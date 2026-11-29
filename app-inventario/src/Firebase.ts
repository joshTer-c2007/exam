import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyA3NABMPrMGXs0UH0EubavTOIHNwSMHonM",
  authDomain: "evaluacion-aacdc.firebaseapp.com",
  projectId: "evaluacion-aacdc",
  storageBucket: "evaluacion-aacdc.firebasestorage.app",
  messagingSenderId: "226858449475",
  appId: "1:226858449475:web:8c31fc8c067e5ac84a32f6"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);