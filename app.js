// Soirée Nouvel An 2027 — Engine & Interactivity (Soirée de Garance & Valentine)
(function () {
  "use strict";

  const STORAGE_KEY = "nye_party_2027_state_v3";
  const CORE = window.PARTY_DATA_CORE;
  const MODES = window.PARTY_DATA_MODES;

  const DEFAULT_TEAMS = [
    { id: "gold", name: "🥂 Équipe Champagne", score: 0 },
    { id: "rose", name: "🔥 Équipe Minuit", score: 0 }
  ];

  // Les groupes ("valentine", "garance1", "garance2") restent 100% invisibles en mémoire
  // uniquement pour croiser intelligemment les personnes qui se connaissent moins !
  const DEFAULT_PLAYERS = [
    { name: "Valentine", clan: "valentine", present: true, inCouple: false, missionId: 0 },
    { name: "Apo", clan: "valentine", present: true, inCouple: false, missionId: 1 },
    { name: "Appoline", clan: "valentine", present: true, inCouple: false, missionId: 2 },
    { name: "Mathéo", clan: "valentine", present: true, inCouple: false, missionId: 3 },
    { name: "Lilou", clan: "valentine", present: true, inCouple: false, missionId: 4 },
    { name: "Arthur", clan: "valentine", present: true, inCouple: false, missionId: 5 },
    { name: "Jean", clan: "valentine", present: true, inCouple: false, missionId: 6 },
    { name: "Ayana", clan: "valentine", present: true, inCouple: false, missionId: 7 },
    { name: "Abellia", clan: "valentine", present: true, inCouple: false, missionId: 8 },
    { name: "Lisa", clan: "valentine", present: true, inCouple: false, missionId: 9 },
    { name: "Jade", clan: "valentine", present: true, inCouple: false, missionId: 10 },
    { name: "Eléa", clan: "valentine", present: true, inCouple: false, missionId: 11 },
    { name: "Julia", clan: "valentine", present: true, inCouple: false, missionId: 12 },
    { name: "Sarah", clan: "valentine", present: true, inCouple: false, missionId: 13 },
    { name: "Johanne", clan: "valentine", present: true, inCouple: false, missionId: 14 },
    { name: "Quentin", clan: "valentine", present: true, inCouple: false, missionId: 15 },
    { name: "Garance", clan: "garance1", present: true, inCouple: false, missionId: 16 },
    { name: "Paul", clan: "garance1", present: true, inCouple: false, missionId: 17 },
    { name: "Enzo", clan: "garance1", present: true, inCouple: false, missionId: 18 },
    { name: "Thomas", clan: "garance1", present: true, inCouple: false, missionId: 19 },
    { name: "Maxime (vdpt)", clan: "garance1", present: true, inCouple: false, missionId: 20 },
    { name: "Phoebe", clan: "garance2", present: true, inCouple: false, missionId: 21 },
    { name: "Maxou", clan: "garance2", present: true, inCouple: false, missionId: 22 },
    { name: "Maxime (glnc)", clan: "garance2", present: true, inCouple: false, missionId: 23 }
  ];

  let state = loadState();
  let activeMode = "home";
  let currentCard = null;
  let cardHistory = [];
  let activeViruses = [];
  let virusAlertMsg = null;

  // Sub-states per mode
  let todPhase = "pick";
  let todPlayerPair = null;
  let activeTimer = null;
  let missionTab = "grid";
  let revealedPassMission = null;
  let selectedGridMission = null;
  let selectedGridLabel = null;
  let dossierTab = "input";
  let dossierTagChoice = "🤐 Sans indice";
  let dossierPromptIdx = 0;
  let currentDossier = null;
  let audioCtx = null;

  function loadState() {
    const fallback = {
      setupDone: false,
      useNames: true,
      playerMode: "all", // "all" (tous les invités participent) | "custom" (sélection de qui joue) | "none" (sans prénoms)
      intensity: "1",
      autoCounter: 0,
      alcoholMode: true,
      coupleSafe: true,
      tvMode: false,
      soundOn: false,
      players: JSON.parse(JSON.stringify(DEFAULT_PLAYERS)),
      playerTurnQueue: [],
      clans: JSON.parse(JSON.stringify(DEFAULT_TEAMS)),
      seen: {},
      takenMissions: [],
      doneGridMissions: [],
      dossiers: []
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const merged = Object.assign({}, fallback, parsed, {
        players: Array.isArray(parsed.players) && parsed.players.length ? parsed.players : fallback.players,
        clans: Array.isArray(parsed.clans) && parsed.clans.length ? parsed.clans : fallback.clans
      });
      if (!merged.nhieR2) {
        if (merged.seen) delete merged.seen["nhie_3"];
        merged.nhieR2 = true;
      }
      return merged;
    } catch (_) {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function getActivePlayers() {
    if (state.playerMode === "none" || !state.useNames) return [];
    if (state.playerMode === "all") return state.players || [];
    return (state.players || []).filter((p) => p.present !== false);
  }

  // ================= AUDIO & HAPTICS =================
  function vibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  function playBeep(freq, durationMs, type) {
    if (!state.soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durationMs / 1000);
    } catch (_) {}
  }

  // ================= INTENSITY & DECK ENGINE =================
  function getEffectiveLevel() {
    if (state.intensity !== "auto") return Number(state.intensity);
    if (state.autoCounter < 10) return 1;
    if (state.autoCounter < 22) return 2;
    return 3;
  }

  function getLevelBadge(lvl) {
    if (lvl === 1) return { cls: "badge-lvl-1", label: "🥂 Soft / Brise-Glace" };
    if (lvl === 2) return { cls: "badge-lvl-2", label: "🌶️ Spicy & Dossiers" };
    return { cls: "badge-lvl-3", label: "🔥 Hard & Hot +18" };
  }

  function drawFromDeck(deckKey, pool, preferPredicate) {
    if (!pool || !pool.length) return null;
    if (!state.seen[deckKey]) state.seen[deckKey] = [];
    let seenList = state.seen[deckKey];

    let available = [];
    for (let i = 0; i < pool.length; i++) {
      if (!seenList.includes(i)) available.push(i);
    }
    if (available.length === 0) {
      state.seen[deckKey] = [];
      seenList = state.seen[deckKey];
      available = pool.map((_, idx) => idx);
    }

    let candidateIndices = available;
    if (preferPredicate) {
      const preferred = available.filter((idx) => preferPredicate(pool[idx]));
      if (preferred.length > 0) candidateIndices = preferred;
    }

    const pickIdx = candidateIndices[Math.floor(Math.random() * candidateIndices.length)];
    seenList.push(pickIdx);
    if (state.intensity === "auto") state.autoCounter++;
    saveState();

    return {
      item: pool[pickIdx],
      progress: `${seenList.length} / ${pool.length}`
    };
  }

  // ================= HIDDEN INTER-CIRCLE & COUPLE-AWARE MATCHMAKING =================
  const _kRx = /bisou|embrass|baiser|lèvres|bouche|belle et le clochard|body shot|lèche|lécher|mordre|glaçon|cou\b/i;

  function _pSkip(a, b) {
    if (!a || !b) return false;
    const x = String(a).trim().toLowerCase();
    const y = String(b).trim().toLowerCase();
    const isP = (s) => s === "paul";
    const isG = (s) => s === "enzo" || s === "thomas" || /^maxime\b/.test(s);
    return (isP(x) && isG(y)) || (isP(y) && isG(x));
  }

  function _hasKissTarget(jName) {
    const active = getActivePlayers();
    if (active.length < 2) return true;
    return active.some((p) => p.name !== jName && !_pSkip(jName, p.name));
  }

  function pickTargetFor(jObj, candidatePool) {
    const others = candidatePool.filter((p) => p.name !== jObj.name);
    if (!others.length) return null;
    // Utilisation silencieuse de la propriété clan en mémoire pour mélanger naturellement la soirée
    const diffClan = others.filter((p) => p.clan && jObj.clan && p.clan !== jObj.clan);
    const useDiff = diffClan.length > 0 && Math.random() < 0.72;
    const pool = useDiff ? diffClan : others;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function pickPlayerPair(level, requireSingles) {
    const active = getActivePlayers();
    if (active.length < 2) {
      const softTargets = [
        "une personne à qui tu n'avais jamais parlé avant ce soir",
        "quelqu'un en face de toi",
        "un(e) invité(e) que tu connais le moins ici",
        "la personne de ton choix dans le salon"
      ];
      const hotTargets = [
        "la personne célibataire de ton choix dans la pièce",
        "la personne de ton choix dans le salon",
        "quelqu'un dans la pièce qui attire ton regard",
        "un(e) invité(e) de ton choix"
      ];
      const tPool = level === 1 ? softTargets : hotTargets;
      return {
        hasNames: false,
        joueur: "le joueur actif",
        cible: tPool[Math.floor(Math.random() * tPool.length)],
        joueurInCouple: false
      };
    }

    const singles = active.filter((p) => !p.inCouple);
    if (requireSingles && state.coupleSafe && singles.length >= 2) {
      const jSingle = singles[Math.floor(Math.random() * singles.length)];
      const cSingle = pickTargetFor(jSingle, singles) || singles.find((p) => p.name !== jSingle.name);
      return {
        hasNames: true,
        joueur: jSingle.name,
        joueurInCouple: false,
        cible: cSingle.name,
        cibleInCouple: false
      };
    }

    const validNames = active.map((p) => p.name);
    state.playerTurnQueue = (state.playerTurnQueue || []).filter((n) => validNames.includes(n));
    if (state.playerTurnQueue.length === 0) {
      state.playerTurnQueue = [...validNames].sort(() => Math.random() - 0.5);
    }
    const jName = state.playerTurnQueue.shift();
    const jObj = active.find((p) => p.name === jName) || active[0];

    let cObj = null;
    if (!jObj.inCouple && state.coupleSafe && singles.length >= 2) {
      cObj = pickTargetFor(jObj, singles);
    }
    if (!cObj) {
      cObj = pickTargetFor(jObj, active) || active.find((p) => p.name !== jObj.name);
    }
    saveState();

    return {
      hasNames: true,
      joueur: jObj.name,
      joueurInCouple: Boolean(jObj.inCouple),
      cible: cObj.name,
      cibleInCouple: Boolean(cObj.inCouple)
    };
  }

  function formatCardText(rawText, level, forcedPair) {
    const hasCoupleTag = rawText.includes("{variante_couple}");
    let pair = forcedPair || pickPlayerPair(level, hasCoupleTag);

    if (pair.hasNames && _kRx.test(rawText) && _pSkip(pair.joueur, pair.cible)) {
      const active = getActivePlayers();
      const jObj = active.find((p) => p.name === pair.joueur) || { name: pair.joueur, clan: "" };
      const allowed = active.filter((p) => p.name !== pair.joueur && !_pSkip(pair.joueur, p.name));
      if (allowed.length > 0) {
        const allowedSingles = !pair.joueurInCouple && state.coupleSafe ? allowed.filter((p) => !p.inCouple) : [];
        const rep = pickTargetFor(jObj, allowedSingles.length ? allowedSingles : allowed) || allowed[0];
        pair = Object.assign({}, pair, {
          cible: rep.name,
          cibleInCouple: Boolean(rep.inCouple)
        });
      }
    }

    let txt = rawText.replace(/\s*\{variante_couple\}/g, "");

    if (!pair.hasNames) {
      txt = txt.replace(/^\{joueur\},/i, "Toi qui joues,");
    }

    txt = txt.replace(/\{joueur\}/g, pair.joueur);
    txt = txt.replace(/\{cible\}/g, pair.cible);

    const p1 = state.alcoholMode ? "1 gorgée" : "5 squats";
    const p2 = state.alcoholMode ? "2 gorgées" : "1 mini-gage";
    const p3 = state.alcoholMode ? "3 gorgées" : "1 gage du salon";
    const p4 = state.alcoholMode ? "4 gorgées (ou 1 shot !)" : "1 gros gage collectif";
    txt = txt
      .replace(/\{penalite_1\}/g, p1)
      .replace(/\{penalite_2\}/g, p2)
      .replace(/\{penalite_3\}/g, p3)
      .replace(/\{penalite_4\}/g, p4);

    txt = txt
      .replace(/\bde le\b/g, "du")
      .replace(/\bDe le\b/g, "Du")
      .replace(/\bà le\b/g, "au")
      .replace(/\bÀ le\b/g, "Au")
      .replace(/\bde ([AEIOUYÉÈÊËÀÂÎÏÔÛÙaeiouyéèêëàâîïôûù][a-zA-ZÀ-ÿ]+)/g, "d'$1")
      .replace(/\bque ([AEIOUYÉÈÊËÀÂÎÏÔÛÙaeiouyéèêëàâîïôûù][a-zA-ZÀ-ÿ]+)/g, "qu'$1");

    txt = txt.charAt(0).toUpperCase() + txt.slice(1);

    const anyCoupledInvolved = !pair.hasNames || pair.joueurInCouple || pair.cibleInCouple;
    return {
      text: txt,
      showCoupleNote: hasCoupleTag && state.coupleSafe && anyCoupledInvolved,
      pair
    };
  }

  function clearActiveTimer() {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  }

  // ================= NAVIGATION & MODE ENTRY =================
  function openMode(mode) {
    clearActiveTimer();
    activeMode = mode;
    cardHistory = [];
    currentCard = null;
    virusAlertMsg = null;

    if (mode === "chaos" || mode === "nhie" || mode === "mostLikely" || mode === "splitRoom" || mode === "chrono7") {
      nextStandardCard();
    } else if (mode === "tod") {
      prepareTodTurn();
    } else {
      render();
    }
  }

  function prepareTodTurn() {
    clearActiveTimer();
    todPhase = "pick";
    todPlayerPair = pickPlayerPair(getEffectiveLevel(), false);
    currentCard = null;
    render();
  }

  function pickTodChoice(kind) {
    const lvl = getEffectiveLevel();
    const actualKind = kind === "random" ? (Math.random() < 0.5 ? "truth" : "dare") : kind;
    const pool = MODES.tod[actualKind].filter((c) => c.level === lvl);

    const avoidRomance = actualKind === "dare" && state.coupleSafe && todPlayerPair && todPlayerPair.joueurInCouple;
    const avoidKissOnlyGroup = actualKind === "dare" && todPlayerPair && todPlayerPair.hasNames && !_hasKissTarget(todPlayerPair.joueur);
    const drawn = drawFromDeck(
      `tod_${actualKind}_${lvl}`,
      pool,
      avoidRomance || avoidKissOnlyGroup
        ? (card) =>
            (!avoidRomance || !card.text.includes("{variante_couple}")) &&
            (!avoidKissOnlyGroup || !_kRx.test(card.text))
        : null
    );

    const formatted = formatCardText(drawn.item.text, lvl, todPlayerPair);
    currentCard = {
      mode: "tod",
      kind: actualKind,
      level: lvl,
      text: formatted.text,
      showCoupleNote: formatted.showCoupleNote,
      progress: drawn.progress,
      jokerText: null
    };
    todPhase = "reveal";
    render(true);
  }

  function nextStandardCard() {
    clearActiveTimer();
    if (currentCard) {
      cardHistory.push(currentCard);
      if (cardHistory.length > 15) cardHistory.shift();
    }

    const lvl = getEffectiveLevel();
    virusAlertMsg = null;

    if (activeMode === "chaos") {
      const stillActive = [];
      for (const v of activeViruses) {
        v.remaining -= 1;
        if (v.remaining <= 0) {
          virusAlertMsg = `✅ FIN DU VIRUS : « ${v.title} » est terminé !`;
        } else {
          stillActive.push(v);
        }
      }
      activeViruses = stillActive;

      const pool = CORE.chaos.filter((c) => c.level === lvl);
      const drawn = drawFromDeck(`chaos_${lvl}`, pool);
      const formatted = formatCardText(drawn.item.text, lvl);

      if (drawn.item.tag === "regle") {
        activeViruses.push({ title: drawn.item.title.replace(/^VIRUS\s*:\s*/i, ""), remaining: 8 });
      }

      currentCard = {
        mode: "chaos",
        level: lvl,
        tag: drawn.item.tag,
        title: drawn.item.title,
        text: formatted.text,
        showCoupleNote: formatted.showCoupleNote,
        progress: drawn.progress,
        jokerText: null
      };
    } else if (activeMode === "nhie") {
      const pool = CORE.nhie.filter((c) => c.level === lvl);
      const deckKey = lvl === 3 ? "nhie_3_r2" : `nhie_${lvl}`;
      const drawn = drawFromDeck(deckKey, pool);
      currentCard = {
        mode: "nhie",
        level: lvl,
        text: drawn.item.text,
        progress: drawn.progress
      };
    } else if (activeMode === "mostLikely") {
      const pool = CORE.mostLikely.filter((c) => c.level === lvl);
      const drawn = drawFromDeck(`mostLikely_${lvl}`, pool);
      currentCard = {
        mode: "mostLikely",
        level: lvl,
        text: drawn.item.text,
        progress: drawn.progress,
        countdownText: null
      };
    } else if (activeMode === "splitRoom") {
      const pool = MODES.splitRoom.filter((c) => c.level === lvl);
      const drawn = drawFromDeck(`splitRoom_${lvl}`, pool);
      currentCard = {
        mode: "splitRoom",
        level: lvl,
        tag: drawn.item.tag,
        left: drawn.item.left,
        right: drawn.item.right,
        progress: drawn.progress,
        timerLeft: null
      };
    } else if (activeMode === "chrono7") {
      const pool = MODES.chrono7.filter((c) => c.level === lvl);
      const drawn = drawFromDeck(`chrono7_${lvl}`, pool);
      const pair = pickPlayerPair(lvl, false);
      currentCard = {
        mode: "chrono7",
        level: lvl,
        actor: pair.hasNames ? pair.joueur : "Le joueur désigné",
        text: drawn.item.text,
        progress: drawn.progress,
        timerLeft: null,
        timerDone: false
      };
    }

    render(true);
  }

  function prevStandardCard() {
    if (!cardHistory.length) return;
    clearActiveTimer();
    currentCard = cardHistory.pop();
    render(true);
  }

  function triggerJoker() {
    if (!currentCard) return;
    const jPool = MODES.tod.jokers;
    const randomGage = jPool[Math.floor(Math.random() * jPool.length)];
    currentCard.jokerText = state.alcoholMode
      ? `🃏 JOKER : Bois 3 bonnes gorgées (ou un shot) — OU fais ce gage : ${randomGage}`
      : `🃏 JOKER GAGE : ${randomGage}`;
    vibrate(60);
    render(false);
  }

  // ================= INTERACTIVE TIMERS =================
  function start321Countdown() {
    if (!currentCard || activeTimer) return;
    let step = 3;
    currentCard.countdownText = "3...";
    playBeep(520, 110);
    vibrate(70);
    render(false);

    activeTimer = setInterval(() => {
      step -= 1;
      if (step === 2) {
        currentCard.countdownText = "2...";
        playBeep(620, 110);
        vibrate(70);
      } else if (step === 1) {
        currentCard.countdownText = "1...";
        playBeep(740, 110);
        vibrate(70);
      } else {
        clearActiveTimer();
        currentCard.countdownText = "👉 POINTEZ TOUS MAINTENANT !";
        playBeep(980, 320, "triangle");
        vibrate([120, 60, 180]);
      }
      render(false);
    }, 850);
  }

  function startSecondsTimer(totalSec) {
    if (!currentCard || activeTimer) return;
    const start = performance.now();
    currentCard.timerTotal = totalSec;
    currentCard.timerLeft = totalSec;
    currentCard.timerDone = false;
    playBeep(660, 90);
    vibrate(50);
    render(false);

    let lastWhole = Math.ceil(totalSec);
    activeTimer = setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      const rem = Math.max(0, totalSec - elapsed);
      currentCard.timerLeft = rem;

      const whole = Math.ceil(rem);
      if (whole < lastWhole && whole > 0 && whole <= 3) {
        playBeep(780, 80);
        vibrate(45);
      }
      lastWhole = whole;

      if (rem <= 0) {
        clearActiveTimer();
        currentCard.timerLeft = 0;
        currentCard.timerDone = true;
        playBeep(240, 480, "sawtooth");
        vibrate([200, 80, 250]);
      }
      updateLiveTimerDOM();
    }, 60);
  }

  function updateLiveTimerDOM() {
    const fill = document.getElementById("live-timer-fill");
    const readout = document.getElementById("live-timer-readout");
    if (!fill || !readout || !currentCard) {
      render(false);
      return;
    }
    if (currentCard.timerDone) {
      render(false);
      return;
    }
    const pct = Math.max(0, (currentCard.timerLeft / currentCard.timerTotal) * 100);
    fill.style.width = `${pct}%`;
    readout.textContent = `${currentCard.timerLeft.toFixed(1)}s`;
    if (currentCard.timerLeft <= 2.5) {
      readout.classList.add("danger");
    }
  }

  // ================= RENDER ENGINE =================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyBodyTheme() {
    document.body.setAttribute("data-intensity", state.intensity);
    document.body.classList.toggle("tv-mode", Boolean(state.tvMode));
  }

  function render(animateCard) {
    applyBodyTheme();
    const root = document.getElementById("app-view");
    const navBtn = document.getElementById("nav-left-btn");
    const playersPill = document.getElementById("players-count-label");
    const activeCount = getActivePlayers().length;

    if (playersPill) {
      playersPill.textContent = state.useNames && activeCount >= 2 ? `${activeCount} j.` : "Salon";
    }

    document.querySelectorAll(".intensity-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lvl === state.intensity);
    });

    if (activeMode === "home") {
      navBtn.innerHTML = `<span class="brand-title">🥂 NOUVEL AN 2027</span>`;
      navBtn.onclick = () => openMidnightModal();
      root.innerHTML = renderHomeHTML();
      bindHomeEvents();
      return;
    }

    navBtn.innerHTML = `← Menu`;
    navBtn.onclick = () => {
      clearActiveTimer();
      activeMode = "home";
      render();
    };

    if (activeMode === "chaos" || activeMode === "nhie" || activeMode === "mostLikely" || activeMode === "splitRoom" || activeMode === "chrono7") {
      root.innerHTML = renderCardStageHTML(animateCard);
      bindCardStageEvents();
    } else if (activeMode === "tod") {
      root.innerHTML = renderTodHTML(animateCard);
      bindTodEvents();
    } else if (activeMode === "missions") {
      root.innerHTML = renderMissionsHTML();
      bindMissionsEvents();
    } else if (activeMode === "dossiers") {
      root.innerHTML = renderDossiersHTML();
      bindDossiersEvents();
    }
  }

  function renderHomeHTML() {
    const dossierCount = state.dossiers.length;
    const chaosCount = CORE.chaos.length;
    const nhieCount = CORE.nhie.length;
    const todCount = MODES.tod.truth.length + MODES.tod.dare.length;
    const mlCount = CORE.mostLikely.length;
    const splitCount = MODES.splitRoom.length;
    const chronoCount = MODES.chrono7.length;
    const missionCount = MODES.missions.length;
    const activeCount = getActivePlayers().length;
    const coupledCount = getActivePlayers().filter((p) => p.inCouple).length;
    const modeSummary =
      state.playerMode === "none" || !state.useNames
        ? `<strong>Mode sans prénoms</strong> actif.`
        : state.playerMode === "all"
          ? `<strong>Tous les invités participent (${activeCount})</strong> • ${coupledCount} coché${coupledCount > 1 ? "s" : ""} 💍 en couple.`
          : `<strong>${activeCount} joueurs sélectionnés</strong> sur ${state.players.length} • ${coupledCount} 💍 en couple.`;

    return `
      <div class="hero-banner">
        <div class="hero-text">
          <h1>Soirée de Garance & Valentine 🥂</h1>
          <p>${modeSummary} Touche <strong>👥 Qui joue</strong> pour changer !</p>
        </div>
        <button class="nav-pill" id="btn-hero-roster" style="flex-shrink:0;border-color:var(--border-highlight);color:var(--gold);">
          👥 Qui joue
        </button>
      </div>

      <div class="modes-grid">
        <button class="mode-card featured" data-open-mode="chaos">
          <div class="mode-top">
            <span class="mode-icon">🎲</span>
            <span class="mode-count">${chaosCount} cartes • Style Picolo VIP</span>
          </div>
          <div>
            <h2 class="mode-title">Roulette Chaos</h2>
            <p class="mode-desc">Le mode tout-en-un : défis flash, mini-jeux collectifs, règles Virus automatiques, votes & duels !</p>
          </div>
        </button>

        <button class="mode-card" data-open-mode="nhie">
          <div class="mode-top">
            <span class="mode-icon">🍹</span>
            <span class="mode-count">${nhieCount} cartes</span>
          </div>
          <div>
            <h2 class="mode-title">Je n'ai jamais</h2>
            <p class="mode-desc">Tout le salon joue en même temps. Un seul coupable ? Il raconte !</p>
          </div>
        </button>

        <button class="mode-card" data-open-mode="tod">
          <div class="mode-top">
            <span class="mode-icon">🔥</span>
            <span class="mode-count">${todCount} cartes</span>
          </div>
          <div>
            <h2 class="mode-title">Action ou Vérité</h2>
            <p class="mode-desc">Tire au sort parmi les invités (protège les couples) + bouton Joker.</p>
          </div>
        </button>

        <button class="mode-card" data-open-mode="mostLikely">
          <div class="mode-top">
            <span class="mode-icon">👉</span>
            <span class="mode-count">${mlCount} cartes</span>
          </div>
          <div>
            <h2 class="mode-title">Qui dans la pièce...</h2>
            <p class="mode-desc">À 3-2-1 tout le monde pointe du doigt la cible !</p>
          </div>
        </button>

        <button class="mode-card" data-open-mode="splitRoom">
          <div class="mode-top">
            <span class="mode-icon">⚡</span>
            <span class="mode-count">${splitCount} duels</span>
          </div>
          <div>
            <h2 class="mode-title">Salon Coupé en 2</h2>
            <p class="mode-desc">Gauche vs Droite dans la pièce + 20s de débat choc.</p>
          </div>
        </button>

        <button class="mode-card" data-open-mode="chrono7">
          <div class="mode-top">
            <span class="mode-icon">⏱️</span>
            <span class="mode-count">${chronoCount} défis</span>
          </div>
          <div>
            <h2 class="mode-title">7 Secondes Chrono</h2>
            <p class="mode-desc">Cite 3 réponses sous pression avant le buzzer !</p>
          </div>
        </button>

        <button class="mode-card" data-open-mode="missions">
          <div class="mode-top">
            <span class="mode-icon">🕵️</span>
            <span class="mode-count">${missionCount} missions</span>
          </div>
          <div>
            <h2 class="mode-title">Missions Secrètes</h2>
            <p class="mode-desc">Chacun clique sur son prénom sur son tel et tente sa mission avant minuit !</p>
          </div>
        </button>

        <button class="mode-card" style="grid-column: span 2;" data-open-mode="dossiers">
          <div class="mode-top">
            <span class="mode-icon">🤫</span>
            <span class="mode-count">${dossierCount} dossier${dossierCount > 1 ? "s" : ""} dans l'urne</span>
          </div>
          <div>
            <h2 class="mode-title">La Boîte à Dossiers Anonymes (« Qui a osé ? »)</h2>
            <p class="mode-desc">Faites tourner 1 téléphone au début pour glisser vos secrets anonymes, puis enquêtez tous ensemble !</p>
          </div>
        </button>
      </div>

      <div class="home-footer-bar">
        <button class="util-btn" id="btn-open-scores">🏆 Scores</button>
        <button class="util-btn" id="btn-open-midnight">🎆 Minuit / Toast</button>
        <button class="util-btn" id="btn-open-share">📱 Lien / QR / TV</button>
      </div>
    `;
  }

  function bindHomeEvents() {
    document.querySelectorAll("[data-open-mode]").forEach((btn) => {
      btn.addEventListener("click", () => openMode(btn.dataset.openMode));
    });
    document.getElementById("btn-hero-roster")?.addEventListener("click", () => openPlayersModal("roster"));
    document.getElementById("btn-open-scores")?.addEventListener("click", () => openPlayersModal("scores"));
    document.getElementById("btn-open-midnight")?.addEventListener("click", openMidnightModal);
    document.getElementById("btn-open-share")?.addEventListener("click", openShareModal);
  }

  // ================= STANDARD CARD STAGE =================
  function renderCardStageHTML(animate) {
    if (!currentCard) return "";
    const lvlInfo = getLevelBadge(currentCard.level);
    const popCls = animate ? "card-pop" : "";

    const tagNames = {
      defi: "⚡ Défi Flash",
      jeu: "🎲 Mini-Jeu Collectif",
      regle: "🦠 Virus / Règle",
      vote: "🙋 Vote Collectif",
      duel: "⚔️ Duel Face-à-Face"
    };

    let modeLabel = "";
    let bodyHTML = "";
    let subHint = "";

    if (currentCard.mode === "chaos") {
      modeLabel = tagNames[currentCard.tag] || "🎲 Chaos";
      bodyHTML = `
        <p class="card-kicker">${escapeHtml(currentCard.title)}</p>
        <p class="card-main-text">${escapeHtml(currentCard.text)}</p>
        ${currentCard.showCoupleNote ? `<div class="couple-note">💍 En couple ? Fais-le avec ton/ta partenaire ou utilise le bouton Joker !</div>` : ""}
        ${currentCard.jokerText ? `<div class="joker-reveal-box">${escapeHtml(currentCard.jokerText)}</div>` : ""}
      `;
      subHint = "Astuce : Glisse la carte ou appuie sur Suivant →";
    } else if (currentCard.mode === "nhie") {
      modeLabel = "🍹 Je n'ai jamais";
      const actionWord = state.alcoholMode ? "boivent 1 gorgée" : "lèvent la main (gage)";
      bodyHTML = `<p class="card-main-text">${escapeHtml(currentCard.text)}</p>`;
      subHint = `Tous ceux qui l'ont DÉJÀ fait ${actionWord} ! Si 1 ou 2 personnes max : obligation de raconter le dossier !`;
    } else if (currentCard.mode === "mostLikely") {
      modeLabel = "👉 Qui dans la pièce";
      bodyHTML = `
        <p class="card-main-text">${escapeHtml(currentCard.text)}</p>
        ${
          currentCard.countdownText
            ? `<div class="joker-reveal-box" style="font-size:1.25rem;">${escapeHtml(currentCard.countdownText)}</div>`
            : `<button class="btn btn-gold" id="btn-321">🎯 Lancer le « 3 - 2 - 1 👉 »</button>`
        }
      `;
      subHint = state.alcoholMode
        ? "La personne la plus pointée du doigt boit 2 gorgées (et s'explique !)"
        : "La personne la plus pointée du doigt prend un gage ou s'explique !";
    } else if (currentCard.mode === "splitRoom") {
      modeLabel = `⚡ ${currentCard.tag}`;
      bodyHTML = `
        <div class="split-duel-grid">
          <div class="split-side split-left">
            <span class="split-dir">👈 Allez à GAUCHE</span>
            <div class="split-choice">${escapeHtml(currentCard.left)}</div>
          </div>
          <div class="split-vs">VS</div>
          <div class="split-side split-right">
            <span class="split-dir">Allez à DROITE 👉</span>
            <div class="split-choice">${escapeHtml(currentCard.right)}</div>
          </div>
        </div>
        ${renderTimerBlockHTML(20, "⏱️ Lancer 20s de Débat", "⏰ FIN DU DÉBAT ! Le camp minoritaire trinque !")}
      `;
      subHint = "Tout le monde se déplace physiquement à gauche ou à droite du salon !";
    } else if (currentCard.mode === "chrono7") {
      modeLabel = "⏱️ 7 Secondes Chrono";
      bodyHTML = `
        <p class="card-kicker">🔥 Au tour de : ${escapeHtml(currentCard.actor)}</p>
        <p class="card-main-text">${escapeHtml(currentCard.text)}</p>
        ${renderTimerBlockHTML(7, "🚨 TOP CHRONO (7.0s)", "💥 BUZZER ! Temps écoulé !")}
      `;
      subHint = state.alcoholMode
        ? "Réussi = distribue 2 gorgées à qui tu veux • Raté = bois 2 gorgées !"
        : "Réussi = +1 pt • Raté = mini-gage !";
    }

    const virusHTML =
      currentCard.mode === "chaos" && (virusAlertMsg || activeViruses.length > 0)
        ? `<div class="virus-banner">
            <span>${
              virusAlertMsg
                ? `<strong>${escapeHtml(virusAlertMsg)}</strong>`
                : `🦠 <strong>Virus actif (${activeViruses.length}) :</strong> ${escapeHtml(activeViruses[0].title)} (${activeViruses[0].remaining} tours)`
            }</span>
          </div>`
        : "";

    const showJokerBtn = currentCard.mode === "chaos";

    return `
      <div class="game-view">
        ${virusHTML}
        <div class="stage-card ${popCls}" id="swipe-stage">
          <div class="card-meta">
            <span class="badge badge-mode">${escapeHtml(modeLabel)}</span>
            <span class="badge ${lvlInfo.cls}">${lvlInfo.label}</span>
            <span class="card-counter">${currentCard.progress}</span>
          </div>
          <div class="card-body">${bodyHTML}</div>
          <div class="card-subhint">${escapeHtml(subHint)}</div>
        </div>

        <div class="controls-row">
          <button class="btn btn-secondary btn-icon" id="btn-prev" ${cardHistory.length === 0 ? "disabled" : ""} aria-label="Carte précédente" title="Carte précédente">↩</button>
          ${showJokerBtn ? `<button class="btn btn-secondary" id="btn-joker">🃏 Joker</button>` : ""}
          <button class="btn btn-primary" id="btn-next">Carte suivante →</button>
        </div>
      </div>
    `;
  }

  function renderTimerBlockHTML(seconds, startLabel, doneMsg) {
    if (currentCard.timerDone) {
      return `<div class="joker-reveal-box" style="border-color:#fb7185;background:rgba(244,63,94,0.2);color:#fecdd3;">${escapeHtml(doneMsg)}</div>`;
    }
    if (currentCard.timerLeft !== null && currentCard.timerLeft !== undefined) {
      const pct = Math.max(0, (currentCard.timerLeft / seconds) * 100);
      return `
        <div class="timer-widget">
          <div id="live-timer-readout" class="timer-readout">${currentCard.timerLeft.toFixed(1)}s</div>
          <div class="timer-bar-track"><div id="live-timer-fill" class="timer-bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }
    return `<button class="btn btn-gold" id="btn-start-timer" data-sec="${seconds}">${escapeHtml(startLabel)}</button>`;
  }

  function bindCardStageEvents() {
    document.getElementById("btn-next")?.addEventListener("click", nextStandardCard);
    document.getElementById("btn-prev")?.addEventListener("click", prevStandardCard);
    document.getElementById("btn-joker")?.addEventListener("click", triggerJoker);
    document.getElementById("btn-321")?.addEventListener("click", start321Countdown);

    const timerBtn = document.getElementById("btn-start-timer");
    if (timerBtn) {
      timerBtn.addEventListener("click", () => startSecondsTimer(Number(timerBtn.dataset.sec)));
    }

    const stage = document.getElementById("swipe-stage");
    if (stage) {
      let startX = 0;
      let startY = 0;
      stage.addEventListener("touchstart", (e) => {
        startX = e.changedTouches[0].screenX;
        startY = e.changedTouches[0].screenY;
      }, { passive: true });
      stage.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].screenX - startX;
        const dy = e.changedTouches[0].screenY - startY;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0) nextStandardCard();
          else prevStandardCard();
        }
      }, { passive: true });
    }
  }

  // ================= ACTION OU VÉRITÉ VIEW =================
  function renderTodHTML(animate) {
    const lvl = getEffectiveLevel();
    const lvlInfo = getLevelBadge(lvl);
    const popCls = animate ? "card-pop" : "";

    if (todPhase === "pick") {
      const statusBadge = todPlayerPair && todPlayerPair.hasNames ? (todPlayerPair.joueurInCouple ? " (💍 En couple)" : " (💚 Célib)") : "";
      const whoLabel =
        todPlayerPair && todPlayerPair.hasNames
          ? `Au tour de : ${todPlayerPair.joueur}${statusBadge}`
          : "Passez le téléphone au prochain joueur !";

      return `
        <div class="game-view">
          <div class="stage-card">
            <div class="card-meta">
              <span class="badge badge-mode">🔥 Action ou Vérité</span>
              <span class="badge ${lvlInfo.cls}">${lvlInfo.label}</span>
            </div>
            <div class="card-body">
              <p class="card-kicker">🎯 ${escapeHtml(whoLabel)}</p>
              <p class="card-main-text" style="font-size:1.22rem;">Choisis ton destin avant de voir la carte :</p>
              <div class="tod-choices">
                <button class="tod-pick-btn tod-truth" data-tod="truth">
                  <span style="font-size:1.8rem;">🤔</span>
                  <span>VÉRITÉ</span>
                </button>
                <button class="tod-pick-btn tod-dare" data-tod="dare">
                  <span style="font-size:1.8rem;">⚡</span>
                  <span>ACTION</span>
                </button>
                <button class="tod-pick-btn tod-random" data-tod="random">
                  🎲 Tirage Surprise (Aléatoire)
                </button>
              </div>
            </div>
            <div class="card-subhint">
              ${
                todPlayerPair && todPlayerPair.hasNames
                  ? `<button class="nav-pill" id="btn-reroll-player">🔄 Tirer une autre personne</button>`
                  : `<button class="nav-pill" id="btn-enable-names">👥 Activer les prénoms</button>`
              }
            </div>
          </div>
        </div>
      `;
    }

    const kindBadge = currentCard.kind === "truth" ? "🤔 VÉRITÉ" : "⚡ ACTION";
    return `
      <div class="game-view">
        <div class="stage-card ${popCls}">
          <div class="card-meta">
            <span class="badge badge-mode">${kindBadge}</span>
            <span class="badge ${lvlInfo.cls}">${lvlInfo.label}</span>
            <span class="card-counter">${currentCard.progress}</span>
          </div>
          <div class="card-body">
            <p class="card-main-text">${escapeHtml(currentCard.text)}</p>
            ${currentCard.showCoupleNote ? `<div class="couple-note">💍 En couple ? Variante avec ton/ta partenaire ou bouton Joker gratuit !</div>` : ""}
            ${currentCard.jokerText ? `<div class="joker-reveal-box">${escapeHtml(currentCard.jokerText)}</div>` : ""}
          </div>
          <div class="card-subhint">Une fois fait, passe au joueur suivant !</div>
        </div>
        <div class="controls-row">
          <button class="btn btn-secondary" id="btn-tod-joker">🃏 Joker / Gage</button>
          <button class="btn btn-primary" id="btn-tod-next">Joueur suivant →</button>
        </div>
      </div>
    `;
  }

  function bindTodEvents() {
    document.querySelectorAll("[data-tod]").forEach((btn) => {
      btn.addEventListener("click", () => pickTodChoice(btn.dataset.tod));
    });
    document.getElementById("btn-reroll-player")?.addEventListener("click", prepareTodTurn);
    document.getElementById("btn-enable-names")?.addEventListener("click", () => {
      state.useNames = true;
      state.playerMode = "all";
      state.playerTurnQueue = [];
      saveState();
      prepareTodTurn();
    });
    document.getElementById("btn-tod-joker")?.addEventListener("click", triggerJoker);
    document.getElementById("btn-tod-next")?.addEventListener("click", prepareTodTurn);
  }

  // ================= MISSIONS SECRÈTES VIEW =================
  function getUnifiedMissionButtons() {
    // Liste alphabétique unique de tous les invités + missions bonus pour les éventuels nouveaux arrivants !
    const namedItems = state.players.map((p, i) => ({
      label: p.name,
      missionIdx: typeof p.missionId === "number" ? p.missionId % MODES.missions.length : (24 + i) % MODES.missions.length
    }));
    namedItems.sort((a, b) => a.label.localeCompare(b.label, "fr"));

    const usedIndices = new Set(namedItems.map((x) => x.missionIdx));
    const bonusItems = [];
    for (let m = 0; m < MODES.missions.length; m++) {
      if (!usedIndices.has(m)) {
        bonusItems.push({ label: `Invité +${bonusItems.length + 1}`, missionIdx: m });
      }
    }
    return [...namedItems, ...bonusItems];
  }

  function renderMissionsHTML() {
    const total = MODES.missions.length;
    const takenCount = state.takenMissions.length;

    let inner = "";
    if (missionTab === "pass") {
      if (revealedPassMission !== null) {
        inner = `
          <p class="card-kicker">🤫 MISSION SECRÈTE #${String(revealedPassMission + 1).padStart(2, "0")}</p>
          <p class="card-main-text" style="font-size:1.22rem;">${escapeHtml(MODES.missions[revealedPassMission])}</p>
          <div class="couple-note">Mémorise-la, puis cache l'écran avant de passer le téléphone au suivant !</div>
          <button class="btn btn-gold" id="btn-hide-mission" style="width:100%;">🔒 J'ai lu — Cacher & Passer au suivant</button>
        `;
      } else {
        inner = `
          <p class="card-kicker">🕵️ Sur 1 Téléphone (${takenCount} / ${total} distribuées)</p>
          <p class="card-main-text" style="font-size:1.18rem;">Faites tourner ce téléphone : chacun tire 1 mission secrète unique à accomplir avant minuit !</p>
          <button class="btn btn-primary" id="btn-draw-mission" style="width:100%;max-width:340px;">🤫 Découvrir ma mission secrète</button>
          ${
            takenCount > 0
              ? `<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px;">
                  <button class="nav-pill" id="btn-debrief-missions">📜 Débrief de Minuit</button>
                  <button class="nav-pill" id="btn-reset-missions">🔄 Remettre à zéro</button>
                </div>`
              : ""
          }
        `;
      }
    } else {
      if (selectedGridMission !== null) {
        const isDone = state.doneGridMissions.includes(selectedGridMission);
        inner = `
          <p class="card-kicker">📱 MISSION DE ${escapeHtml((selectedGridLabel || "").toUpperCase())}</p>
          <p class="card-main-text" style="font-size:1.2rem;">${escapeHtml(MODES.missions[selectedGridMission])}</p>
          <div style="display:flex;gap:8px;width:100%;justify-content:center;flex-wrap:wrap;">
            <button class="btn ${isDone ? "btn-secondary" : "btn-gold"}" id="btn-toggle-mission-done">
              ${isDone ? "✅ Mission validée !" : "🎯 Marquer comme réussie"}
            </button>
            <button class="btn btn-secondary" id="btn-back-grid">← Liste</button>
          </div>
        `;
      } else {
        const items = getUnifiedMissionButtons();
        const buttons = items
          .map((it) => {
            const done = state.doneGridMissions.includes(it.missionIdx);
            return `<button class="mission-num-btn ${done ? "done" : ""}" data-mnum="${it.missionIdx}" data-mlabel="${escapeHtml(it.label)}" style="font-size:0.75rem;padding:10px 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(it.label)}${done ? " ✓" : ""}</button>`;
          })
          .join("");
        inner = `
          <p class="card-subhint" style="margin:0;">Chacun clique uniquement sur <strong>SON propre prénom</strong> sur son téléphone (sans regarder les autres !) :</p>
          <div class="missions-number-grid" style="grid-template-columns: repeat(3, 1fr);">${buttons}</div>
        `;
      }
    }

    return `
      <div class="game-view">
        <div class="subtabs">
          <button class="subtab-btn ${missionTab === "grid" ? "active" : ""}" data-mtab="grid">🌐 Par Prénom (Sur son Tel)</button>
          <button class="subtab-btn ${missionTab === "pass" ? "active" : ""}" data-mtab="pass">📱 1 Tel (Faire tourner)</button>
        </div>
        <div class="stage-card">
          <div class="card-body">${inner}</div>
          <div class="card-subhint">Si tu te fais griller en pleine mission : pénalité immédiate !</div>
        </div>
      </div>
    `;
  }

  function bindMissionsEvents() {
    document.querySelectorAll("[data-mtab]").forEach((b) => {
      b.addEventListener("click", () => {
        missionTab = b.dataset.mtab;
        revealedPassMission = null;
        selectedGridMission = null;
        render();
      });
    });

    document.getElementById("btn-draw-mission")?.addEventListener("click", () => {
      let avail = [];
      for (let i = 0; i < MODES.missions.length; i++) {
        if (!state.takenMissions.includes(i)) avail.push(i);
      }
      if (!avail.length) {
        state.takenMissions = [];
        avail = MODES.missions.map((_, i) => i);
      }
      const pick = avail[Math.floor(Math.random() * avail.length)];
      state.takenMissions.push(pick);
      saveState();
      revealedPassMission = pick;
      vibrate(50);
      render();
    });

    document.getElementById("btn-hide-mission")?.addEventListener("click", () => {
      revealedPassMission = null;
      render();
    });

    document.getElementById("btn-reset-missions")?.addEventListener("click", () => {
      state.takenMissions = [];
      saveState();
      render();
    });

    document.getElementById("btn-debrief-missions")?.addEventListener("click", () => {
      const listHtml = state.takenMissions
        .map((idx) => `<li style="margin-bottom:8px;"><strong>#${String(idx + 1).padStart(2, "0")} :</strong> ${escapeHtml(MODES.missions[idx])}</li>`)
        .join("");
      openCustomAlert("📜 Missions distribuées ce soir", `<ul style="padding-left:18px;margin:0;font-size:0.88rem;line-height:1.4;">${listHtml}</ul>`);
    });

    document.querySelectorAll("[data-mnum]").forEach((b) => {
      b.addEventListener("click", () => {
        selectedGridMission = Number(b.dataset.mnum);
        selectedGridLabel = b.dataset.mlabel || "";
        render();
      });
    });

    document.getElementById("btn-back-grid")?.addEventListener("click", () => {
      selectedGridMission = null;
      render();
    });

    document.getElementById("btn-toggle-mission-done")?.addEventListener("click", () => {
      if (selectedGridMission === null) return;
      const idx = state.doneGridMissions.indexOf(selectedGridMission);
      if (idx >= 0) state.doneGridMissions.splice(idx, 1);
      else state.doneGridMissions.push(selectedGridMission);
      saveState();
      render();
    });
  }

  // ================= BOÎTE À DOSSIERS ANONYMES VIEW =================
  function renderDossiersHTML() {
    const total = state.dossiers.length;
    const unplayed = state.dossiers.filter((d) => !d.played).length;

    const tags = ["🤐 Sans indice", "🍻 Dossier Soirée", "💘 Dossier Ex / Crush", "🔥 Dossier +18"];

    let content = "";
    if (dossierTab === "input") {
      const promptIdea = MODES.dossierPrompts[dossierPromptIdx % MODES.dossierPrompts.length];
      content = `
        <p class="card-kicker">🗳️ ${total} dossier${total > 1 ? "s" : ""} secret${total > 1 ? "s" : ""} sur ce téléphone</p>
        <p class="card-subhint" id="dossier-idea-box" style="margin:0;color:#fde68a;">${escapeHtml(promptIdea)}</p>
        <textarea id="dossier-textarea" class="dossier-input" maxlength="280" placeholder="Faites tourner 1 seul téléphone : écris une anecdote vraie, folle ou inavouable..."></textarea>
        <div class="clan-chips">
          ${tags
            .map(
              (t) =>
                `<button type="button" class="clan-chip ${dossierTagChoice === t ? "active" : ""}" data-dtag="${escapeHtml(t)}">${escapeHtml(t)}</button>`
            )
            .join("")}
        </div>
        <div style="display:flex;gap:8px;width:100%;">
          <button class="btn btn-secondary" id="btn-next-idea" title="Autre idée">💡 Idée</button>
          <button class="btn btn-gold" id="btn-submit-dossier" style="flex:1;">🔒 Glisser dans l'urne</button>
        </div>
        <div id="dossier-toast" class="card-subhint" style="min-height:18px;color:#6ee7b7;font-weight:700;"></div>
      `;
    } else {
      if (total === 0) {
        content = `
          <p class="card-main-text" style="font-size:1.15rem;">L'urne est encore vide !</p>
          <p class="card-subhint">Faites tourner CE téléphone pendant 5 minutes dans l'onglet « Ajouter un secret » pour que chacun balance un dossier anonyme.</p>
        `;
      } else if (!currentDossier) {
        content = `
          <p class="card-kicker">🕵️ L'Enquête du Salon (${unplayed} non lus sur ${total})</p>
          <p class="card-main-text" style="font-size:1.2rem;">Prêts à découvrir ce que cachent les invités ce soir ?</p>
          <button class="btn btn-primary" id="btn-draw-dossier">🔥 Tirer un Dossier Anonyme</button>
        `;
      } else {
        content = `
          <span class="badge badge-lvl-2">${escapeHtml(currentDossier.clan || "🤐 Dossier Anonyme")}</span>
          <p class="card-main-text">« ${escapeHtml(currentDossier.text)} »</p>
          <div class="couple-note">45s pour interroger les suspects, puis votez à 3-2-1 ! Coupable démasqué = il boit et raconte tout. Salon trompé = tout le salon boit !</div>
          <button class="btn btn-primary" id="btn-draw-dossier" style="width:100%;">Suivant (${unplayed} restant${unplayed > 1 ? "s" : ""}) →</button>
        `;
      }
    }

    return `
      <div class="game-view">
        <div class="subtabs">
          <button class="subtab-btn ${dossierTab === "input" ? "active" : ""}" data-dtab="input">✍️ Ajouter un secret (${total})</button>
          <button class="subtab-btn ${dossierTab === "play" ? "active" : ""}" data-dtab="play">🕵️ Ouvrir l'Urne & Jouer</button>
        </div>
        <div class="stage-card">
          <div class="card-body">${content}</div>
          ${
            total > 0 && dossierTab === "play"
              ? `<div class="card-subhint"><button class="nav-pill" id="btn-clear-dossiers">🗑️ Vider toute l'urne</button></div>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function bindDossiersEvents() {
    document.querySelectorAll("[data-dtab]").forEach((b) => {
      b.addEventListener("click", () => {
        dossierTab = b.dataset.dtab;
        render();
      });
    });

    document.querySelectorAll("[data-dtag]").forEach((b) => {
      b.addEventListener("click", () => {
        dossierTagChoice = b.dataset.dtag;
        document.querySelectorAll("[data-dtag]").forEach((el) => el.classList.toggle("active", el.dataset.dtag === dossierTagChoice));
      });
    });

    document.getElementById("btn-next-idea")?.addEventListener("click", () => {
      dossierPromptIdx++;
      const box = document.getElementById("dossier-idea-box");
      if (box) box.textContent = MODES.dossierPrompts[dossierPromptIdx % MODES.dossierPrompts.length];
    });

    document.getElementById("btn-submit-dossier")?.addEventListener("click", () => {
      const ta = document.getElementById("dossier-textarea");
      const val = (ta?.value || "").trim();
      if (val.length < 6) {
        const toast = document.getElementById("dossier-toast");
        if (toast) toast.textContent = "⚠️ Écris au moins une vraie phrase avant de valider !";
        return;
      }
      state.dossiers.push({
        id: Date.now() + Math.random(),
        text: val,
        clan: dossierTagChoice,
        played: false
      });
      saveState();
      vibrate(60);
      render();
      const toast = document.getElementById("dossier-toast");
      if (toast) toast.textContent = "✅ Secret verrouillé dans l'urne ! Passe le téléphone à ton voisin 🤫";
    });

    document.getElementById("btn-draw-dossier")?.addEventListener("click", () => {
      let pool = state.dossiers.filter((d) => !d.played);
      if (!pool.length) {
        state.dossiers.forEach((d) => (d.played = false));
        pool = state.dossiers;
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      pick.played = true;
      currentDossier = pick;
      saveState();
      vibrate(70);
      render();
    });

    document.getElementById("btn-clear-dossiers")?.addEventListener("click", () => {
      state.dossiers = [];
      currentDossier = null;
      saveState();
      render();
    });
  }

  // ================= UNIFIED GUEST LIST & COUPLE SETUP MODAL =================
  function setupDialogLightDismiss(dlg) {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) {
        state.setupDone = true;
        saveState();
        dlg.close();
      }
    });
  }

  function openPlayersModal(initialSection, isWelcome) {
    const dlg = document.getElementById("modal-sheet");
    const body = document.getElementById("modal-body");
    const scrollPos = body.scrollTop;

    if (!state.playerMode) {
      state.playerMode = state.useNames ? "all" : "none";
    }

    // Liste unique triée par ordre alphabétique (aucune séparation ni mention de groupe affichée !)
    const sortedPlayers = state.players
      .map((p, idx) => ({ p, idx }))
      .sort((a, b) => a.p.name.localeCompare(b.p.name, "fr"));

    const customSelectedCount = state.players.filter((p) => p.present !== false).length;
    const effectiveCount = getActivePlayers().length;

    const unifiedRowsHTML = sortedPlayers
      .map(({ p, idx }) => {
        const isParticipating = state.playerMode === "all" ? true : state.playerMode === "custom" ? p.present !== false : false;
        const isCoupled = Boolean(p.inCouple);
        return `
          <div class="roster-row ${state.playerMode === "custom" && !isParticipating ? "absent" : ""}">
            <button type="button" class="roster-presence-btn" data-tog-present="${idx}">
              <span class="roster-check">${isParticipating ? "✓" : ""}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</span>
            </button>
            <button type="button" class="roster-couple-btn ${isCoupled ? "coupled" : ""}" data-tog-couple="${idx}">
              ${isCoupled ? "💍 En couple" : "💚 Célib"}
            </button>
            ${
              idx >= DEFAULT_PLAYERS.length
                ? `<button type="button" class="roster-del-btn" data-del-player="${idx}" title="Supprimer">✕</button>`
                : ""
            }
          </div>
        `;
      })
      .join("");

    const scoresHTML = state.clans
      .map(
        (c, idx) => `
        <div class="score-row">
          <strong style="font-size:0.86rem;">${escapeHtml(c.name)}</strong>
          <div class="score-controls">
            <button class="mini-btn" data-sdelta="-1" data-sidx="${idx}">−</button>
            <span class="score-val">${c.score}</span>
            <button class="mini-btn" data-sdelta="1" data-sidx="${idx}">+</button>
          </div>
        </div>
      `
      )
      .join("");

    body.innerHTML = `
      <div class="sheet-header">
        <h2>${isWelcome ? "🥂 Qui joue & Statuts Couples" : "👥 Qui joue & Couples"}</h2>
        <button class="close-btn" id="dlg-close">✕</button>
      </div>

      <div class="participation-selector" role="group" aria-label="Mode de participation">
        <button type="button" class="part-mode-btn ${state.playerMode === "all" ? "active" : ""}" data-pmode="all">
          <strong>🎉 Tous les joueurs (${state.players.length})</strong>
          <span>Tout le monde participe directement</span>
        </button>
        <button type="button" class="part-mode-btn ${state.playerMode === "custom" ? "active" : ""}" data-pmode="custom">
          <strong>🎯 Choisir qui joue</strong>
          <span>Sélectionner uniquement les présents / la table</span>
        </button>
        <button type="button" class="part-mode-btn full-width ${state.playerMode === "none" ? "active" : ""}" data-pmode="none">
          <strong>🌐 Jouer sans prénoms affichés</strong>
          <span>Mode libre grand salon</span>
        </button>
      </div>

      ${
        state.playerMode === "custom"
          ? `<div class="quick-select-toolbar">
              <span style="font-size:0.78rem;font-weight:800;color:var(--gold);">
                🎯 ${customSelectedCount} joueur${customSelectedCount > 1 ? "s" : ""} coché${customSelectedCount > 1 ? "s" : ""}
              </span>
              <div class="quick-select-actions">
                <button type="button" class="quick-chip-btn" id="btn-uncheck-all">☐ Tout décocher</button>
                <button type="button" class="quick-chip-btn" id="btn-check-all">☑️ Tout cocher</button>
              </div>
            </div>`
          : ""
      }

      ${
        initialSection === "scores"
          ? `<div>
              <p class="roster-group-title" style="margin-top:0;">🏆 Compteur de Points (Équipes Mixtes)</p>
              <div style="display:flex;flex-direction:column;gap:6px;">${scoresHTML}</div>
            </div>`
          : ""
      }

      <div class="roster-group-block" style="${state.playerMode === "none" ? "opacity:0.5;" : ""}">
        <div class="roster-group-title">
          <span>🎉 Liste des invités (${state.playerMode === "none" ? "prénoms désactivés" : `${effectiveCount} en jeu`})</span>
          <span style="opacity:0.8;font-size:0.72rem;">Coche 💍 si en couple</span>
        </div>
        <div class="roster-list">${unifiedRowsHTML}</div>
      </div>

      <form class="player-add-form" id="form-add-player" style="margin-top:4px;">
        <input class="text-field" id="inp-player-name" placeholder="Ajouter quelqu'un..." maxlength="24" autocomplete="off" />
        <select class="text-field" id="inp-player-clan" style="max-width:168px;">
          <option value="valentine">Invité(e) Valentine</option>
          <option value="garance1">Invité(e) Garance</option>
        </select>
        <button type="submit" class="btn btn-secondary" style="padding:10px 14px;">+</button>
      </form>

      ${
        initialSection !== "scores"
          ? `<div>
              <p class="roster-group-title">🏆 Compteur de Points (Optionnel)</p>
              <div style="display:flex;flex-direction:column;gap:6px;">${scoresHTML}</div>
            </div>`
          : ""
      }

      <div id="setup-warning" style="color:#fda4af;font-size:0.8rem;font-weight:700;text-align:center;display:none;">
        ⚠️ Sélectionne au moins 2 joueurs qui participent (ou choisis « Jouer sans prénoms ») !
      </div>

      <div class="sticky-sheet-footer">
        <button class="btn btn-gold" id="btn-finish-setup" style="width:100%;">
          🚀 Valider & Lancer (${state.playerMode === "none" ? "Sans prénoms" : `${effectiveCount} joueurs`})
        </button>
      </div>
    `;

    const closeSetup = () => {
      if (state.playerMode === "custom" && customSelectedCount < 2) {
        const warn = document.getElementById("setup-warning");
        if (warn) {
          warn.style.display = "block";
          warn.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        vibrate([60, 50, 60]);
        return;
      }
      state.setupDone = true;
      saveState();
      dlg.close();
      if (activeMode === "tod" && todPhase === "pick") {
        prepareTodTurn();
      } else {
        render();
      }
    };

    document.getElementById("dlg-close").onclick = closeSetup;
    document.getElementById("btn-finish-setup").onclick = closeSetup;

    body.querySelectorAll("[data-pmode]").forEach((btn) => {
      btn.onclick = () => {
        const mode = btn.dataset.pmode;
        state.playerMode = mode;
        state.useNames = mode !== "none";
        if (mode === "all") {
          state.players.forEach((p) => (p.present = true));
        }
        state.playerTurnQueue = [];
        vibrate(30);
        saveState();
        openPlayersModal(initialSection, isWelcome);
        render();
      };
    });

    document.getElementById("btn-uncheck-all")?.addEventListener("click", () => {
      state.players.forEach((p) => (p.present = false));
      state.playerTurnQueue = [];
      vibrate(30);
      saveState();
      openPlayersModal(initialSection, isWelcome);
      render();
    });

    document.getElementById("btn-check-all")?.addEventListener("click", () => {
      state.players.forEach((p) => (p.present = true));
      state.playerTurnQueue = [];
      vibrate(30);
      saveState();
      openPlayersModal(initialSection, isWelcome);
      render();
    });

    body.querySelectorAll("[data-tog-present]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.togPresent);
        if (state.playerMode === "all") {
          // Basculer automatiquement en sélection personnalisée si on décoche quelqu'un
          state.playerMode = "custom";
          state.useNames = true;
          state.players.forEach((p, i) => (p.present = i !== idx));
        } else if (state.playerMode === "none") {
          state.playerMode = "custom";
          state.useNames = true;
          state.players.forEach((p, i) => (p.present = i === idx));
        } else {
          state.players[idx].present = state.players[idx].present === false ? true : false;
        }
        state.playerTurnQueue = [];
        saveState();
        openPlayersModal(initialSection, isWelcome);
        render();
      };
    });

    body.querySelectorAll("[data-tog-couple]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.togCouple);
        state.players[idx].inCouple = !state.players[idx].inCouple;
        vibrate(30);
        saveState();
        openPlayersModal(initialSection, isWelcome);
        render();
      };
    });

    body.querySelectorAll("[data-del-player]").forEach((btn) => {
      btn.onclick = () => {
        state.players.splice(Number(btn.dataset.delPlayer), 1);
        state.playerTurnQueue = [];
        saveState();
        openPlayersModal(initialSection, isWelcome);
        render();
      };
    });

    body.querySelectorAll("[data-sdelta]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.sidx);
        const delta = Number(btn.dataset.sdelta);
        state.clans[idx].score = Math.max(0, state.clans[idx].score + delta);
        saveState();
        openPlayersModal(initialSection, isWelcome);
      };
    });

    document.getElementById("form-add-player").onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById("inp-player-name");
      const clanSel = document.getElementById("inp-player-clan");
      const name = (inp.value || "").trim();
      if (!name) return;
      state.players.push({
        name,
        clan: clanSel.value,
        present: true,
        inCouple: false,
        missionId: (24 + state.players.length) % MODES.missions.length
      });
      state.playerTurnQueue = [];
      saveState();
      openPlayersModal(initialSection, isWelcome);
      render();
    };

    if (!dlg.open) dlg.showModal();
    body.scrollTop = scrollPos;
  }

  function openSettingsModal() {
    const dlg = document.getElementById("modal-sheet");
    const body = document.getElementById("modal-body");
    body.innerHTML = `
      <div class="sheet-header">
        <h2>⚙️ Réglages de la Soirée</h2>
        <button class="close-btn" id="dlg-close">✕</button>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <strong>Mode Pénalités</strong>
          <span>Adapte toutes les cartes en gorgées ou en gages sans alcool</span>
        </div>
        <button class="toggle-pill ${state.alcoholMode ? "on" : ""}" id="tog-alcohol">
          ${state.alcoholMode ? "🍻 Gorgées / Shots" : "🎯 Gages uniquement"}
        </button>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <strong>Protection des Couples</strong>
          <span>Évite d'associer les gens cochés « 💍 En couple » sur les défis séduction</span>
        </div>
        <button class="toggle-pill ${state.coupleSafe ? "on" : ""}" id="tog-couple">
          ${state.coupleSafe ? "💍 Activé" : "🔥 Désactivé (No filter)"}
        </button>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <strong>Mode Grand Écran / TV</strong>
          <span>Police XXL idéale si vous castez sur la télé du salon</span>
        </div>
        <button class="toggle-pill ${state.tvMode ? "on" : ""}" id="tog-tv">
          ${state.tvMode ? "📺 XXL Activé" : "📱 Standard"}
        </button>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <strong>Buzzer & Bip des Chronos</strong>
          <span>Désactivé par défaut pour ne jamais couper Spotify Bluetooth</span>
        </div>
        <button class="toggle-pill ${state.soundOn ? "on" : ""}" id="tog-sound">
          ${state.soundOn ? "🔊 Sons ON" : "🔇 Spotify Safe"}
        </button>
      </div>

      <button class="btn btn-secondary" id="btn-reset-decks" style="width:100%;">
        🔄 Mélanger / Réinitialiser les cartes déjà tirées
      </button>
    `;

    document.getElementById("dlg-close").onclick = () => dlg.close();
    document.getElementById("tog-alcohol").onclick = () => {
      state.alcoholMode = !state.alcoholMode;
      saveState();
      openSettingsModal();
      render();
    };
    document.getElementById("tog-couple").onclick = () => {
      state.coupleSafe = !state.coupleSafe;
      saveState();
      openSettingsModal();
      render();
    };
    document.getElementById("tog-tv").onclick = () => {
      state.tvMode = !state.tvMode;
      saveState();
      openSettingsModal();
      render();
    };
    document.getElementById("tog-sound").onclick = () => {
      state.soundOn = !state.soundOn;
      if (state.soundOn) playBeep(660, 100);
      saveState();
      openSettingsModal();
    };
    document.getElementById("btn-reset-decks").onclick = () => {
      state.seen = {};
      state.autoCounter = 0;
      activeViruses = [];
      saveState();
      dlg.close();
      render();
    };

    if (!dlg.open) dlg.showModal();
  }

  // ================= MIDNIGHT COUNTDOWN & CONFETTI =================
  let midnightSimTarget = null;
  let toastIdx = 0;

  function getMidnightRemainingText() {
    const now = new Date();
    let diff;
    if (midnightSimTarget) {
      diff = midnightSimTarget - now;
      if (diff <= 0 && diff > -60000) {
        return { reached: true, label: "🎆 BONNE ANNÉE 2027 !" };
      }
      if (diff <= -60000) {
        midnightSimTarget = null;
      }
    }
    if (!midnightSimTarget) {
      if (now.getHours() === 0 && now.getMinutes() < 45) {
        return { reached: true, label: "🎆 BONNE ANNÉE 2027 !" };
      }
      let target;
      if (now.getMonth() === 11 && now.getDate() >= 29) {
        target = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
      } else {
        target = new Date(now);
        target.setHours(24, 0, 0, 0);
      }
      diff = target - now;
    }
    const totalSec = Math.max(0, Math.floor(diff / 1000));
    const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return { reached: false, label: `${h}:${m}:${s}`, totalSec };
  }

  function openMidnightModal() {
    const dlg = document.getElementById("modal-sheet");
    const body = document.getElementById("modal-body");
    const info = getMidnightRemainingText();
    const toast = MODES.midnightToasts[toastIdx % MODES.midnightToasts.length];

    body.innerHTML = `
      <div class="sheet-header">
        <h2>🎆 Décompte de Minuit & Toast</h2>
        <button class="close-btn" id="dlg-close">✕</button>
      </div>
      <div id="modal-midnight-clock" class="midnight-clock">${escapeHtml(info.label)}</div>
      <div class="joker-reveal-box" id="toast-box" style="line-height:1.4;">${escapeHtml(toast)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-secondary" id="btn-next-toast" style="flex:1;">🥂 Autre Toast</button>
        <button class="btn btn-gold" id="btn-confetti-now" style="flex:1;">🎉 Confettis !</button>
      </div>
      <button class="nav-pill" id="btn-sim-10s" style="justify-content:center;">⏱️ Lancer un décompte final de 10 secondes maintenant</button>
    `;

    document.getElementById("dlg-close").onclick = () => dlg.close();
    document.getElementById("btn-next-toast").onclick = () => {
      toastIdx++;
      document.getElementById("toast-box").textContent = MODES.midnightToasts[toastIdx % MODES.midnightToasts.length];
    };
    document.getElementById("btn-confetti-now").onclick = () => launchConfetti();
    document.getElementById("btn-sim-10s").onclick = () => {
      midnightSimTarget = new Date(Date.now() + 10500);
    };

    if (!dlg.open) dlg.showModal();
  }

  function openShareModal() {
    const dlg = document.getElementById("modal-sheet");
    const body = document.getElementById("modal-body");
    const isWeb = location.protocol === "http:" || location.protocol === "https:";
    const url = location.href;

    body.innerHTML = `
      <div class="sheet-header">
        <h2>📱 Partager sur Snap / WhatsApp</h2>
        <button class="close-btn" id="dlg-close">✕</button>
      </div>
      <div class="setting-row" style="flex-direction:column;align-items:stretch;gap:10px;">
        <strong>Lien direct de la soirée :</strong>
        <input class="text-field" readonly value="${escapeHtml(url)}" onclick="this.select()" />
        <div style="display:flex;gap:8px;">
          <button class="btn btn-gold" id="btn-copy-url" style="flex:1;">📋 Copier le lien</button>
          ${navigator.share && isWeb ? `<button class="btn btn-primary" id="btn-native-share" style="flex:1;">📤 Snap / WhatsApp</button>` : ""}
        </div>
        <span id="copy-feedback" style="font-size:0.78rem;color:#6ee7b7;"></span>
      </div>
      ${
        isWeb
          ? `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;background:#fff;border-radius:16px;align-self:center;">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=190x190&data=${encodeURIComponent(url)}" alt="QR Code de la soirée" width="180" height="180" style="display:block;border-radius:8px;" onerror="this.parentElement.style.display='none'" />
              <span style="color:#111827;font-size:0.75rem;font-weight:800;">Scannez pour tirer votre Mission Secrète !</span>
            </div>`
          : ""
      }
      <div class="setting-row">
        <div class="setting-info">
          <strong>Afficher sur la TV du salon</strong>
          <span>AirPlay / Cast / HDMI + activer la Police XXL</span>
        </div>
        <button class="toggle-pill ${state.tvMode ? "on" : ""}" id="btn-quick-tv">${state.tvMode ? "📺 XXL ON" : "Activer XXL"}</button>
      </div>
    `;

    document.getElementById("dlg-close").onclick = () => dlg.close();
    document.getElementById("btn-copy-url").onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        document.getElementById("copy-feedback").textContent = "✅ Lien copié ! Colle-le dans le groupe Snap ou WhatsApp.";
      } catch (_) {
        document.getElementById("copy-feedback").textContent = "Sélectionne le champ ci-dessus pour copier.";
      }
    };
    document.getElementById("btn-native-share")?.addEventListener("click", () => {
      navigator.share({ title: "🥂 Soirée Nouvel An 2027 — Jeux & Missions", url }).catch(() => {});
    });
    document.getElementById("btn-quick-tv").onclick = () => {
      state.tvMode = !state.tvMode;
      saveState();
      render();
      openShareModal();
    };

    if (!dlg.open) dlg.showModal();
  }

  function openCustomAlert(title, htmlContent) {
    const dlg = document.getElementById("modal-sheet");
    const body = document.getElementById("modal-body");
    body.innerHTML = `
      <div class="sheet-header">
        <h2>${escapeHtml(title)}</h2>
        <button class="close-btn" id="dlg-close">✕</button>
      </div>
      <div>${htmlContent}</div>
    `;
    document.getElementById("dlg-close").onclick = () => dlg.close();
    if (!dlg.open) dlg.showModal();
  }

  // ================= CONFETTI ENGINE =================
  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#f5c451", "#f43f5e", "#10b981", "#a855f7", "#ffffff", "#fb923c"];
    const pieces = Array.from({ length: 130 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      w: 6 + Math.random() * 6,
      h: 10 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 4,
      vy: 2.5 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    vibrate([100, 60, 100, 60, 220]);
    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y < canvas.height + 30) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      frames++;
      if (alive && frames < 340) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // ================= BOOTSTRAP =================
  function init() {
    const dlg = document.getElementById("modal-sheet");
    if (dlg) setupDialogLightDismiss(dlg);

    document.querySelectorAll(".intensity-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.intensity = btn.dataset.lvl;
        saveState();
        vibrate(35);
        if (["chaos", "nhie", "mostLikely", "splitRoom", "chrono7"].includes(activeMode)) {
          nextStandardCard();
        } else {
          render();
        }
      });
    });

    document.getElementById("btn-top-players")?.addEventListener("click", () => openPlayersModal("roster", false));
    document.getElementById("btn-top-settings")?.addEventListener("click", openSettingsModal);
    document.getElementById("btn-top-midnight")?.addEventListener("click", openMidnightModal);

    window.addEventListener("keydown", (e) => {
      if (document.getElementById("modal-sheet")?.open) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === " ") {
        if (["chaos", "nhie", "mostLikely", "splitRoom", "chrono7"].includes(activeMode)) {
          e.preventDefault();
          nextStandardCard();
        }
      } else if (e.key === "ArrowLeft") {
        if (["chaos", "nhie", "mostLikely", "splitRoom", "chrono7"].includes(activeMode)) {
          e.preventDefault();
          prevStandardCard();
        }
      }
    });

    let celebrated = false;
    setInterval(() => {
      const info = getMidnightRemainingText();
      const pill = document.getElementById("midnight-pill-text");
      if (pill) pill.textContent = info.reached ? "🎆 2027 !" : info.label;
      const modalClock = document.getElementById("modal-midnight-clock");
      if (modalClock) modalClock.textContent = info.label;

      if (info.reached && !celebrated) {
        celebrated = true;
        launchConfetti();
      } else if (!info.reached) {
        celebrated = false;
      }
    }, 500);

    render();

    if (!state.setupDone) {
      setTimeout(() => openPlayersModal("roster", true), 180);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
