import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, onValue, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// 🔧 REMPLACE CE BLOC PAR TA CONFIG FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyCnT63Hm7-FrqgABLtLJjqnyOM-IOHUb_Y",
  authDomain: "wavelength-83bd1.firebaseapp.com",
  databaseURL: "https://wavelength-83bd1-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "wavelength-83bd1",
  storageBucket: "wavelength-83bd1.firebasestorage.app",
  messagingSenderId: "266484390501",
  appId: "1:266484390501:web:494012bc8fe4b23fc1048c"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// Liste de thèmes aléatoires
const THEMES = [
  "Gâteau", "Film", "Jeu vidéo", "Super-pouvoir", "Plat de cantine",
  "Ville de France", "Animal domestique", "Chanson de soirée", "Excuse de retard",
  "Cadeau de Noël", "Objet du quotidien", "Personnage de dessin animé",
  "Sport", "Fast-food", "Série Netflix", "Boisson", "Fruit", "Légume",
  "Activité du dimanche", "Voiture", "Marque de vêtements", "YouTubeur",
  "Pokémon", "Map de jeu vidéo", "Arme de fiction", "Métier",
  "Endroit pour un premier date", "Chose à dire en plein silence",
  "Sujet de conversation", "Pire chose à oublier en vacances",
  "Application mobile", "Son de réveil", "Dessert", "Pizza",
  "Héros Marvel / DC", "Méchant de film", "Matière scolaire",
  "Pire voisin possible", "Invention", "Odeur", "Bruit agaçant",
  "Saison", "Vacances de rêve", "Animal sauvage", "Consoles de jeu",
  "Snack de ciné", "Chose effrayante", "Talent inutile",
  "Plat de fête", "Jeu de société", "Meme Internet", "Coiffure"
];

let roomId = "default";
let isMaster = false;
let currentState = {
  theme: "Gâteau",
  target: 90,
  guess: 90,
  revealed: false,
  scoreText: ""
};

// Éléments DOM
const roomCodeInput = document.getElementById("roomCode");
const joinBtn = document.getElementById("joinBtn");
const themeTitle = document.getElementById("themeTitle");
const customThemeInput = document.getElementById("customTheme");
const setThemeBtn = document.getElementById("setThemeBtn");
const randomThemeBtn = document.getElementById("randomThemeBtn");
const wheelBg = document.getElementById("wheelBg");
const wheelCover = document.getElementById("wheelCover");
const needle = document.getElementById("needle");
const guessSlider = document.getElementById("guessSlider");
const roleBtn = document.getElementById("roleBtn");
const spinBtn = document.getElementById("spinBtn");
const toggleCoverBtn = document.getElementById("toggleCoverBtn");
const scoreBtn = document.getElementById("scoreBtn");
const statusMsg = document.getElementById("statusMsg");

function renderWheel(targetDeg) {
  // Dessine les zones de score sur le demi-cercle (de -90° à +90°)
  // targetDeg est entre 0 (gauche) et 180 (droite)
  const center = 270 + targetDeg; // conic-gradient démarre en haut (0°), gauche = 270°
  wheelBg.style.background = `conic-gradient(
    from 0deg,
    #232834 0deg ${Math.max(0, center - 24)}deg,
    #f59e0b ${Math.max(0, center - 24)}deg ${Math.max(0, center - 14)}deg,
    #fb923c ${Math.max(0, center - 14)}deg ${Math.max(0, center - 6)}deg,
    #22c55e ${Math.max(0, center - 6)}deg ${center + 6}deg,
    #fb923c ${center + 6}deg ${center + 14}deg,
    #f59e0b ${center + 14}deg ${center + 24}deg,
    #232834 ${center + 24}deg 360deg
  )`;
}

function updateUI(state) {
  currentState = { ...currentState, ...state };
  themeTitle.textContent = currentState.theme;
  renderWheel(currentState.target);

  // Rotation aiguille : 0 -> -90deg (gauche), 90 -> 0deg (haut), 180 -> +90deg (droite)
  const angle = currentState.guess - 90;
  needle.style.transform = `translateX(-50%) rotate(${angle}deg)`;
  guessSlider.value = currentState.guess;

  // Afficher / cacher la roue
  if (currentState.revealed || isMaster) {
    wheelCover.classList.add("hidden");
  } else {
    wheelCover.classList.remove("hidden");
  }

  statusMsg.textContent = currentState.scoreText || "";
}

function connectRoom(id) {
  roomId = id.trim() || "default";
  const roomRef = ref(db, `wavelength/${roomId}`);
  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
      updateUI(data);
    } else {
      set(roomRef, currentState);
    }
  });
}

// Actions
joinBtn.addEventListener("click", () => {
  connectRoom(roomCodeInput.value);
  statusMsg.textContent = `Connecté au salon : ${roomCodeInput.value || "default"}`;
});

setThemeBtn.addEventListener("click", () => {
  const val = customThemeInput.value.trim();
  if (!val) return;
  update(ref(db, `wavelength/${roomId}`), { theme: val, scoreText: "" });
  customThemeInput.value = "";
});

randomThemeBtn.addEventListener("click", () => {
  const random = THEMES[Math.floor(Math.random() * THEMES.length)];
  update(ref(db, `wavelength/${roomId}`), { theme: random, scoreText: "" });
});

guessSlider.addEventListener("input", () => {
  const val = Number(guessSlider.value);
  update(ref(db, `wavelength/${roomId}`), { guess: val });
});

roleBtn.addEventListener("click", () => {
  isMaster = !isMaster;
  roleBtn.textContent = isMaster ? "Passer en Joueur" : "Passer en Maître du jeu";
  updateUI(currentState);
});

spinBtn.addEventListener("click", () => {
  const newTarget = Math.floor(Math.random() * 141) + 20; // entre 20 et 160
  update(ref(db, `wavelength/${roomId}`), {
    target: newTarget,
    revealed: false,
    scoreText: "Nouvelle cible générée !"
  });
});

toggleCoverBtn.addEventListener("click", () => {
  update(ref(db, `wavelength/${roomId}`), { revealed: !currentState.revealed });
});

scoreBtn.addEventListener("click", () => {
  const diff = Math.abs(currentState.target - currentState.guess);
  let pts = 0;
  if (diff <= 6) pts = 4;
  else if (diff <= 14) pts = 3;
  else if (diff <= 24) pts = 2;

  update(ref(db, `wavelength/${roomId}`), {
    revealed: true,
    scoreText: `Écart : ${diff}° → ${pts} point${pts > 1 ? "s" : ""} !`
  });
});

// Connexion initiale
connectRoom("default");
