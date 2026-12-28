import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, onValue, update, get, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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

const EMPTY_ROOM_TTL_MS = 5 * 60 * 1000; // 5 minutes sans joueur en ligne
let heartbeatTimer = null;

const PLAYER_COLORS = [
  "#38bdf8", "#f43f5e", "#a855f7", "#facc15",
  "#2dd4bf", "#fb923c", "#84cc16", "#e879f9"
];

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

function isMaster() {
  return Boolean(roomState && roomState.master === myName);
}

function isHost() {
  return Boolean(roomState && roomState.host === myName);
}

// Mélange aléatoire (Fisher-Yates) : ex [3, 1, 5, 4, 2]
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Génère un cycle aléatoire de joueurs sans recommencer par le dernier Maître
function createTurnOrder(playersObj, lastMaster = "") {
  const names = Object.keys(playersObj || {});
  if (names.length <= 1) return names;

  let order = shuffleArray(names);
  if (lastMaster && order[0] === lastMaster) {
    // Échange le premier avec le dernier pour ne jamais enchaîner deux fois le même
    [order[0], order[order.length - 1]] = [order[order.length - 1], order[0]];
  }
  return order;
}

// Passe au Maître suivant dans la file aléatoire (chacun son tour, sans répétition)
function advanceMasterTurn(data) {
  const playersObj = data.players || {};
  const validNames = Object.keys(playersObj);
  if (validNames.length === 0) return { master: "", turnOrder: [], turnIndex: 0 };

  let order = Array.isArray(data.turnOrder)
    ? data.turnOrder.filter((n) => validNames.includes(n))
    : [];
  let idx = (typeof data.turnIndex === "number" ? data.turnIndex : -1) + 1;

  if (order.length === 0 || idx >= order.length) {
    order = createTurnOrder(playersObj, data.master);
    idx = 0;
  }

  return {
    master: order[idx],
    turnOrder: order,
    turnIndex: idx
  };
}

