"use strict";
/* Double Lantern — game shell: state, timer, scoring, input, HUD, overlays.
 * The pictures themselves live in scenes.js; this file only decides what
 * state they are drawn in and what happens when the player pokes them. */
(() => {
  const { W, H, SCENES } = window.LanternScenes;
  const audio = window.LanternAudio;
  const $ = (id) => document.getElementById(id);
  const canvases = [$("panel-left"), $("panel-right")];
  const ctxs = canvases.map((cv) => cv.getContext("2d"));

  const POINTS_FIND = 150;
  const POINTS_STREAK_STEP = 25;
  const PENALTY_MISS_POINTS = 50;
  const PENALTY_MISS_SECONDS = 5;
  const HINT_POINTS = 75;
  const HINT_SECONDS = 10;
  const HINTS_PER_SCENE = 3;
  const TIME_BONUS_PER_SECOND = 5;

  const shot = new URLSearchParams(location.search).get("shot");

  const state = {
    sceneIndex: 0,
    unlocked: 1,               // scenes [0, unlocked) are playable
    stars: SCENES.map(() => 0),
    score: 0,
    scoreAtSceneStart: 0,
    found: new Set(),
    mistakes: 0,
    hintsLeft: HINTS_PER_SCENE,
    hintsUsed: 0,
    streak: 0,
    bestStreak: 0,
    timeLeft: SCENES[0].time,
    phase: "playing",          // playing | paused | cleared | failed | campaign
    startedAt: performance.now(),
    frozen: false,             // screenshot mode: timer holds still
  };
  let particles = [];          // {panel,x,y,vx,vy,life,maxLife,col,r}
  let floaters = [];           // {panel,x,y,text,col,life}
  let missMarks = [];          // {panel,x,y,life}
  let hintRing = null;         // {diff, until}
  const magnifier = { panel: 0, x: W / 2, y: H / 2, visible: false };
  let lastWholeSecond = Math.ceil(state.timeLeft);

  const scene = () => SCENES[state.sceneIndex];
  const remaining = () => scene().diffs.length - state.found.size;

  /* ---- persistence (best effort; file:// may refuse) -------------- */
  function saveProgress() {
    if (shot) return;
    try {
      localStorage.setItem("double-lantern-progress", JSON.stringify({
        unlocked: state.unlocked, stars: state.stars,
      }));
    } catch (err) { /* private mode — progress just won't stick */ }
  }
  function loadProgress() {
    if (shot) return;
    try {
      const raw = localStorage.getItem("double-lantern-progress");
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Number.isInteger(data.unlocked)) {
        state.unlocked = Math.min(SCENES.length, Math.max(1, data.unlocked));
      }
      if (Array.isArray(data.stars)) {
        state.stars = SCENES.map((_, i) => Math.min(3, Math.max(0, data.stars[i] | 0)));
      }
    } catch (err) { /* corrupted save — start fresh */ }
  }

  /* ---- HUD --------------------------------------------------------- */
  function fmtTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  function setStatus(msg) { $("status-line").textContent = msg; }

  function refreshHud() {
    const total = scene().diffs.length;
    const left = remaining();
    $("counter-found").textContent = `Found ${state.found.size} / ${total}`;
    $("counter-left").textContent = left === 0
      ? "All differences found!"
      : `${left} difference${left === 1 ? "" : "s"} remaining`;
    const counter = $("counter");
    counter.classList.toggle("almost", left > 0 && left <= 2);
    counter.classList.toggle("done", left === 0);
    $("hud-score").textContent = state.score.toLocaleString("en-US");
    $("hud-streak").textContent = `×${state.streak}`;
    $("hud-time").textContent = fmtTime(state.timeLeft);
    document.querySelector(".timer-stat")
      .classList.toggle("urgent", state.phase === "playing" && state.timeLeft <= 10.5);
    $("hint-count").textContent = `(${state.hintsLeft})`;
    $("btn-hint").disabled = state.phase !== "playing" || state.hintsLeft <= 0 || left === 0;
    $("btn-pause").innerHTML = state.phase === "paused"
      ? "Resume <kbd>P</kbd>" : "Pause <kbd>P</kbd>";
    refreshChips();
  }

  function refreshChips() {
    const bar = $("scene-bar");
    bar.innerHTML = "";
    SCENES.forEach((sc, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scene-chip" + (i === state.sceneIndex ? " active" : "");
      btn.disabled = i >= state.unlocked;
      const stars = state.stars[i]
        ? `<span class="chip-stars">${"★".repeat(state.stars[i])}${"☆".repeat(3 - state.stars[i])}</span>`
        : (i >= state.unlocked ? `<span class="chip-lock">locked</span>` : "");
      btn.innerHTML = `<span class="chip-num">${i + 1}</span><span>${sc.name}</span>${stars}`;
      btn.title = i >= state.unlocked
        ? `Clear ${SCENES[i - 1].name} to unlock`
        : `${sc.name} — ${sc.diffs.length} differences`;
      btn.addEventListener("click", () => { audio.unlock(); audio.click(); startScene(i); });
      bar.appendChild(btn);
    });
  }

  /* ---- overlays ---------------------------------------------------- */
  function showOverlay(html) {
    const ov = $("overlay");
    ov.innerHTML = `<div class="card">${html}</div>`;
    ov.hidden = false;
  }
  function hideOverlay() { $("overlay").hidden = true; $("overlay").innerHTML = ""; }
  function starRow(n) {
    return `<div class="card-stars">${"★".repeat(n)}<span class="dim">${"★".repeat(3 - n)}</span></div>`;
  }
  function wireCardButtons(actions) {
    for (const [id, fn] of Object.entries(actions)) {
      const el = $(id);
      if (el) el.addEventListener("click", () => { audio.unlock(); audio.click(); fn(); });
    }
  }

  /* ---- scene flow -------------------------------------------------- */
  function startScene(index, keepScoreBaseline = false) {
    state.sceneIndex = index;
    if (!keepScoreBaseline) state.scoreAtSceneStart = state.score;
    state.found = new Set();
    state.mistakes = 0;
    state.hintsLeft = HINTS_PER_SCENE;
    state.hintsUsed = 0;
    state.streak = 0;
    state.timeLeft = scene().time;
    state.phase = "playing";
    state.startedAt = performance.now();
    particles = []; floaters = []; missMarks = []; hintRing = null;
    lastWholeSecond = Math.ceil(state.timeLeft);
    hideOverlay();
    document.title = `${scene().name} · Double Lantern — Spot the Difference`;
    setStatus(`${scene().name}: find ${scene().diffs.length} differences before the lantern burns down.`);
    refreshHud();
  }

  function restartScene() {
    state.score = state.scoreAtSceneStart;
    startScene(state.sceneIndex, true);
    setStatus(`${scene().name} restarted — ${scene().diffs.length} differences to find.`);
  }

  function starsForRun() {
    if (state.mistakes === 0 && state.hintsUsed === 0) return 3;
    if (state.mistakes <= 2 && state.hintsUsed <= 1) return 2;
    return 1;
  }

  function clearScene() {
    const bonus = Math.floor(state.timeLeft) * TIME_BONUS_PER_SECOND;
    state.score += bonus;
    const earned = starsForRun();
    state.stars[state.sceneIndex] = Math.max(state.stars[state.sceneIndex], earned);
    const isLast = state.sceneIndex === SCENES.length - 1;
    state.unlocked = Math.max(state.unlocked, Math.min(SCENES.length, state.sceneIndex + 2));
    saveProgress();
    const totalStars = state.stars.reduce((a, b) => a + b, 0);
    if (isLast && state.stars.every((s) => s > 0)) {
      state.phase = "campaign";
      audio.campaignClear();
      showOverlay(`
        <h2>🏮 Both lanterns lit!</h2>
        ${starRow(earned)}
        <p>You cleared every scene — all ${SCENES.reduce((a, s) => a + s.diffs.length, 0)} differences found.</p>
        <p class="card-score">Final score ${state.score.toLocaleString("en-US")} · ${totalStars} / ${SCENES.length * 3} stars</p>
        <p>Time bonus +${bonus}. Replay any scene to chase three stars.</p>
        <div class="card-buttons">
          <button id="card-replay" type="button">Replay ${scene().name}</button>
          <button id="card-again" type="button" class="primary">Play again from Harbor Dawn</button>
        </div>`);
      wireCardButtons({
        "card-replay": () => { state.score = state.scoreAtSceneStart; startScene(state.sceneIndex, true); },
        "card-again": () => { state.score = 0; startScene(0); },
      });
    } else {
      state.phase = "cleared";
      audio.sceneClear();
      showOverlay(`
        <h2>${scene().name} cleared!</h2>
        ${starRow(earned)}
        <p>Every difference spotted with ${fmtTime(state.timeLeft)} to spare.</p>
        <p class="card-score">Score ${state.score.toLocaleString("en-US")} <span style="font-weight:400">(time bonus +${bonus})</span></p>
        <p>${state.mistakes} miss${state.mistakes === 1 ? "" : "es"} · ${state.hintsUsed} hint${state.hintsUsed === 1 ? "" : "s"} · best streak ×${state.bestStreak}</p>
        <div class="card-buttons">
          <button id="card-replay" type="button">Replay for stars</button>
          <button id="card-next" type="button" class="primary">Next: ${SCENES[state.sceneIndex + 1].name} →</button>
        </div>`);
      wireCardButtons({
        "card-replay": () => { state.score = state.scoreAtSceneStart; startScene(state.sceneIndex, true); },
        "card-next": () => startScene(state.sceneIndex + 1),
      });
    }
    setStatus(left0Message());
    refreshHud();
  }
  function left0Message() { return "All differences found — scene complete!"; }

  function failScene() {
    state.phase = "failed";
    state.timeLeft = 0;
    audio.timeUp();
    showOverlay(`
      <h2>The lantern burned down…</h2>
      <p>${remaining()} difference${remaining() === 1 ? " was" : "s were"} still hiding in ${scene().name}.</p>
      <p class="card-score">Score ${state.score.toLocaleString("en-US")}</p>
      <p>Tip: sweep one picture corner to corner, and spend hints on the last few.</p>
      <div class="card-buttons">
        <button id="card-retry" type="button" class="primary">Try ${scene().name} again</button>
      </div>`);
    wireCardButtons({ "card-retry": restartScene });
    setStatus("Time up — the remaining differences stay hidden this round.");
    refreshHud();
  }

  function togglePause(force) {
    if (state.phase === "playing" && force !== false) {
      state.phase = "paused";
      showOverlay(`
        <h2>Paused</h2>
        <p>${scene().name} · ${remaining()} differences remaining · ${fmtTime(state.timeLeft)} left</p>
        <div class="card-buttons">
          <button id="card-resume" type="button" class="primary">Resume</button>
          <button id="card-restart" type="button">Restart scene</button>
        </div>`);
      wireCardButtons({
        "card-resume": () => togglePause(false),
        "card-restart": restartScene,
      });
    } else if (state.phase === "paused" && force !== true) {
      state.phase = "playing";
      hideOverlay();
    }
    refreshHud();
  }

  /* ---- marking ----------------------------------------------------- */
  function burst(panel, x, y, col) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
      const sp = 34 + Math.random() * 66;
      particles.push({
        panel, x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 26,
        life: 0, maxLife: 0.55 + Math.random() * 0.4,
        col, r: 2 + Math.random() * 2.6,
      });
    }
  }

  function markAt(panel, x, y) {
    if (state.phase !== "playing") return;
    audio.unlock();
    const diffs = scene().diffs;
    let best = null, bestDist = Infinity;
    for (const df of diffs) {
      const dist = Math.hypot(x - df.x, y - df.y);
      if (dist < bestDist) { bestDist = dist; best = df; }
    }
    if (best && bestDist <= best.r + 6) {
      if (state.found.has(best.id)) {
        setStatus("That one is already marked — keep looking.");
        return;
      }
      state.found.add(best.id);
      const gained = POINTS_FIND + POINTS_STREAK_STEP * state.streak;
      state.score += gained;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      if (hintRing && hintRing.diff.id === best.id) hintRing = null;
      audio.found(state.streak - 1);
      for (const p of [0, 1]) {
        burst(p, best.x, best.y, "#3ddc84");
        floaters.push({ panel: p, x: best.x, y: best.y - best.r * 0.8, text: `+${gained}`, col: "#2f9e5f", life: 0 });
      }
      const left = remaining();
      setStatus(left === 0
        ? `Found: ${best.label}. That was the last one!`
        : `Found: ${best.label}. ${left} to go.`);
      refreshHud();
      if (left === 0) {
        /* let the last ring sparkle for a beat before the card lands */
        state.phase = "clearing";
        setTimeout(() => { if (state.phase === "clearing") clearScene(); }, shot ? 0 : 650);
      }
      return;
    }
    /* a miss: points, seconds, streak — and a red ✕ where you poked */
    state.mistakes += 1;
    state.streak = 0;
    state.score = Math.max(state.scoreAtSceneStart, state.score - PENALTY_MISS_POINTS);
    state.timeLeft = Math.max(0, state.timeLeft - PENALTY_MISS_SECONDS);
    missMarks.push({ panel, x, y, life: 0 });
    floaters.push({ panel, x, y: y - 16, text: `−${PENALTY_MISS_POINTS} · −${PENALTY_MISS_SECONDS}s`, col: "#e05252", life: 0 });
    const cv = canvases[panel];
    cv.classList.remove("shake");
    void cv.offsetWidth; /* restart the shake animation */
    cv.classList.add("shake");
    audio.miss();
    setStatus(`No difference there — −${PENALTY_MISS_POINTS} pts, −${PENALTY_MISS_SECONDS}s. ${remaining()} still hiding.`);
    refreshHud();
    if (state.timeLeft <= 0) failScene();
  }

  function useHint() {
    if (state.phase !== "playing" || state.hintsLeft <= 0 || remaining() === 0) return;
    audio.unlock();
    const unfound = scene().diffs.filter((df) => !state.found.has(df.id));
    const pick = unfound[Math.floor(Math.random() * unfound.length)];
    state.hintsLeft -= 1;
    state.hintsUsed += 1;
    state.score = Math.max(state.scoreAtSceneStart, state.score - HINT_POINTS);
    state.timeLeft = Math.max(0, state.timeLeft - HINT_SECONDS);
    hintRing = { diff: pick, until: performance.now() + 3000 };
    audio.hint();
    setStatus(`Hint: watch the golden ring (−${HINT_POINTS} pts, −${HINT_SECONDS}s). ${state.hintsLeft} hint${state.hintsLeft === 1 ? "" : "s"} left.`);
    refreshHud();
    if (state.timeLeft <= 0) failScene();
  }

  /* ---- input ------------------------------------------------------- */
  function canvasPoint(cv, clientX, clientY) {
    const rect = cv.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  }
  canvases.forEach((cv, panel) => {
    cv.addEventListener("pointerdown", (ev) => {
      const pt = canvasPoint(cv, ev.clientX, ev.clientY);
      magnifier.panel = panel; magnifier.x = pt.x; magnifier.y = pt.y;
      markAt(panel, pt.x, pt.y);
    });
    cv.addEventListener("focus", () => { magnifier.panel = panel; });
  });

  $("btn-hint").addEventListener("click", useHint);
  $("btn-pause").addEventListener("click", () => { audio.unlock(); audio.click(); togglePause(); });
  $("btn-restart").addEventListener("click", () => {
    if (state.phase === "campaign") return;
    audio.unlock(); audio.click(); restartScene();
  });
  $("btn-mute").addEventListener("click", toggleMute);
  function toggleMute() {
    audio.unlock();
    const muted = audio.setMuted(!audio.isMuted());
    $("btn-mute").innerHTML = muted ? "Sound off <kbd>M</kbd>" : "Sound on <kbd>M</kbd>";
    setStatus(muted ? "Sound off." : "Sound on.");
  }

  document.addEventListener("keydown", (ev) => {
    const key = ev.key;
    const onButton = document.activeElement && document.activeElement.tagName === "BUTTON";
    if (key.startsWith("Arrow")) {
      ev.preventDefault();
      audio.unlock();
      magnifier.visible = true;
      const step = ev.shiftKey ? 26 : 11;
      if (key === "ArrowLeft") magnifier.x -= step;
      if (key === "ArrowRight") magnifier.x += step;
      if (key === "ArrowUp") magnifier.y -= step;
      if (key === "ArrowDown") magnifier.y += step;
      magnifier.x = Math.max(8, Math.min(W - 8, magnifier.x));
      magnifier.y = Math.max(8, Math.min(H - 8, magnifier.y));
      canvases[magnifier.panel].focus();
      return;
    }
    if (key === "Tab" && magnifier.visible) {
      ev.preventDefault();
      magnifier.panel = 1 - magnifier.panel;
      canvases[magnifier.panel].focus();
      setStatus(`Magnifier on the ${magnifier.panel === 0 ? "ORIGINAL" : "TWIN"} picture.`);
      return;
    }
    if ((key === "Enter" || key === " ") && magnifier.visible && !onButton) {
      ev.preventDefault();
      markAt(magnifier.panel, magnifier.x, magnifier.y);
      return;
    }
    switch (key.toLowerCase()) {
      case "h": useHint(); break;
      case "p": audio.unlock(); togglePause(); break;
      case "escape": if (state.phase === "paused") togglePause(false); else togglePause(true); break;
      case "r": if (state.phase !== "campaign") restartScene(); break;
      case "m": toggleMute(); break;
      default: break;
    }
  });

  /* ---- drawing one panel ------------------------------------------- */
  function drawPanel(panel, t, dt) {
    const c = ctxs[panel];
    const diffSet = panel === 0 ? new Set() : new Set(scene().diffs.map((df) => df.id));
    c.clearRect(0, 0, W, H);
    scene().draw(c, diffSet, t);

    /* hint ring: golden, shrinking onto the hiding spot */
    if (hintRing) {
      /* in screenshot staging the ring holds a fixed, photogenic radius */
      const leftMs = state.frozen ? 1650 : hintRing.until - performance.now();
      if (leftMs <= 0) hintRing = null;
      else {
        const df = hintRing.diff;
        const frac = leftMs / 3000;
        const r = df.r * (0.85 + frac * 1.5);
        c.beginPath(); c.arc(df.x, df.y, r, 0, Math.PI * 2);
        c.strokeStyle = `rgba(255,180,40,${0.45 + 0.55 * (1 - frac)})`;
        c.lineWidth = 4.5; c.stroke();
        c.beginPath(); c.arc(df.x, df.y, r + 9, 0, Math.PI * 2);
        c.strokeStyle = "rgba(255,205,100,0.4)"; c.lineWidth = 2.4; c.stroke();
      }
    }

    /* found rings mirrored on both pictures, with a check badge */
    for (const df of scene().diffs) {
      if (!state.found.has(df.id)) continue;
      const r = Math.max(19, df.r * 0.82) + Math.sin(t * 3.2) * 1.6;
      c.beginPath(); c.arc(df.x, df.y, r, 0, Math.PI * 2);
      c.strokeStyle = "#2fbf71"; c.lineWidth = 4.2; c.stroke();
      c.beginPath(); c.arc(df.x, df.y, r + 4.5, 0, Math.PI * 2);
      c.strokeStyle = "rgba(61,220,132,0.35)"; c.lineWidth = 2.4; c.stroke();
      const bx = df.x + r * 0.72, by = df.y - r * 0.72;
      c.beginPath(); c.arc(bx, by, 10.5, 0, Math.PI * 2);
      c.fillStyle = "#2fbf71"; c.fill();
      c.strokeStyle = "#ffffff"; c.lineWidth = 2.2; c.stroke();
      c.beginPath();
      c.moveTo(bx - 4.6, by + 0.4); c.lineTo(bx - 1.2, by + 3.8); c.lineTo(bx + 5, by - 3.8);
      c.strokeStyle = "#ffffff"; c.lineWidth = 2.8; c.lineCap = "round"; c.lineJoin = "round";
      c.stroke();
    }

    /* red ✕ marks where misses landed */
    for (const m of missMarks) {
      if (m.panel !== panel) continue;
      const a = Math.max(0, 1 - m.life / 0.95);
      c.strokeStyle = `rgba(230,50,50,${a})`;
      c.lineWidth = 4.6; c.lineCap = "round";
      const s = 11;
      c.beginPath();
      c.moveTo(m.x - s, m.y - s); c.lineTo(m.x + s, m.y + s);
      c.moveTo(m.x + s, m.y - s); c.lineTo(m.x - s, m.y + s);
      c.stroke();
    }

    /* sparkles + floating score text */
    for (const p of particles) {
      if (p.panel !== panel) continue;
      const a = Math.max(0, 1 - p.life / p.maxLife);
      c.beginPath(); c.arc(p.x, p.y, p.r * a + 0.6, 0, Math.PI * 2);
      c.fillStyle = p.col; c.globalAlpha = a; c.fill(); c.globalAlpha = 1;
    }
    c.textAlign = "center";
    for (const f of floaters) {
      if (f.panel !== panel) continue;
      const a = Math.max(0, 1 - f.life / 1.15);
      c.font = "800 19px 'Segoe UI', Arial, sans-serif";
      c.globalAlpha = a;
      c.lineWidth = 4; c.strokeStyle = "rgba(255,255,255,0.9)";
      c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.col; c.fillText(f.text, f.x, f.y);
      c.globalAlpha = 1;
    }

    /* keyboard magnifier: a real 1.8× lens over the same drawing */
    if (magnifier.visible && magnifier.panel === panel && state.phase === "playing") {
      const { x, y } = magnifier;
      const R = 56, zoom = 1.8;
      c.save();
      c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.clip();
      c.translate(x, y); c.scale(zoom, zoom); c.translate(-x, -y);
      scene().draw(c, diffSet, t);
      c.restore();
      c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2);
      c.strokeStyle = "#ffb84d"; c.lineWidth = 4; c.stroke();
      c.beginPath(); c.arc(x, y, R + 4, 0, Math.PI * 2);
      c.strokeStyle = "rgba(255,184,77,0.35)"; c.lineWidth = 2; c.stroke();
      c.strokeStyle = "rgba(255,90,90,0.9)"; c.lineWidth = 2.2; c.lineCap = "round";
      c.beginPath();
      c.moveTo(x - 13, y); c.lineTo(x - 4, y);
      c.moveTo(x + 4, y); c.lineTo(x + 13, y);
      c.moveTo(x, y - 13); c.lineTo(x, y - 4);
      c.moveTo(x, y + 4); c.lineTo(x, y + 13);
      c.stroke();
      line2(c, x + R * 0.72, y + R * 0.72, x + R * 1.18, y + R * 1.18, "#8a5a2a", 9);
    }
    void dt;
  }
  function line2(c, x1, y1, x2, y2, col, w) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.stroke();
  }

  /* ---- main loop --------------------------------------------------- */
  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = (now - state.startedAt) / 1000;

    if (state.phase === "playing" && !state.frozen) {
      state.timeLeft -= dt;
      const whole = Math.ceil(state.timeLeft);
      if (whole !== lastWholeSecond) {
        lastWholeSecond = whole;
        if (whole <= 10 && whole > 0) audio.tick();
        refreshHud();
      }
      if (state.timeLeft <= 0) failScene();
    }
    /* age the juice */
    for (const p of particles) {
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
    }
    particles = particles.filter((p) => p.life < p.maxLife);
    for (const f of floaters) { f.life += dt; f.y -= 34 * dt; }
    floaters = floaters.filter((f) => f.life < 1.15);
    for (const m of missMarks) m.life += dt;
    missMarks = missMarks.filter((m) => m.life < 0.95);

    drawPanel(0, t, dt);
    drawPanel(1, t, dt);
    requestAnimationFrame(frame);
  }

  /* ---- screenshot staging (?shot=…) -------------------------------- */
  function stageShot(name) {
    state.frozen = true;
    const markFound = (ids) => ids.forEach((id) => state.found.add(id));
    if (name === "cover") {
      /* mid-game harbor: 3 ringed, 6 still hiding, counter loud */
      startScene(0);
      markFound(["flag", "gull", "buoy"]);
      state.score = 150 + 175 + 200;
      state.streak = 3; state.bestStreak = 3;
      state.timeLeft = 118;
      setStatus("Found: the buoy was repainted. 6 to go.");
    } else if (name === "observatory") {
      state.unlocked = 4;
      state.stars = [3, 2, 3, 0, 0, 0];
      startScene(3);
      markFound(["ring", "star"]);
      state.score = 2840; state.streak = 2; state.bestStreak = 5;
      state.timeLeft = 132;
      state.hintsLeft = 2; state.hintsUsed = 1;
      const target = scene().diffs.find((df) => df.id === "comet");
      /* frozen staging holds the ring at a photogenic radius (see drawPanel) */
      hintRing = { diff: target, until: performance.now() + 1650 };
      setStatus("Hint: watch the golden ring. 2 hints left.");
    } else if (name === "reef") {
      state.unlocked = 6;
      state.stars = [3, 3, 2, 3, 2, 0];
      startScene(5);
      markFound(["turtle", "jelly", "clown", "crab"]);
      state.score = 5125; state.streak = 4; state.bestStreak = 6;
      state.timeLeft = 96;
      setStatus("Found: the crab found a party hat. 4 to go.");
    } else if (name === "win") {
      state.unlocked = 6;
      state.stars = [3, 3, 2, 3, 3, 3];
      startScene(5);
      markFound(scene().diffs.map((df) => df.id));
      state.score = 6890; state.streak = 8; state.bestStreak = 9;
      state.timeLeft = 74;
      state.phase = "campaign";
      showOverlay(`
        <h2>🏮 Both lanterns lit!</h2>
        ${starRow(3)}
        <p>You cleared every scene — all ${SCENES.reduce((a, s) => a + s.diffs.length, 0)} differences found.</p>
        <p class="card-score">Final score ${state.score.toLocaleString("en-US")} · 17 / 18 stars</p>
        <p>Replay any scene to chase three stars.</p>
        <div class="card-buttons">
          <button id="card-replay" type="button">Replay Coral Reef</button>
          <button id="card-again" type="button" class="primary">Play again from Harbor Dawn</button>
        </div>`);
      setStatus("All differences found — scene complete!");
    } else {
      startScene(0);
    }
    state.frozen = true;
    refreshHud();
  }

  /* ---- boot -------------------------------------------------------- */
  loadProgress();
  if (shot) stageShot(shot);
  else startScene(0);
  refreshHud();
  requestAnimationFrame(frame);
})();
