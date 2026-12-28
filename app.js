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

const ROOM_TTL_MS = 24 * 60 * 60 * 1000; // 24 heures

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

// Sécurité : vérifie si je suis bien le Maître actuel
function isMaster() {
  return Boolean(roomState && roomState.master === myName);
}

// DOM
const lobbyScreen = document.getElementById("lobbyScreen");
const waitingScreen = document.getElementById("waitingScreen");
const gameScreen = document.getElementById("gameScreen");

const playerNameInput = document.getElementById("playerNameInput");
const roomCodeInput = document.getElementById("roomCodeInput");
const joinBtn = document.getElementById("joinBtn");
const lobbyError = document.getElementById("lobbyError");

const waitingRoomBadge = document.getElementById("waitingRoomBadge");
const waitingLeaveBtn = document.getElementById("waitingLeaveBtn");
const waitingPlayersList = document.getElementById("waitingPlayersList");
const startGameBtn = document.getElementById("startGameBtn");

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

// Scoring resserré : 4 / 3 / 2 pts
function calcPoints(target, guess) {
  const diff = Math.abs(target - guess);
  if (diff <= 5) return 4;
  if (diff <= 12) return 3;
  if (diff <= 20) return 2;
  return 0;
}

// Demi-roue alignée sur from 270deg (0° = gauche, 90° = haut, 180° = droite)
function renderWheel(targetDeg) {
  const c = Math.max(0, Math.min(180, targetDeg));
  const stop = (val) => `${Math.max(0, Math.min(180, val))}deg`;

  wheelBg.style.background = `conic-gradient(
    from 270deg,
    #232834 0deg ${stop(c - 20)},
    #ef4444 ${stop(c - 20)} ${stop(c - 12)},
    #f97316 ${stop(c - 12)} ${stop(c - 5)},
    #22c55e ${stop(c - 5)} ${stop(c + 5)},
    #f97316 ${stop(c + 5)} ${stop(c + 12)},
    #ef4444 ${stop(c + 12)} ${stop(c + 20)},
    #232834 ${stop(c + 20)} 180deg,
    #232834 180deg 360deg
  )`;
}

function updateUI(data) {
  roomState = data;
  const started = Boolean(data.started);

  // Bascule entre Salon d'attente et Jeu
  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.toggle("hidden", started);
  gameScreen.classList.toggle("hidden", !started);

  const playersObj = data.players || {};
  const playerNames = Object.keys(playersObj);

  if (!started) {
    waitingRoomBadge.textContent = `Salon : ${roomId}`;
    waitingPlayersList.innerHTML = "";
    playerNames.forEach((name) => {
      const li = document.createElement("li");
      li.className = "leaderboard-item";
      li.innerHTML = `<strong>${name}</strong><span class="player-meta">${name === myName ? "Toi" : "Prêt"}</span>`;
      waitingPlayersList.appendChild(li);
    });
    return;
  }

  const master = isMaster();

  roomBadge.textContent = `Salon : ${roomId}`;
  roleBadge.textContent = master ? "👑 Maître du jeu" : "🎮 Joueur";
  roleBadge.classList.toggle("master", master);

  // Panneau strictement réservé au Maître, curseur réservé aux Joueurs
  masterPanel.classList.toggle("hidden", !master);
  playerSliderZone.classList.toggle("hidden", master);

  themeTitle.textContent = data.theme || "En attente...";
  clueText.textContent = data.clue ? `"${data.clue}"` : "Le Maître réfléchit à son indice...";

  renderWheel(data.target ?? 90);
  if (master || data.revealed) {
    wheelCover.classList.add("hidden-cover");
  } else {
    wheelCover.classList.remove("hidden-cover");
  }

  const myGuess = playersObj[myName]?.guess ?? 90;
  guessSlider.value = myGuess;
  guessValueLabel.textContent = `${myGuess}°`;
  needle.style.transform = `translateX(-50%) rotate(${myGuess - 90}deg)`;

  statusMsg.textContent = data.statusText || "";

  const playersArr = Object.entries(playersObj).map(([name, info]) => ({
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

// Connexion -> arrive d'abord dans le salon d'attente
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
  const now = Date.now();
  const existing = snap.exists() ? snap.val() : null;
  const isExpired = existing && (!existing.createdAt || now - existing.createdAt > ROOM_TTL_MS);

  if (!snap.exists() || isExpired) {
    await set(roomRef, {
      createdAt: now,
      started: false,
      theme: THEMES[Math.floor(Math.random() * THEMES.length)],
      clue: "",
      target: Math.floor(Math.random() * 141) + 20,
      revealed: false,
      master: "",
      statusText: "",
      players: {
        [myName]: { score: 0, guess: 90 }
      }
    });
  } else {
    const playerData = existing.players?.[myName] || { score: 0, guess: 90 };
    await update(ref(db, `wavelength/${roomId}/players/${myName}`), playerData);
  }

  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (data) updateUI(data);
  });
});

// Lancer la partie depuis le salon d'attente -> tire le Maître au sort
startGameBtn.addEventListener("click", () => {
  const names = Object.keys(roomState?.players || {});
  if (names.length === 0) return;

  const chosen = names[Math.floor(Math.random() * names.length)];
  update(ref(db, `wavelength/${roomId}`), {
    started: true,
    master: chosen,
    target: Math.floor(Math.random() * 141) + 20,
    clue: "",
    revealed: false,
    statusText: `🎲 ${chosen} est le Maître du jeu !`
  });
});

waitingLeaveBtn.addEventListener("click", () => location.reload());
leaveBtn.addEventListener("click", () => location.reload());

// --- ACTIONS RÉSERVÉES AU MAÎTRE UNIQUEMENT ---
sendClueBtn.addEventListener("click", () => {
  if (!isMaster()) return;
  const clue = clueInput.value.trim();
  if (!clue) return;
  update(ref(db, `wavelength/${roomId}`), {
    clue,
    statusText: "Indice envoyé ! Placez votre curseur."
  });
  clueInput.value = "";
});

setThemeBtn.addEventListener("click", () => {
  if (!isMaster()) return;
  const val = customThemeInput.value.trim();
  if (!val) return;
  update(ref(db, `wavelength/${roomId}`), { theme: val, clue: "", statusText: "" });
  customThemeInput.value = "";
});

randomThemeBtn.addEventListener("click", () => {
  if (!isMaster()) return;
  const random = THEMES[Math.floor(Math.random() * THEMES.length)];
  update(ref(db, `wavelength/${roomId}`), { theme: random, clue: "", statusText: "" });
});

spinBtn.addEventListener("click", () => {
  if (!isMaster()) return;
  const newTarget = Math.floor(Math.random() * 141) + 20;
  update(ref(db, `wavelength/${roomId}`), {
    target: newTarget,
    clue: "",
    revealed: false,
    statusText: "Nouvelle cible générée ! Écris ton indice."
  });
});

revealScoreBtn.addEventListener("click", () => {
  if (!isMaster() || !roomState || roomState.revealed) return;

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

// --- ACTION JOUEUR (le Maître ne bouge pas le curseur) ---
guessSlider.addEventListener("input", () => {
  if (isMaster()) return;
  const val = Number(guessSlider.value);
  guessValueLabel.textContent = `${val}°`;
  needle.style.transform = `translateX(-50%) rotate(${val - 90}deg)`;
  update(ref(db, `wavelength/${roomId}/players/${myName}`), { guess: val });
});

// --- CHANGEMENT DE MAÎTRE ---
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
