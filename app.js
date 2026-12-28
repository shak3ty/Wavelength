import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, onValue, update, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// 🔧 COLLE TA VRAIE CONFIG FIREBASE ICI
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
  "Saison", "Vacances de rêve", "Animal sauvage", "Console de jeu",
  "Snack de ciné", "Chose effrayante", "Talent inutile",
  "Plat de fête", "Jeu de société", "Meme Internet", "Coiffure"
];

let roomId = null;
let myName = null;
let roomState = null;

// DOM
const lobbyScreen = document.getElementById("lobbyScreen");
const gameScreen = document.getElementById("gameScreen");
const playerNameInput = document.getElementById("playerNameInput");
const roomCodeInput = document.getElementById("roomCodeInput");
const joinBtn = document.getElementById("joinBtn");
const lobbyError = document.getElementById("lobbyError");
const leaveBtn = document.getElementById("leaveBtn");

const roomBadge = document.getElementById("roomBadge");
const roleBadge = document.getElementById("roleBadge");
const themeTitle = document.getElementById("themeTitle");
const clueText = document.getElementById("clueText");

const wheelBg = document.getElementById("wheelBg");
const wheelCover = document.getElementById("wheelCover");
const needle = document.getElementById("needle");
const playerSliderZone = document.getElementById("playerSliderZone");
const guessSlider = document.getElementById("guessSlider");
const guessValueLabel = document.getElementById("guessValueLabel");
const statusMsg = document.getElementById("statusMsg");

const masterPanel = document.getElementById("masterPanel");
const clueInput = document.getElementById("clueInput");
const sendClueBtn = document.getElementById("sendClueBtn");
const randomThemeBtn = document.getElementById("randomThemeBtn");
const customThemeInput = document.getElementById("customTheme");
const setThemeBtn = document.getElementById("setThemeBtn");
const spinBtn = document.getElementById("spinBtn");
const revealScoreBtn = document.getElementById("revealScoreBtn");

const randomMasterBtn = document.getElementById("randomMasterBtn");
const takeMasterBtn = document.getElementById("takeMasterBtn");
const leaderboard = document.getElementById("leaderboard");

function calcPoints(target, guess) {
  const diff = Math.abs(target - guess);
  if (diff <= 5) return 5;
  if (diff <= 11) return 4;
  if (diff <= 18) return 3;
  if (diff <= 26) return 2;
  if (diff <= 35) return 1;
  return 0;
}

function renderWheel(targetDeg) {
  const c = 270 + targetDeg;
  wheelBg.style.background = `conic-gradient(
    from 0deg,
    #232834 0deg ${Math.max(0, c - 35)}deg,
    #ef4444 ${Math.max(0, c - 35)}deg ${Math.max(0, c - 26)}deg,
    #f97316 ${Math.max(0, c - 26)}deg ${Math.max(0, c - 18)}deg,
    #eab308 ${Math.max(0, c - 18)}deg ${Math.max(0, c - 11)}deg,
    #84cc16 ${Math.max(0, c - 11)}deg ${Math.max(0, c - 5)}deg,
    #22c55e ${Math.max(0, c - 5)}deg ${c + 5}deg,
    #84cc16 ${c + 5}deg ${c + 11}deg,
    #eab308 ${c + 11}deg ${c + 18}deg,
    #f97316 ${c + 18}deg ${c + 26}deg,
    #ef4444 ${c + 26}deg ${c + 35}deg,
    #232834 ${c + 35}deg 360deg
  )`;
}

function updateUI(data) {
  roomState = data;
  const isMaster = data.master === myName;

  roomBadge.textContent = `Salon : ${roomId}`;
  roleBadge.textContent = isMaster ? "👑 Maître du jeu" : "🎮 Joueur";
  roleBadge.classList.toggle("master", isMaster);

  // Affichage strictement séparé selon le rôle
  masterPanel.classList.toggle("hidden", !isMaster);
  playerSliderZone.classList.toggle("hidden", isMaster);

  // Thème & Indice
  themeTitle.textContent = data.theme || "En attente...";
  clueText.textContent = data.clue ? `"${data.clue}"` : "Le Maître réfléchit à son indice...";

  // Roue secrète visible uniquement pour le Maître ou une fois révélée
  renderWheel(data.target ?? 90);
  if (isMaster || data.revealed) {
    wheelCover.classList.add("hidden-cover");
  } else {
    wheelCover.classList.remove("hidden-cover");
  }

  // Aiguille
  const myGuess = data.players?.[myName]?.guess ?? 90;
  guessSlider.value = myGuess;
  guessValueLabel.textContent = `${myGuess}°`;
  needle.style.transform = `translateX(-50%) rotate(${myGuess - 90}deg)`;

  statusMsg.textContent = data.statusText || "";

  // Classement
  const playersArr = Object.entries(data.players || {}).map(([name, info]) => ({
    name,
    score: info.score || 0,
    guess: info.guess ?? 90
  }));
  playersArr.sort((a, b) => b.score - a.score);

  leaderboard.innerHTML = "";
  playersArr.forEach((p, idx) => {
    const li = document.createElement("li");
    li.className = "leaderboard-item" + (p.name === data.master ? " is-master" : "");
    const tag = p.name === data.master
      ? "👑 Maître"
      : (data.revealed ? `Choix : ${p.guess}°` : "En jeu");
    li.innerHTML = `
      <div>
        <strong>#${idx + 1} ${p.name}</strong>
        <span class="player-meta">${tag}</span>
      </div>
      <span class="player-score">${p.score} pts</span>
    `;
    leaderboard.appendChild(li);
  });
}