function pickRandomTheme(currentTheme) {
  const pool = THEMES.filter((t) => t !== currentTheme);
  return pool[Math.floor(Math.random() * pool.length)];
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
const needlesLayer = document.getElementById("needlesLayer");
const playerSliderZone = document.getElementById("playerSliderZone");
const guessSlider = document.getElementById("guessSlider");
const guessValueLabel = document.getElementById("guessValueLabel");
const validateGuessBtn = document.getElementById("validateGuessBtn");
const statusMsg = document.getElementById("statusMsg");

const masterPanel = document.getElementById("masterPanel");
const clueInput = document.getElementById("clueInput");
const sendClueBtn = document.getElementById("sendClueBtn");
const randomThemeBtn = document.getElementById("randomThemeBtn");
const customThemeInput = document.getElementById("customTheme");
const setThemeBtn = document.getElementById("setThemeBtn");
const spinBtn = document.getElementById("spinBtn");
const revealScoreBtn = document.getElementById("revealScoreBtn");
const nextRoundBtn = document.getElementById("nextRoundBtn");

const randomMasterBtn = document.getElementById("randomMasterBtn");
const takeMasterBtn = document.getElementById("takeMasterBtn");
const leaderboard = document.getElementById("leaderboard");

function calcPoints(target, guess) {
  const diff = Math.abs(target - guess);
  if (diff <= 5) return 4;
  if (diff <= 12) return 3;
  if (diff <= 20) return 2;
  return 0;
}

function getNextColor(existingPlayers) {
  const used = Object.values(existingPlayers || {}).map((p) => p.color);
  const available = PLAYER_COLORS.find((c) => !used.includes(c));
  return available || PLAYER_COLORS[used.length % PLAYER_COLORS.length];
}

function resetPlayersValidation(playersObj) {
  const updates = {};
  for (const name of Object.keys(playersObj || {})) {
    updates[`players/${name}/validated`] = false;
  }
  return updates;
}

// Bannir un joueur (réservé au créateur du salon)
async function banPlayer(targetName) {
  if (!isHost() || !roomState || targetName === myName) return;

  const updates = {
    [`players/${targetName}`]: null,
    [`online/${targetName}`]: null,
    [`banned/${targetName}`]: true,
    statusText: `🚫 ${targetName} a été banni du salon.`
  };

  // Si le joueur banni était Maître, on passe au suivant dans l'ordre aléatoire
  if (roomState.master === targetName) {
    const remainingPlayers = { ...(roomState.players || {}) };
    delete remainingPlayers[targetName];
    const next = advanceMasterTurn({ ...roomState, players: remainingPlayers });
    updates.master = next.master;
    updates.turnOrder = next.turnOrder;
    updates.turnIndex = next.turnIndex;
  }

  await update(ref(db, `wavelength/${roomId}`), updates);
}

function revealAndScore(data) {
  if (!data || data.revealed) return;
  const updates = {};
  const players = data.players || {};
  const summary = [];

  for (const [name, info] of Object.entries(players)) {
    if (name === data.master) continue;
    const pts = calcPoints(data.target, info.guess ?? 90);
    updates[`players/${name}/score`] = (info.score || 0) + pts;
    summary.push(`${name} (+${pts})`);
  }

  updates.revealed = true;
  updates.statusText = `Cible à ${data.target}° ! ${summary.join(" • ") || "Aucun joueur"}`;
  update(ref(db, `wavelength/${roomId}`), updates);
}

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

function renderNeedles(data, master) {
  needlesLayer.innerHTML = "";
  const players = data.players || {};

  if (data.revealed) {
    for (const [name, info] of Object.entries(players)) {
      if (name === data.master) continue;
      const el = document.createElement("div");
      el.className = "needle";
      el.style.background = info.color || "#ffffff";
      el.style.transform = `translateX(-50%) rotate(${(info.guess ?? 90) - 90}deg)`;
      el.title = `${name} (${info.guess ?? 90}°)`;
      needlesLayer.appendChild(el);
    }
  } else if (!master && players[myName]) {
    const me = players[myName];
    const el = document.createElement("div");
    el.className = "needle";
    el.style.background = me.color || "#ffffff";
    el.style.transform = `translateX(-50%) rotate(${(me.guess ?? 90) - 90}deg)`;
    needlesLayer.appendChild(el);
  }
}

function updateUI(data) {
  // Si j'ai été banni par l'hôte, je suis expulsé immédiatement
  if (data.banned && data.banned[myName]) {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    alert("Tu as été banni de ce salon.");
    location.reload();
    return;
  }

  roomState = data;
  const started = Boolean(data.started);
  const host = isHost();

  lobbyScreen.classList.add("hidden");
  waitingScreen.classList.toggle("hidden", started);
  gameScreen.classList.toggle("hidden", !started);

  const playersObj = data.players || {};
  const playerNames = Object.keys(playersObj);

  if (!started) {
    waitingRoomBadge.textContent = `Salon : ${roomId}`;
    waitingPlayersList.innerHTML = "";
    playerNames.forEach((name) => {
      const info = playersObj[name];
      const li = document.createElement("li");
      li.className = "leaderboard-item";
      const isCreator = name === data.host;
      li.innerHTML = `
        <div class="player-info">
          <span class="color-dot" style="background:${info.color || "#fff"}"></span>
          <strong>${name}</strong>
          ${isCreator ? '<span class="player-meta">🛠️ Hôte</span>' : ""}
        </div>
        <div class="player-actions">
          <span class="player-meta">${name === myName ? "Toi" : "Prêt"}</span>
          ${host && name !== myName ? `<button class="btn-ban" data-ban="${name}">🚫 Ban</button>` : ""}
        </div>
      `;
      waitingPlayersList.appendChild(li);
    });

    waitingPlayersList.querySelectorAll("[data-ban]").forEach((btn) => {
      btn.addEventListener("click", () => banPlayer(btn.dataset.ban));
    });
    return;
  }

  const master = isMaster();

  roomBadge.textContent = `Salon : ${roomId}`;
  roleBadge.textContent = master ? "👑 Maître du jeu" : "🎮 Joueur";
  roleBadge.classList.toggle("master", master);

  masterPanel.classList.toggle("hidden", !master);
  playerSliderZone.classList.toggle("hidden", master);
  nextRoundBtn.classList.toggle("hidden", !data.revealed);
  revealScoreBtn.classList.toggle("hidden", Boolean(data.revealed));

  themeTitle.textContent = data.theme || "En attente...";
  clueText.textContent = data.clue ? `"${data.clue}"` : "Le Maître réfléchit à son indice...";

  renderWheel(data.target ?? 90);
  wheelCover.classList.toggle("hidden-cover", master || data.revealed);
  renderNeedles(data, master);

  const myInfo = playersObj[myName] || { guess: 90, validated: false };
  guessSlider.value = myInfo.guess ?? 90;
  guessValueLabel.textContent = `${myInfo.guess ?? 90}°`;
  guessSlider.disabled = Boolean(myInfo.validated || data.revealed);
  validateGuessBtn.disabled = Boolean(myInfo.validated || data.revealed);
  validateGuessBtn.textContent = myInfo.validated ? "✅ Choix validé" : "Valider mon choix";

  statusMsg.textContent = data.statusText || "";

  const playersArr = Object.entries(playersObj).map(([name, info]) => ({
    name,
    score: info.score || 0,
    guess: info.guess ?? 90,
    color: info.color || "#ffffff",
    validated: Boolean(info.validated)
  }));
  playersArr.sort((a, b) => b.score - a.score);

  leaderboard.innerHTML = "";
  playersArr.forEach((p, idx) => {
    const li = document.createElement("li");
    li.className = "leaderboard-item" + (p.name === data.master ? " is-master" : "");
    let tag = "";
    if (p.name === data.master) tag = "👑 Maître";
    else if (data.revealed) tag = `${p.guess}°`;
    else tag = p.validated ? "✅ Validé" : "⏳ Choisit...";

    li.innerHTML = `
      <div class="player-info">
        <span class="color-dot" style="background:${p.color}"></span>
        <strong>#${idx + 1} ${p.name}</strong>
        <span class="player-meta">${tag}</span>
      </div>
      <div class="player-actions">
        <span class="player-score">${p.score} pts</span>
        ${host && p.name !== myName ? `<button class="btn-ban" data-ban="${p.name}">🚫 Ban</button>` : ""}
      </div>
    `;
    leaderboard.appendChild(li);
  });

  leaderboard.querySelectorAll("[data-ban]").forEach((btn) => {
    btn.addEventListener("click", () => banPlayer(btn.dataset.ban));
  });
}

// Connexion -> Salon d'attente + reset auto après 5 min sans joueur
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

  const onlineCount = existing?.online ? Object.keys(existing.online).length : 0;
  const lastActive = existing?.lastActive || 0;
  const isExpired = existing && onlineCount === 0 && (now - lastActive > EMPTY_ROOM_TTL_MS);

  // Vérifier si le joueur est banni de ce salon (s'il n'a pas expiré)
  if (existing && !isExpired && existing.banned && existing.banned[myName]) {
    lobbyError.textContent = "Tu as été banni de ce salon.";
    return;
  }

  if (!snap.exists() || isExpired) {
    await set(roomRef, {
      lastActive: now,
      host: myName,
      started: false,
      theme: pickRandomTheme(""),
      clue: "",
      target: Math.floor(Math.random() * 141) + 20,
      revealed: false,
      master: "",
      turnOrder: [],
      turnIndex: 0,
      statusText: "",
      online: { [myName]: true },
      players: {
        [myName]: { score: 0, guess: 90, validated: false, color: PLAYER_COLORS[0] }
      }
    });
  } else {
    const existingPlayers = existing.players || {};
    const playerData = existingPlayers[myName] || {
      score: 0,
      guess: 90,
      validated: false,
      color: getNextColor(existingPlayers)
    };
    if (!playerData.color) playerData.color = getNextColor(existingPlayers);
    const updates = {
      lastActive: now,
      [`online/${myName}`]: true,
      [`players/${myName}`]: playerData
    };
    if (!existing.host) updates.host = myName;
    await update(ref(db, `wavelength/${roomId}`), updates);
  }

  const myOnlineRef = ref(db, `wavelength/${roomId}/online/${myName}`);
  onDisconnect(myOnlineRef).remove();

  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(() => {
    update(ref(db, `wavelength/${roomId}`), { lastActive: Date.now() });
  }, 30000);

  onValue(roomRef, (snapshot) => {
    const data = snapshot.val();
    if (data) updateUI(data);
  });
});