// Connexion
joinBtn.addEventListener("click", async () => {
  const name = playerNameInput.value.trim();
  const code = roomCodeInput.value.trim();

  if (!name || !code) {
    lobbyError.textContent = "Entre un pseudo et un code de salon.";
    return;
  }

  lobbyError.textContent = "";
  myName = name;
  roomId = code;

  const roomRef = ref(db, `wavelength/${roomId}`);
  const snap = await get(roomRef);

  if (!snap.exists()) {
    await set(roomRef, {
      theme: "Gâteau",
      clue: "",
      target: Math.floor(Math.random() * 141) + 20,
      revealed: false,
      master: myName,
      statusText: `${myName} a créé le salon !`,
      players: {
        [myName]: { score: 0, guess: 90 }
      }
    });
  } else {
    const existing = snap.val();
    const playerData = existing.players?.[myName] || { score: 0, guess: 90 };
    await update(ref(db, `wavelength/${roomId}/players/${myName}`), playerData);
  }

  lobbyScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");

  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (data) updateUI(data);
  });
});

leaveBtn.addEventListener("click", () => location.reload());

// Indice du Maître
sendClueBtn.addEventListener("click", () => {
  const clue = clueInput.value.trim();
  if (!clue) return;
  update(ref(db, `wavelength/${roomId}`), {
    clue,
    statusText: "Indice envoyé ! Placez votre curseur."
  });
  clueInput.value = "";
});

// Thèmes (depuis le panneau Maître)
setThemeBtn.addEventListener("click", () => {
  const val = customThemeInput.value.trim();
  if (!val) return;
  update(ref(db, `wavelength/${roomId}`), { theme: val, clue: "", statusText: "" });
  customThemeInput.value = "";
});

randomThemeBtn.addEventListener("click", () => {
  const random = THEMES[Math.floor(Math.random() * THEMES.length)];
  update(ref(db, `wavelength/${roomId}`), { theme: random, clue: "", statusText: "" });
});

// Curseur du Joueur
guessSlider.addEventListener("input", () => {
  const val = Number(guessSlider.value);
  guessValueLabel.textContent = `${val}°`;
  needle.style.transform = `translateX(-50%) rotate(${val - 90}deg)`;
  update(ref(db, `wavelength/${roomId}/players/${myName}`), { guess: val });
});

// Nouvelle cible (remet aussi l'indice à zéro)
spinBtn.addEventListener("click", () => {
  const newTarget = Math.floor(Math.random() * 141) + 20;
  update(ref(db, `wavelength/${roomId}`), {
    target: newTarget,
    clue: "",
    revealed: false,
    statusText: "Nouvelle cible générée ! Écris ton indice."
  });
});

// Révéler & Calculer les points
revealScoreBtn.addEventListener("click", () => {
  if (!roomState || roomState.revealed) return;

  const updates = {};
  const players = roomState.players || {};
  const summary = [];

  for (const [name, info] of Object.entries(players)) {
    if (name === roomState.master) continue;
    const pts = calcPoints(roomState.target, info.guess ?? 90);
    updates[`players/${name}/score`] = (info.score || 0) + pts;
    summary.push(`${name} (+${pts})`);
  }

  updates.revealed = true;
  updates.statusText = `Cible à ${roomState.target}° ! ${summary.join(" • ") || "Aucun joueur"}`;
  update(ref(db, `wavelength/${roomId}`), updates);
});

// Changement de Maître
randomMasterBtn.addEventListener("click", () => {
  const names = Object.keys(roomState?.players || {});
  if (names.length === 0) return;
  const chosen = names[Math.floor(Math.random() * names.length)];
  const newTarget = Math.floor(Math.random() * 141) + 20;
  update(ref(db, `wavelength/${roomId}`), {
    master: chosen,
    target: newTarget,
    clue: "",
    revealed: false,
    statusText: `🎲 ${chosen} est le nouveau Maître !`
  });
});

takeMasterBtn.addEventListener("click", () => {
  update(ref(db, `wavelength/${roomId}`), {
    master: myName,
    statusText: `👑 ${myName} est maintenant le Maître.`
  });
});