// Lancer la partie -> crée l'ordre aléatoire (ex: [3, 1, 5, 4, 2])
startGameBtn.addEventListener("click", () => {
  const players = roomState?.players || {};
  const turnOrder = createTurnOrder(players);
  if (turnOrder.length === 0) return;

  const firstMaster = turnOrder[0];
  update(ref(db, `wavelength/${roomId}`), {
    started: true,
    master: firstMaster,
    turnOrder,
    turnIndex: 0,
    theme: pickRandomTheme(roomState?.theme),
    target: Math.floor(Math.random() * 141) + 20,
    clue: "",
    revealed: false,
    statusText: `🎲 ${firstMaster} commence en Maître du jeu !`,
    ...resetPlayersValidation(players)
  });
});

async function leaveRoom() {
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  if (roomId && myName) {
    await update(ref(db, `wavelength/${roomId}`), {
      [`online/${myName}`]: null,
      lastActive: Date.now()
    });
  }
  location.reload();
}

waitingLeaveBtn.addEventListener("click", leaveRoom);
leaveBtn.addEventListener("click", leaveRoom);

// --- ACTIONS RÉSERVÉES AU MAÎTRE UNIQUEMENT ---
sendClueBtn.addEventListener("click", () => {
  if (!isMaster()) return;
  const clue = clueInput.value.trim();
  if (!clue) return;
  update(ref(db, `wavelength/${roomId}`), {
    clue,
    statusText: "Indice envoyé ! Placez votre curseur et validez."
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
  update(ref(db, `wavelength/${roomId}`), {
    theme: pickRandomTheme(roomState?.theme),
    clue: "",
    statusText: ""
  });
});

spinBtn.addEventListener("click", () => {
  if (!isMaster()) return;
  const newTarget = Math.floor(Math.random() * 141) + 20;
  update(ref(db, `wavelength/${roomId}`), {
    theme: pickRandomTheme(roomState?.theme),
    target: newTarget,
    clue: "",
    revealed: false,
    statusText: "Nouvelle manche ! Écris ton indice.",
    ...resetPlayersValidation(roomState.players)
  });
});

revealScoreBtn.addEventListener("click", () => {
  if (!isMaster() || !roomState || roomState.revealed) return;
  revealAndScore(roomState);
});

// Tour suivant -> passe au joueur suivant dans l'ordre aléatoire
nextRoundBtn.addEventListener("click", () => {
  if (!isMaster() || !roomState) return;
  const next = advanceMasterTurn(roomState);
  const newTarget = Math.floor(Math.random() * 141) + 20;

  update(ref(db, `wavelength/${roomId}`), {
    master: next.master,
    turnOrder: next.turnOrder,
    turnIndex: next.turnIndex,
    theme: pickRandomTheme(roomState.theme),
    target: newTarget,
    clue: "",
    revealed: false,
    statusText: `⏭️ Tour suivant ! C'est au tour de ${next.master} d'être Maître !`,
    ...resetPlayersValidation(roomState.players)
  });
});

// --- ACTIONS JOUEUR ---
guessSlider.addEventListener("input", () => {
  if (isMaster() || roomState?.players?.[myName]?.validated || roomState?.revealed) return;
  const val = Number(guessSlider.value);
  guessValueLabel.textContent = `${val}°`;
  update(ref(db, `wavelength/${roomId}/players/${myName}`), { guess: val });
});

validateGuessBtn.addEventListener("click", async () => {
  if (isMaster() || !roomState || roomState.revealed) return;
  const val = Number(guessSlider.value);
  await update(ref(db, `wavelength/${roomId}/players/${myName}`), {
    guess: val,
    validated: true
  });

  const snap = await get(ref(db, `wavelength/${roomId}`));
  const latest = snap.val();
  if (!latest || latest.revealed) return;

  const guessers = Object.entries(latest.players || {}).filter(([n]) => n !== latest.master);
  const allValidated = guessers.length > 0 && guessers.every(([, info]) => info.validated);

  if (allValidated) {
    revealAndScore(latest);
  }
});

// --- CHANGEMENT DE MAÎTRE ---
randomMasterBtn.addEventListener("click", () => {
  if (!roomState) return;
  const next = advanceMasterTurn(roomState);
  const newTarget = Math.floor(Math.random() * 141) + 20;
  update(ref(db, `wavelength/${roomId}`), {
    master: next.master,
    turnOrder: next.turnOrder,
    turnIndex: next.turnIndex,
    theme: pickRandomTheme(roomState?.theme),
    target: newTarget,
    clue: "",
    revealed: false,
    statusText: `🎲 C'est au tour de ${next.master} d'être Maître !`,
    ...resetPlayersValidation(roomState.players)
  });
});

takeMasterBtn.addEventListener("click", () => {
  update(ref(db, `wavelength/${roomId}`), {
    master: myName,
    statusText: `👑 ${myName} est maintenant le Maître.`,
    ...resetPlayersValidation(roomState.players)
  });
});

// --- BOUTON CACHER / AFFICHER LES PHOTOS ---
const togglePhotosBtn = document.getElementById("togglePhotosBtn");
const sidePhotoCols = document.querySelectorAll(".side-photos-col");
let photosHidden = false;

togglePhotosBtn.addEventListener("click", () => {
  photosHidden = !photosHidden;
  sidePhotoCols.forEach((col) => col.classList.toggle("hidden", photosHidden));
  togglePhotosBtn.textContent = photosHidden ? "👀 Afficher photos" : "🙈 Cacher photos";
});
