"use strict";
/* Double Lantern — the six pictures.
 *
 * Every scene is ONE draw function. The ORIGINAL panel calls it with an
 * empty difference set; the TWIN calls the same function with every
 * difference id switched on. Because both panels run identical code, the
 * pair is guaranteed pixel-identical except at the planted changes:
 * colour swaps, vanishings, additions and state flips.
 *
 * Coordinates live in a fixed 560×400 stage. `t` is seconds since the
 * scene started and only drives shimmer/twinkle/flicker — animation never
 * moves a difference, so a careful eye is never cheated by motion.
 */
window.LanternScenes = (() => {
  const W = 560, H = 400;

  /* ---- tiny drawing kit ------------------------------------------- */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function circ(c, x, y, r, fill) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function ell(c, x, y, rx, ry, fill, rot = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function poly(c, pts, fill) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
  }
  function line(c, x1, y1, x2, y2, stroke, width = 2) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = stroke; c.lineWidth = width; c.lineCap = "round"; c.stroke();
  }
  function vgrad(c, y0, y1, stops) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    for (const [at, col] of stops) g.addColorStop(at, col);
    return g;
  }
  function star(c, x, y, r, fill) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      i === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function cloud(c, x, y, s, fill) {
    c.fillStyle = fill;
    ell(c, x, y, 34 * s, 15 * s, fill);
    ell(c, x - 24 * s, y + 5 * s, 24 * s, 12 * s, fill);
    ell(c, x + 26 * s, y + 5 * s, 26 * s, 13 * s, fill);
    ell(c, x + 2 * s, y - 9 * s, 24 * s, 14 * s, fill);
  }
  function gull(c, x, y, s, col = "#ffffff") {
    c.beginPath();
    c.moveTo(x - 13 * s, y);
    c.quadraticCurveTo(x - 5 * s, y - 8 * s, x, y - 1 * s);
    c.quadraticCurveTo(x + 5 * s, y - 8 * s, x + 13 * s, y);
    c.strokeStyle = col; c.lineWidth = 2.6 * s; c.lineCap = "round"; c.stroke();
    ell(c, x, y + 1 * s, 5 * s, 3 * s, col);
  }
  /* Deterministic scatter so both panels twinkle in the same places. */
  function seeded(i, salt = 0) {
    const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return v - Math.floor(v);
  }
  function windowPane(c, x, y, w, h, lit) {
    rr(c, x, y, w, h, 3);
    c.fillStyle = lit ? "#ffd98a" : "#33506e"; c.fill();
    c.strokeStyle = "rgba(60,40,20,0.55)"; c.lineWidth = 2; c.stroke();
    line(c, x + w / 2, y + 1, x + w / 2, y + h - 1, "rgba(60,40,20,0.45)", 2);
    line(c, x + 1, y + h / 2, x + w - 1, y + h / 2, "rgba(60,40,20,0.45)", 2);
    if (lit) { circ(c, x + w / 2, y + h / 2, w * 0.85, "rgba(255,200,90,0.16)"); }
  }
  function cat(c, x, y, s, fur = "#3a3f52", belly = "#e8e4da") {
    ell(c, x, y, 15 * s, 10 * s, fur);                       // body loaf
    circ(c, x + 13 * s, y - 8 * s, 8.5 * s, fur);            // head
    poly(c, [[x + 6 * s, y - 14 * s], [x + 8 * s, y - 22 * s], [x + 12 * s, y - 15 * s]], fur);
    poly(c, [[x + 15 * s, y - 15 * s], [x + 19 * s, y - 22 * s], [x + 20 * s, y - 13 * s]], fur);
    ell(c, x + 14 * s, y - 5 * s, 4.5 * s, 3.4 * s, belly);  // muzzle
    circ(c, x + 10.5 * s, y - 10 * s, 1.4 * s, "#ffd98a");
    circ(c, x + 17 * s, y - 10 * s, 1.4 * s, "#ffd98a");
    c.beginPath();                                            // tail curl
    c.moveTo(x - 14 * s, y + 2 * s);
    c.quadraticCurveTo(x - 26 * s, y - 2 * s, x - 22 * s, y - 14 * s);
    c.strokeStyle = fur; c.lineWidth = 4.5 * s; c.lineCap = "round"; c.stroke();
  }

  /* ================================================================= */
  /* 1 · HARBOR DAWN                                                    */
  /* ================================================================= */
  function drawHarbor(c, d, t) {
    const on = (id) => d.has(id);
    c.fillStyle = vgrad(c, 0, 400, [[0, "#7fb2e0"], [0.45, "#bfe0f2"], [0.62, "#ffe3b3"], [1, "#ffd9a0"]]);
    c.fillRect(0, 0, W, H);
    circ(c, 86, 66, 40, "rgba(255,214,120,0.35)");
    circ(c, 86, 66, 27, "#ffdf8e");
    cloud(c, 196, 52, 0.9, "rgba(255,255,255,0.92)");
    if (!on("cloud")) cloud(c, 332, 58, 0.72, "rgba(255,255,255,0.9)");
    cloud(c, 452, 40, 0.6, "rgba(255,255,255,0.85)");
    gull(c, 262, 96, 1); gull(c, 300, 78, 0.75); gull(c, 150, 120, 0.8);
    if (on("gull")) gull(c, 238, 64, 1.05);

    /* distant headland + lighthouse */
    poly(c, [[392, 252], [452, 196], [560, 214], [560, 262], [392, 262]], "#6d8fae");
    poly(c, [[452, 196], [560, 214], [560, 236], [470, 222]], "#7fa0bc");
    const lx = 468;
    poly(c, [[lx - 17, 212], [lx - 11, 118], [lx + 11, 118], [lx + 17, 212]], "#f4efe4");
    c.save();
    c.beginPath();
    c.moveTo(lx - 17, 212); c.lineTo(lx - 11, 118); c.lineTo(lx + 11, 118); c.lineTo(lx + 17, 212);
    c.closePath(); c.clip();
    c.fillStyle = "#e05252";
    c.fillRect(lx - 18, 138, 36, 17); c.fillRect(lx - 18, 172, 36, 17);
    c.restore();
    rr(c, lx - 14, 104, 28, 16, 3); c.fillStyle = "#37415c"; c.fill();
    circ(c, lx, 112, 6, on("beam") ? "#5a6a86" : "#ffe9a8");
    poly(c, [[lx - 16, 104], [lx, 88], [lx + 16, 104]], "#c94040");
    if (!on("beam")) {
      const flicker = 0.20 + 0.05 * Math.sin(t * 2.2);
      poly(c, [[lx - 4, 108], [lx - 150, 66], [lx - 150, 128], [lx - 4, 118]],
        `rgba(255,236,160,${flicker})`);
    }
    windowPane(c, lx - 5, 192, 10, 13, true);

    /* harbour houses on the left quay */
    const houses = [
      { x: 18, w: 62, h: 74, wall: "#f2d5a7", roof: "#b8543f" },
      { x: 86, w: 54, h: 58, wall: "#f7e8c9", roof: "#8a5a44" },
      { x: 146, w: 66, h: 84, wall: "#eec9a0", roof: "#a34a3a" },
      { x: 218, w: 52, h: 62, wall: "#f4e3c2", roof: "#7d6a4f" },
    ];
    for (const hs of houses) {
      const base = 268;
      c.fillStyle = hs.wall; c.fillRect(hs.x, base - hs.h, hs.w, hs.h);
      poly(c, [[hs.x - 5, base - hs.h], [hs.x + hs.w / 2, base - hs.h - 24], [hs.x + hs.w + 5, base - hs.h]], hs.roof);
      windowPane(c, hs.x + 9, base - hs.h + 14, 15, 18, true);
      windowPane(c, hs.x + hs.w - 24, base - hs.h + 14, 15, 18, false);
      rr(c, hs.x + hs.w / 2 - 8, base - 30, 16, 30, 6); c.fillStyle = "#6d4a2f"; c.fill();
    }
    /* the one window whose lamp goes out in the twin */
    windowPane(c, 168, 214, 17, 20, !on("window"));

    /* sea */
    c.fillStyle = vgrad(c, 262, 400, [[0, "#4f9db8"], [0.4, "#2f7fa3"], [1, "#1d5f83"]]);
    c.fillRect(0, 262, W, 138);
    c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 2; c.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const y = 274 + seeded(i, 3) * 112;
      const x = seeded(i, 7) * 520 + 8 + Math.sin(t * 1.4 + i) * 5;
      const len = 14 + seeded(i, 9) * 22;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
    }
    /* sun glitter path */
    c.fillStyle = "rgba(255,220,140,0.20)";
    for (let i = 0; i < 9; i++) {
      const y = 270 + i * 14;
      ell(c, 86 + Math.sin(t * 1.8 + i * 1.7) * 7, y, 26 - i, 2.6, "rgba(255,220,140,0.20)");
    }

    /* left fishing boat with the flag that changes colour */
    const bob = Math.sin(t * 1.6) * 2.2;
    c.save(); c.translate(0, bob);
    line(c, 128, 196, 128, 118, "#6d4a2f", 4);
    poly(c, [[128, 118], [128, 136], [152, 127]], on("flag") ? "#2ec4b6" : "#e05252");
    poly(c, [[130, 140], [130, 192], [168, 192]], "#fff6e3");
    poly(c, [[126, 146], [126, 192], [96, 192]], "#ffe9c4");
    poly(c, [[74, 196], [184, 196], [166, 222], [92, 222]], "#8a4b2a");
    c.fillStyle = "#a55f36"; c.fillRect(74, 196, 110, 7);
    circ(c, 104, 210, 5, "#ffd98a"); circ(c, 130, 210, 5, "#ffd98a"); circ(c, 156, 210, 5, "#ffd98a");
    c.restore();
    ell(c, 129, 228 + bob * 0.4, 58, 5, "rgba(255,255,255,0.28)");

    /* right sailboat — its sail stripe swaps colour */
    const bob2 = Math.sin(t * 1.3 + 2) * 2;
    c.save(); c.translate(0, bob2);
    line(c, 386, 286, 386, 196, "#5d4028", 4);
    poly(c, [[390, 200], [390, 280], [436, 280]], "#ffffff");
    c.save();
    c.beginPath(); c.moveTo(390, 200); c.lineTo(390, 280); c.lineTo(436, 280); c.closePath(); c.clip();
    c.fillStyle = on("sail") ? "#8e5bd6" : "#f59b2e";
    c.fillRect(388, 238, 52, 15);
    c.restore();
    poly(c, [[382, 210], [382, 280], [348, 280]], "#ffe9c4");
    poly(c, [[338, 284], [444, 284], [426, 308], [356, 308]], "#37506e");
    c.fillStyle = "#e05252"; c.fillRect(338, 284, 106, 6);
    c.restore();
    ell(c, 391, 314 + bob2 * 0.4, 54, 5, "rgba(255,255,255,0.25)");

    /* striped buoy */
    const buoyBob = Math.sin(t * 2 + 1) * 2.4;
    c.save(); c.translate(84, 322 + buoyBob);
    poly(c, [[-13, 12], [13, 12], [8, -14], [-8, -14]], on("buoy") ? "#ffc93c" : "#e05252");
    c.fillStyle = "#ffffff"; c.fillRect(-10.5, -4, 21, 7);
    circ(c, 0, -19, 4.5, "#37415c");
    c.restore();
    ell(c, 84, 340, 22, 3.6, "rgba(255,255,255,0.3)");

    /* wooden dock across the foreground */
    c.fillStyle = "#8a6238"; c.fillRect(0, 352, W, 48);
    c.fillStyle = "#75522e"; c.fillRect(0, 352, W, 8);
    for (let x = 6; x < W; x += 46) line(c, x, 360, x, 398, "rgba(70,45,20,0.5)", 2);
    for (const px of [40, 210, 380, 520]) { c.fillStyle = "#5d4028"; c.fillRect(px, 344, 11, 26); }
    /* crates, rope coil, lantern post */
    rr(c, 24, 316, 40, 36, 3); c.fillStyle = "#b98a52"; c.fill();
    line(c, 24, 316, 64, 352, "rgba(90,60,30,0.6)", 3); line(c, 64, 316, 24, 352, "rgba(90,60,30,0.6)", 3);
    rr(c, 36, 288, 32, 28, 3); c.fillStyle = "#c79a5f"; c.fill();
    line(c, 36, 288, 68, 316, "rgba(90,60,30,0.55)", 3); line(c, 68, 288, 36, 316, "rgba(90,60,30,0.55)", 3);
    c.beginPath(); c.arc(258, 344, 15, 0, Math.PI * 2);
    c.strokeStyle = "#d9b878"; c.lineWidth = 5; c.stroke();
    c.beginPath(); c.arc(258, 344, 8, 0, Math.PI * 2); c.stroke();
    line(c, 522, 352, 522, 288, "#37415c", 5);
    circ(c, 522, 282, 17, "rgba(255,205,100,0.30)");
    rr(c, 513, 268, 18, 24, 5); c.fillStyle = "#ffd98a"; c.fill();
    c.strokeStyle = "#37415c"; c.lineWidth = 2.5; c.stroke();
    poly(c, [[510, 268], [522, 258], [534, 268]], "#37415c");

    if (!on("cat")) cat(c, 322, 340, 1.05);
    /* barrels — the twin gains a third */
    const barrel = (x, y) => {
      rr(c, x - 14, y - 34, 28, 34, 7); c.fillStyle = "#9a6a3c"; c.fill();
      c.fillStyle = "#6d4a2f"; c.fillRect(x - 14, y - 27, 28, 4); c.fillRect(x - 14, y - 10, 28, 4);
      ell(c, x, y - 34, 14, 4, "#b98a52");
    };
    barrel(448, 352); barrel(478, 352);
    if (on("barrel")) barrel(408, 352);
  }

  /* ================================================================= */
  /* 2 · MARKET MORNING                                                 */
  /* ================================================================= */
  function awning(c, x, y, w, colA, colB) {
    const stripes = 7, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      c.fillStyle = i % 2 === 0 ? colA : colB;
      c.beginPath();
      c.moveTo(x + i * sw, y + 16);
      c.lineTo(x + i * sw + 6, y);
      c.lineTo(x + (i + 1) * sw + 6, y);
      c.lineTo(x + (i + 1) * sw, y + 16);
      c.closePath(); c.fill();
      c.beginPath();
      c.arc(x + i * sw + sw / 2, y + 16, sw / 2, 0, Math.PI);
      c.fill();
    }
  }
  function drawMarket(c, d, t) {
    const on = (id) => d.has(id);
    c.fillStyle = vgrad(c, 0, 400, [[0, "#8ec9ee"], [0.55, "#cdeaf7"], [1, "#fdf0d0"]]);
    c.fillRect(0, 0, W, H);
    circ(c, 508, 52, 24, "#ffdf8e"); circ(c, 508, 52, 36, "rgba(255,214,120,0.3)");
    cloud(c, 104, 46, 0.85, "rgba(255,255,255,0.94)");
    cloud(c, 392, 36, 0.62, "rgba(255,255,255,0.9)");

    /* clock tower centre-back */
    c.fillStyle = "#e8d3ac"; c.fillRect(248, 96, 64, 196);
    c.fillStyle = "#d9bf92"; c.fillRect(248, 96, 12, 196);
    poly(c, [[240, 98], [280, 48], [320, 98]], "#b8543f");
    circ(c, 280, 44, 5, "#f59b2e");
    circ(c, 280, 132, 27, "#fffaf0");
    c.beginPath(); c.arc(280, 132, 27, 0, Math.PI * 2);
    c.strokeStyle = "#8a5a44"; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      line(c, 280 + Math.cos(a) * 21, 132 + Math.sin(a) * 21,
              280 + Math.cos(a) * 24.5, 132 + Math.sin(a) * 24.5, "#8a5a44", 2);
    }
    const hourA = on("clock") ? -Math.PI / 2 + (4.15 / 12) * Math.PI * 2
                               : -Math.PI / 2 + (9.0 / 12) * Math.PI * 2;
    const minA = on("clock") ? -Math.PI / 2 + (10 / 60) * Math.PI * 2
                              : -Math.PI / 2;
    line(c, 280, 132, 280 + Math.cos(hourA) * 14, 132 + Math.sin(hourA) * 14, "#37415c", 4.5);
    line(c, 280, 132, 280 + Math.cos(minA) * 20, 132 + Math.sin(minA) * 20, "#37415c", 3);
    circ(c, 280, 132, 3.4, "#c94040");
    windowPane(c, 266, 196, 28, 40, false);
    rr(c, 264, 248, 32, 44, 14); c.fillStyle = "#6d4a2f"; c.fill();

    /* side buildings */
    const block = (x, w, h, wall, roof) => {
      c.fillStyle = wall; c.fillRect(x, 292 - h, w, h);
      poly(c, [[x - 6, 292 - h], [x + w / 2, 292 - h - 26], [x + w + 6, 292 - h]], roof);
    };
    block(6, 118, 168, "#f6ddae", "#a34a3a");
    block(436, 118, 178, "#f2d5c0", "#8a5a44");
    windowPane(c, 26, 152, 24, 32, false); windowPane(c, 78, 152, 24, 32, true);
    windowPane(c, 456, 140, 24, 32, true); windowPane(c, 508, 140, 24, 32, false);
    /* flower box whose blooms change colour */
    rr(c, 452, 178, 34, 12, 3); c.fillStyle = "#7d4a2a"; c.fill();
    const bloom = on("flowers") ? "#ffffff" : "#ff6b9d";
    for (let i = 0; i < 5; i++) {
      circ(c, 458 + i * 6.5, 176, 4.6, bloom);
      circ(c, 458 + i * 6.5, 176, 1.7, "#ffc93c");
    }
    /* shop sign — the twin's sign grows a gold star */
    rr(c, 492, 196, 56, 30, 5); c.fillStyle = "#37415c"; c.fill();
    c.fillStyle = "#ffd98a"; c.font = "bold 15px Georgia, serif";
    c.textAlign = "center"; c.fillText("BAKES", 520, 217);
    if (on("sign")) star(c, 520, 186, 11, "#ffc93c");

    /* bunting across the square — one flag drops out of the twin */
    const flagCols = ["#e05252", "#f59b2e", "#2ec4b6", "#ff6b9d", "#8e5bd6", "#ffc93c"];
    const bunt = (x0, y0, x1, y1, sag, skipIndex) => {
      c.beginPath(); c.moveTo(x0, y0);
      c.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag, x1, y1);
      c.strokeStyle = "rgba(90,70,50,0.7)"; c.lineWidth = 2; c.stroke();
      const n = 9;
      for (let i = 0; i < n; i++) {
        if (i === skipIndex) continue;
        const u = (i + 0.5) / n;
        const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ((x0 + x1) / 2) + u * u * x1;
        const py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (Math.max(y0, y1) + sag) + u * u * y1;
        const sway = Math.sin(t * 2 + i * 1.3) * 1.6;
        poly(c, [[px - 8, py], [px + 8, py], [px + sway, py + 17]], flagCols[i % flagCols.length]);
      }
    };
    bunt(14, 118, 248, 108, 34, -1);
    bunt(312, 108, 546, 116, 34, on("bunting") ? 4 : -1);
    /* hanging lantern string on the left — twin gets one more lantern */
    line(c, 10, 206, 150, 196, "rgba(90,70,50,0.7)", 2);
    const lanternAt = (x, y, col) => {
      line(c, x, y - 12, x, y - 4, "#6d4a2f", 2);
      ell(c, x, y + 7, 10, 12, col);
      ell(c, x, y + 7, 5, 12, "rgba(255,255,255,0.25)");
      c.fillStyle = "#8a4b16"; c.fillRect(x - 5, y - 6, 10, 3); c.fillRect(x - 5, y + 17, 10, 3);
    };
    lanternAt(38, 212, "#ff8a5c"); lanternAt(84, 208, "#ffd98a"); lanternAt(128, 204, "#ff6b9d");
    if (on("lantern")) lanternAt(164, 200, "#2ec4b6");

    /* cobbled square */
    c.fillStyle = vgrad(c, 292, 400, [[0, "#d9b98a"], [1, "#b98f5f"]]);
    c.fillRect(0, 292, W, 108);
    c.strokeStyle = "rgba(120,85,45,0.35)"; c.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
      const y = 306 + row * 26;
      for (let x = (row % 2) * 26 - 10; x < W; x += 52) {
        c.beginPath(); c.ellipse(x + 24, y, 24, 10, 0, 0, Math.PI); c.stroke();
      }
    }

    /* left stall — awning stripes swap red for blue */
    const stall = (x, goods) => {
      c.fillStyle = "#8a6238"; c.fillRect(x, 268, 148, 14);
      c.fillStyle = "#75522e"; c.fillRect(x + 6, 282, 10, 62); c.fillRect(x + 132, 282, 10, 62);
      line(c, x + 8, 268, x + 8, 214, "#6d4a2f", 5);
      line(c, x + 140, 268, x + 140, 214, "#6d4a2f", 5);
      goods();
    };
    stall(26, () => {
      /* crates of fruit — apples become oranges */
      const fruit = on("fruit") ? "#f59b2e" : "#e05252";
      for (const cx of [48, 96]) {
        rr(c, cx, 240, 42, 28, 3); c.fillStyle = "#b98a52"; c.fill();
        for (let i = 0; i < 4; i++) {
          circ(c, cx + 8 + i * 9, 242, 6.5, fruit);
          circ(c, cx + 12 + i * 9, 233, 6.5, fruit);
          ell(c, cx + 14 + i * 9, 227, 3.4, 1.8, "#57a773", -0.5);
        }
      }
      rr(c, 140, 246, 30, 22, 3); c.fillStyle = "#b98a52"; c.fill();
      for (let i = 0; i < 3; i++) circ(c, 148 + i * 9, 248, 6, "#a8d86e");
    });
    awning(c, 18, 196, 164, on("awning") ? "#3a7bd5" : "#e05252", "#fff6e3");

    /* right stall — bread loaves, one goes missing */
    stall(386, () => {
      rr(c, 396, 244, 128, 24, 3); c.fillStyle = "#c79a5f"; c.fill();
      const loaves = on("bread") ? 3 : 4;
      for (let i = 0; i < loaves; i++) {
        const lx2 = 414 + i * 30;
        ell(c, lx2, 240, 14, 9, "#e0a458");
        line(c, lx2 - 7, 236, lx2 - 3, 241, "#b97a34", 2.4);
        line(c, lx2 - 1, 235, lx2 + 3, 240, "#b97a34", 2.4);
        line(c, lx2 + 5, 236, lx2 + 9, 241, "#b97a34", 2.4);
      }
    });
    awning(c, 378, 196, 164, "#2ec4b6", "#fff6e3");

    /* centre fountain */
    ell(c, 280, 356, 74, 17, "#9db8c9");
    ell(c, 280, 350, 74, 17, "#c9dde9");
    ell(c, 280, 350, 62, 12.5, "#7fc4dd");
    c.fillStyle = "#aebfd0"; c.fillRect(272, 306, 16, 44);
    ell(c, 280, 306, 30, 8, "#c9dde9");
    ell(c, 280, 304, 24, 6, "#7fc4dd");
    circ(c, 280, 288, 7, "#aebfd0");
    c.strokeStyle = "rgba(160,220,245,0.85)"; c.lineWidth = 2.6; c.lineCap = "round";
    for (const dir of [-1, 1]) {
      c.beginPath(); c.moveTo(280, 292);
      c.quadraticCurveTo(280 + dir * 34, 300 + Math.sin(t * 3) * 1.5, 280 + dir * 44, 344);
      c.stroke();
      c.beginPath(); c.moveTo(280, 296);
      c.quadraticCurveTo(280 + dir * 20, 306, 280 + dir * 26, 346);
      c.stroke();
    }
    ell(c, 252, 350, 10 + Math.sin(t * 2.4) * 2, 2.6, "rgba(255,255,255,0.5)");
    ell(c, 308, 352, 9 + Math.cos(t * 2.1) * 2, 2.4, "rgba(255,255,255,0.5)");

    /* pigeons pecking — one wears a tiny hat in the twin */
    const pigeon = (x, y, flip, hat) => {
      ell(c, x, y, 13, 9, "#9aa5b8");
      ell(c, x - 2 * flip, y + 1, 8, 5.5, "#7e8aa0");
      circ(c, x + 12 * flip, y - 7, 6, "#6d7c96");
      poly(c, [[x + 17 * flip, y - 8], [x + 23 * flip, y - 6], [x + 17 * flip, y - 4]], "#f59b2e");
      circ(c, x + 13.5 * flip, y - 8.5, 1.5, "#22283a");
      poly(c, [[x - 12 * flip, y - 2], [x - 24 * flip, y - 8], [x - 22 * flip, y + 3]], "#7e8aa0");
      line(c, x - 3, y + 8, x - 3, y + 13, "#e07b6b", 2);
      line(c, x + 4, y + 8, x + 4, y + 13, "#e07b6b", 2);
      if (hat) {
        c.fillStyle = "#37415c"; c.fillRect(x + 5 * flip - 2, y - 24, 14, 11);
        ell(c, x + 12 * flip, y - 13, 11, 3, "#37415c");
        c.fillStyle = "#e05252"; c.fillRect(x + 5 * flip - 2, y - 16, 14, 3.4);
      }
    };
    pigeon(196, 362, 1, false);
    pigeon(430, 368, -1, on("hat"));
    pigeon(96, 378, 1, false);
  }

  /* ================================================================= */
  /* 3 · FOREST CAMP                                                    */
  /* ================================================================= */
  function pine(c, x, y, s, col = "#2d6a4f", trunk = "#5d4028") {
    c.fillStyle = trunk; c.fillRect(x - 4 * s, y - 26 * s, 8 * s, 26 * s);
    poly(c, [[x - 30 * s, y - 18 * s], [x + 30 * s, y - 18 * s], [x, y - 74 * s]], col);
    poly(c, [[x - 24 * s, y - 52 * s], [x + 24 * s, y - 52 * s], [x, y - 104 * s]], col);
    poly(c, [[x - 17 * s, y - 84 * s], [x + 17 * s, y - 84 * s], [x, y - 128 * s]], col);
  }
  function drawCamp(c, d, t) {
    const on = (id) => d.has(id);
    c.fillStyle = vgrad(c, 0, 400, [[0, "#2b2a55"], [0.5, "#57406e"], [0.78, "#c96f4a"], [1, "#e89a5c"]]);
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const x = seeded(i, 21) * W, y = seeded(i, 23) * 190;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
      circ(c, x, y, seeded(i, 29) * 1.5 + 0.6, `rgba(255,246,220,${tw})`);
    }
    /* moon — full in the original, crescent in the twin */
    circ(c, 478, 62, 42, "rgba(255,240,200,0.18)");
    circ(c, 478, 62, 27, "#f7ead0");
    circ(c, 468, 54, 5, "#e5d3ae"); circ(c, 488, 72, 4, "#e5d3ae"); circ(c, 486, 50, 3, "#e5d3ae");
    if (on("moon")) circ(c, 493, 52, 24, "#38335e");

    /* ridge + back pines */
    poly(c, [[0, 258], [120, 208], [260, 244], [400, 204], [560, 240], [560, 400], [0, 400]], "#3c4a63");
    pine(c, 44, 272, 1.05, "#33506b"); pine(c, 112, 262, 0.8, "#33506b");
    pine(c, 516, 268, 1.0, "#33506b"); pine(c, 452, 258, 0.72, "#33506b");
    pine(c, 330, 256, 0.66, "#33506b");

    /* meadow */
    c.fillStyle = vgrad(c, 286, 400, [[0, "#3f7a52"], [1, "#26503a"]]);
    c.fillRect(0, 286, W, 114);
    ell(c, 280, 292, 320, 26, "#47855c");
    c.strokeStyle = "rgba(140,220,160,0.4)"; c.lineWidth = 2; c.lineCap = "round";
    for (let i = 0; i < 40; i++) {
      const x = seeded(i, 31) * W, y = 306 + seeded(i, 37) * 86;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(t * 1.6 + i) * 2, y - 7); c.stroke();
    }
    /* fireflies drifting on fixed loops (never near a difference) */
    for (let i = 0; i < 12; i++) {
      const bx = 40 + seeded(i, 41) * 480, by = 250 + seeded(i, 43) * 110;
      const x = bx + Math.sin(t * 0.7 + i * 2.1) * 12;
      const y = by + Math.cos(t * 0.9 + i * 1.4) * 7;
      const glow = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.8 + i * 2.7));
      circ(c, x, y, 5.5, `rgba(255,230,140,${glow * 0.35})`);
      circ(c, x, y, 1.9, `rgba(255,240,170,${glow})`);
    }

    /* tent — orange canvas becomes teal */
    const tentCol = on("tent") ? "#2a9d8f" : "#f08a3c";
    const tentDark = on("tent") ? "#1f776c" : "#c96a28";
    poly(c, [[86, 344], [176, 344], [131, 244]], tentCol);
    poly(c, [[131, 244], [176, 344], [196, 344], [150, 262]], tentDark);
    poly(c, [[112, 344], [150, 344], [131, 282]], "#4a2f22");
    poly(c, [[131, 282], [150, 344], [140, 344]], "#6d4630");
    circ(c, 131, 306, 12, "rgba(255,205,100,0.28)");
    line(c, 131, 244, 131, 232, "#5d4028", 3);
    poly(c, [[131, 232], [150, 237], [131, 243]], "#e05252");
    line(c, 96, 330, 74, 352, "rgba(240,230,200,0.7)", 2);
    line(c, 172, 330, 196, 352, "rgba(240,230,200,0.7)", 2);

    /* string lights between two pines — one bulb dies in the twin */
    pine(c, 238, 348, 1.18, "#2d6a4f");
    pine(c, 500, 350, 1.22, "#2d6a4f");
    const bulbCols = ["#ffd98a", "#ff8a5c", "#7fe0d4", "#ff9ec4", "#ffd98a", "#a8d86e", "#ff8a5c", "#7fe0d4"];
    c.beginPath(); c.moveTo(238, 238);
    c.quadraticCurveTo(369, 292, 500, 234);
    c.strokeStyle = "rgba(40,30,40,0.75)"; c.lineWidth = 2.2; c.stroke();
    for (let i = 0; i < 8; i++) {
      const u = (i + 0.5) / 8;
      const px = (1 - u) * (1 - u) * 238 + 2 * (1 - u) * u * 369 + u * u * 500;
      const py = (1 - u) * (1 - u) * 238 + 2 * (1 - u) * u * 292 + u * u * 234;
      const dead = on("bulb") && i === 4;
      line(c, px, py, px, py + 7, "#3a3040", 2);
      if (!dead) circ(c, px, py + 13, 11, "rgba(255,220,150,0.22)");
      circ(c, px, py + 13, 5.6, dead ? "#5a5a6e" : bulbCols[i]);
    }
    /* owl on the right pine branch — eyes shut in the twin */
    line(c, 470, 252, 516, 246, "#5d4028", 6);
    ell(c, 486, 232, 13, 16, "#8a6a4a");
    ell(c, 486, 238, 8.5, 10, "#d9c3a0");
    poly(c, [[476, 220], [478, 210], [484, 218]], "#8a6a4a");
    poly(c, [[488, 218], [494, 210], [496, 220]], "#8a6a4a");
    if (on("owl")) {
      line(c, 477, 230, 483, 230, "#3a2c1e", 2.4);
      line(c, 489, 230, 495, 230, "#3a2c1e", 2.4);
    } else {
      circ(c, 480, 230, 4.6, "#fff6e3"); circ(c, 492, 230, 4.6, "#fff6e3");
      circ(c, 480, 230, 2.4, "#2b2118"); circ(c, 492, 230, 2.4, "#2b2118");
    }
    poly(c, [[483, 235], [489, 235], [486, 240]], "#f59b2e");

    /* campfire with logs, stones, kettle tripod */
    const fx = 340, fy = 356;
    circ(c, fx, fy - 16, 52 + Math.sin(t * 5) * 4, "rgba(255,160,70,0.16)");
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      ell(c, fx + Math.cos(a) * 40, fy + 8 + Math.sin(a) * 9, 9, 6.5, "#8b93a5");
    }
    line(c, fx - 24, fy + 6, fx + 22, fy - 4, "#6d4630", 8);
    line(c, fx + 24, fy + 6, fx - 22, fy - 4, "#7d5236", 8);
    const flame = (w, h, col, ph) => {
      const sway = Math.sin(t * 6 + ph) * 3;
      c.beginPath();
      c.moveTo(fx - w, fy);
      c.quadraticCurveTo(fx - w * 0.7, fy - h * 0.55, fx + sway, fy - h);
      c.quadraticCurveTo(fx + w * 0.7, fy - h * 0.55, fx + w, fy);
      c.closePath(); c.fillStyle = col; c.fill();
    };
    flame(21, 52, "#e86a2a", 0); flame(14, 40, "#f59b2e", 1.6); flame(7.5, 27, "#ffd98a", 3.1);
    for (let i = 0; i < 6; i++) {
      const rise = ((t * 26 + i * 17) % 64);
      circ(c, fx + Math.sin(i * 2.4 + t * 2) * 9, fy - 44 - rise, 1.8,
        `rgba(255,200,120,${0.75 - rise / 90})`);
    }
    line(c, fx - 34, fy + 8, fx, fy - 74, "#4a3a30", 3.4);
    line(c, fx + 34, fy + 8, fx, fy - 74, "#4a3a30", 3.4);
    line(c, fx, fy - 74, fx, fy - 58, "#4a3a30", 2.4);
    rr(c, fx - 13, fy - 58, 26, 20, 6); c.fillStyle = "#37415c"; c.fill();
    ell(c, fx, fy - 58, 13, 3.6, "#4a5a7a");

    /* log bench + guitar that vanishes, backpack that changes colour */
    rr(c, 228, 348, 92, 17, 8); c.fillStyle = "#8a6238"; c.fill();
    ell(c, 228, 356, 6, 8.5, "#c79a5f"); ell(c, 320, 356, 6, 8.5, "#c79a5f");
    if (!on("guitar")) {
      c.save(); c.translate(262, 330); c.rotate(-0.5);
      ell(c, 0, 8, 15, 12, "#c98a4a"); ell(c, 0, -4, 11, 9.5, "#d99c58");
      circ(c, 0, 0, 5, "#4a2f22");
      c.fillStyle = "#8a5a34"; c.fillRect(-3, -38, 6, 30);
      rr(c, -5, -48, 10, 12, 3); c.fillStyle = "#6d4630"; c.fill();
      c.restore();
    }
    const pack = on("pack") ? "#8e5bd6" : "#d94f4f";
    rr(c, 432, 322, 34, 42, 11); c.fillStyle = pack; c.fill();
    rr(c, 438, 340, 22, 18, 6); c.fillStyle = "rgba(0,0,0,0.22)"; c.fill();
    c.beginPath(); c.arc(449, 322, 9, Math.PI, 0);
    c.strokeStyle = pack; c.lineWidth = 5; c.stroke();
    line(c, 432, 334, 466, 334, "rgba(255,255,255,0.35)", 3);
    /* mushrooms — twin grows an extra spotted one */
    const shroom = (x, y, s) => {
      c.fillStyle = "#f2e4c9"; c.fillRect(x - 3.4 * s, y - 12 * s, 6.8 * s, 12 * s);
      c.beginPath(); c.arc(x, y - 12 * s, 11 * s, Math.PI, 0);
      c.fillStyle = "#e05252"; c.fill();
      circ(c, x - 5 * s, y - 17 * s, 2.1 * s, "#fff6e3");
      circ(c, x + 4 * s, y - 20 * s, 1.7 * s, "#fff6e3");
      circ(c, x + 1 * s, y - 14.5 * s, 1.5 * s, "#fff6e3");
    };
    shroom(58, 378, 1); shroom(84, 384, 0.7);
    if (on("shroom")) shroom(118, 380, 0.92);
  }

  /* ================================================================= */
  /* 4 · OBSERVATORY NIGHT                                              */
  /* ================================================================= */
  function drawObservatory(c, d, t) {
    const on = (id) => d.has(id);
    c.fillStyle = vgrad(c, 0, 400, [[0, "#0d1233"], [0.55, "#1d2a5e"], [0.82, "#3a3f7d"], [1, "#4a4a86"]]);
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 130; i++) {
      const x = seeded(i, 51) * W, y = seeded(i, 53) * 300;
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + i * 2.3));
      circ(c, x, y, seeded(i, 57) * 1.6 + 0.5, `rgba(255,250,230,${tw})`);
    }
    /* a few four-point sparkle stars */
    for (const [sx, sy] of [[70, 60], [300, 44], [520, 150], [150, 150]]) {
      const r = 7 + Math.sin(t * 2 + sx) * 1.6;
      poly(c, [[sx, sy - r], [sx + 2, sy - 2], [sx + r, sy], [sx + 2, sy + 2],
               [sx, sy + r], [sx - 2, sy + 2], [sx - r, sy], [sx - 2, sy - 2]],
        "rgba(255,244,200,0.9)");
    }
    /* ringed planet — its ring turns gold in the twin */
    circ(c, 452, 84, 52, "rgba(190,170,255,0.14)");
    circ(c, 452, 84, 30, "#c9a8e8");
    c.save();
    c.beginPath(); c.arc(452, 84, 30, 0, Math.PI * 2); c.clip();
    c.fillStyle = "#b18fd9"; c.fillRect(422, 74, 60, 8); c.fillRect(422, 92, 60, 6);
    ell(c, 464, 98, 9, 5, "#e8d5f7");
    c.restore();
    c.save(); c.translate(452, 88); c.rotate(-0.32);
    c.beginPath(); c.ellipse(0, 0, 56, 14, 0, 0, Math.PI * 2);
    c.strokeStyle = on("ring") ? "#ffc93c" : "#8fd8e8"; c.lineWidth = 7; c.stroke();
    c.beginPath(); c.ellipse(0, 0, 66, 17, 0, 0, Math.PI * 2);
    c.strokeStyle = on("ring") ? "rgba(255,201,60,0.45)" : "rgba(143,216,232,0.45)";
    c.lineWidth = 3.4; c.stroke();
    c.restore();
    /* crescent moon top-left — twin flips it to face the other way */
    circ(c, 74, 66, 24, "#f7ead0");
    circ(c, on("moonflip") ? 60 : 88, 58, 21, "#141a42");
    /* comet that only streaks through the twin */
    if (on("comet")) {
      const g = c.createLinearGradient(196, 52, 262, 96);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(190,240,255,0.95)");
      c.strokeStyle = g; c.lineWidth = 5; c.lineCap = "round";
      c.beginPath(); c.moveTo(196, 52); c.lineTo(258, 93); c.stroke();
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(202, 64); c.lineTo(258, 97); c.stroke();
      circ(c, 262, 96, 7, "#eafcff"); circ(c, 262, 96, 13, "rgba(190,240,255,0.35)");
    }
    /* constellation — twin gains its missing sixth star */
    const cons = [[128, 196], [162, 172], [198, 186], [226, 158], [262, 172]];
    c.strokeStyle = "rgba(200,220,255,0.5)"; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(cons[0][0], cons[0][1]);
    for (const [x, y] of cons.slice(1)) c.lineTo(x, y);
    if (on("star")) c.lineTo(292, 146);
    c.stroke();
    for (const [x, y] of cons) star(c, x, y, 6, "#fff3c4");
    if (on("star")) star(c, 292, 146, 7.5, "#ffe98a");

    /* hills + pines silhouette */
    poly(c, [[0, 330], [140, 288], [300, 322], [440, 292], [560, 324], [560, 400], [0, 400]], "#232a52");
    pine(c, 36, 356, 0.95, "#1a2145", "#141a38");
    pine(c, 84, 366, 0.7, "#1a2145", "#141a38");
    pine(c, 524, 360, 0.9, "#1a2145", "#141a38");
    c.fillStyle = "#1a2145"; c.fillRect(0, 368, W, 32);
    /* path of stepping stones to the door */
    for (let i = 0; i < 5; i++) ell(c, 236 - i * 30, 380 + (i % 2) * 6, 15, 5.5, "#3a4470");

    /* observatory building */
    const bx = 300, bw = 190, bbase = 372, btop = 252;
    c.fillStyle = "#e8e2d4"; c.fillRect(bx, btop, bw, bbase - btop);
    c.fillStyle = "#cfc6b2"; c.fillRect(bx, btop, 16, bbase - btop);
    c.fillStyle = "#b8ad96"; c.fillRect(bx - 6, btop - 8, bw + 12, 10);
    for (let i = 0; i < 6; i++) line(c, bx + 24 + i * 30, btop + 6, bx + 24 + i * 30, bbase, "rgba(150,140,115,0.35)", 2);
    /* dome with slit — open in the original, shuttered in the twin */
    c.beginPath(); c.arc(bx + bw / 2, btop - 6, 82, Math.PI, 0);
    c.fillStyle = "#9fb4c9"; c.fill();
    c.beginPath(); c.arc(bx + bw / 2, btop - 6, 82, Math.PI, 0);
    c.strokeStyle = "#7488a3"; c.lineWidth = 3; c.stroke();
    for (const a of [0.35, 0.7, 1.05, 1.4]) {
      c.beginPath();
      c.arc(bx + bw / 2, btop - 6, 82, Math.PI + a, Math.PI + a + 0.02);
      c.strokeStyle = "rgba(116,136,163,0.6)"; c.lineWidth = 2; c.stroke();
    }
    if (on("slit")) {
      rr(c, bx + bw / 2 - 17, btop - 88, 34, 82, 14);
      c.fillStyle = "#7d94b0"; c.fill();
      c.strokeStyle = "#5d7592"; c.lineWidth = 2.5; c.stroke();
      line(c, bx + bw / 2, btop - 84, bx + bw / 2, btop - 12, "#5d7592", 2.5);
    } else {
      rr(c, bx + bw / 2 - 17, btop - 88, 34, 82, 14);
      c.fillStyle = "#101736"; c.fill();
      circ(c, bx + bw / 2 - 6, btop - 66, 1.8, "#fff3c4");
      circ(c, bx + bw / 2 + 8, btop - 48, 1.5, "#fff3c4");
      /* telescope poking out of the slit */
      c.save(); c.translate(bx + bw / 2 + 2, btop - 40); c.rotate(-0.62);
      rr(c, -9, -52, 18, 58, 6); c.fillStyle = "#e8b84b"; c.fill();
      rr(c, -11, -58, 22, 12, 5); c.fillStyle = "#b8862e"; c.fill();
      c.restore();
    }
    /* flag on the dome changes colour */
    line(c, bx + bw / 2 + 58, btop - 52, bx + bw / 2 + 58, btop - 86, "#5d7592", 3);
    poly(c, [[bx + bw / 2 + 58, btop - 86], [bx + bw / 2 + 84, btop - 79], [bx + bw / 2 + 58, btop - 72]],
      on("flag") ? "#2ec4b6" : "#e05252");
    /* windows — one lamp goes out; door with round window */
    windowPane(c, bx + 26, btop + 34, 26, 34, true);
    windowPane(c, bx + bw - 52, btop + 34, 26, 34, !on("window"));
    rr(c, bx + bw / 2 - 21, bbase - 62, 42, 62, 18); c.fillStyle = "#5d4a7a"; c.fill();
    circ(c, bx + bw / 2, bbase - 44, 10, "#ffd98a");
    c.beginPath(); c.arc(bx + bw / 2, bbase - 44, 10, 0, Math.PI * 2);
    c.strokeStyle = "#43345e"; c.lineWidth = 3; c.stroke();
    circ(c, bx + bw / 2 + 14, bbase - 24, 3.2, "#ffc93c");
    circ(c, bx + bw / 2 - 34, bbase - 70, 14, "rgba(255,205,100,0.25)");
    rr(c, bx + bw / 2 - 40, bbase - 80, 12, 16, 4); c.fillStyle = "#ffd98a"; c.fill();

    /* side annex with the dish that vanishes, and a tripod telescope */
    c.fillStyle = "#ddd4c2"; c.fillRect(150, 300, 104, 72);
    poly(c, [[142, 302], [202, 272], [262, 302]], "#7d5a6e");
    windowPane(c, 168, 320, 22, 28, true);
    windowPane(c, 214, 320, 22, 28, false);
    if (!on("dish")) {
      line(c, 202, 276, 202, 252, "#8b93a5", 4);
      c.save(); c.translate(202, 248); c.rotate(-0.5);
      c.beginPath(); c.ellipse(0, 0, 30, 11, 0, 0, Math.PI);
      c.fillStyle = "#cfd8e6"; c.fill();
      c.strokeStyle = "#8b93a5"; c.lineWidth = 2.5; c.stroke();
      line(c, 0, 2, 0, -14, "#8b93a5", 2.5);
      circ(c, 0, -15, 3.4, "#e05252");
      c.restore();
    }
    /* tripod scope on the lawn — tube colour swaps */
    const sx = 104, sy = 344;
    line(c, sx, sy - 26, sx - 20, sy + 22, "#4a3a30", 4);
    line(c, sx, sy - 26, sx + 20, sy + 22, "#4a3a30", 4);
    line(c, sx, sy - 26, sx, sy + 24, "#4a3a30", 4);
    c.save(); c.translate(sx, sy - 30); c.rotate(-0.55);
    rr(c, -30, -8, 62, 16, 7); c.fillStyle = on("scope") ? "#e05252" : "#3a7bd5"; c.fill();
    rr(c, 26, -10, 12, 20, 4); c.fillStyle = "#2b3448"; c.fill();
    rr(c, -38, -5, 10, 10, 3); c.fillStyle = "#2b3448"; c.fill();
    c.restore();
    /* astronomer cat silhouette on the annex roof */
    cat(c, 238, 282, 0.8, "#141a38", "#232a52");
  }

  /* ================================================================= */
  /* 5 · BAKERY STREET                                                  */
  /* ================================================================= */
  function drawBakery(c, d, t) {
    const on = (id) => d.has(id);
    c.fillStyle = vgrad(c, 0, 400, [[0, "#a8d8f0"], [0.6, "#d8f0fa"], [1, "#fdf3da"]]);
    c.fillRect(0, 0, W, H);
    circ(c, 66, 54, 24, "#ffdf8e"); circ(c, 66, 54, 37, "rgba(255,214,120,0.3)");
    cloud(c, 236, 44, 0.8, "rgba(255,255,255,0.94)");
    cloud(c, 458, 62, 0.66, "rgba(255,255,255,0.9)");
    gull(c, 356, 92, 0.8, "#ffffff");

    /* three shopfronts: bookshop · bakery · florist */
    const shop = (x, w, wall, roofCol) => {
      c.fillStyle = wall; c.fillRect(x, 128, w, 196);
      poly(c, [[x - 6, 130], [x + w / 2, 92], [x + w + 6, 130]], roofCol);
      c.fillStyle = "rgba(0,0,0,0.08)"; c.fillRect(x, 128, 10, 196);
    };
    shop(14, 158, "#f2d5a7", "#8a5a7a");
    shop(186, 188, "#fbe3c2", "#b8543f");
    shop(388, 158, "#d8ecd2", "#4a7a5c");
    /* upper windows */
    windowPane(c, 40, 150, 28, 36, false); windowPane(c, 116, 150, 28, 36, true);
    windowPane(c, 222, 146, 28, 36, true); windowPane(c, 312, 146, 28, 36, false);
    windowPane(c, 414, 150, 28, 36, false); windowPane(c, 490, 150, 28, 36, true);
    /* cat asleep in the bookshop window — gone in the twin */
    if (!on("cat")) cat(c, 130, 178, 0.72, "#e08a4a", "#fff0dd");

    /* bookshop display: rows of book spines */
    rr(c, 34, 216, 118, 84, 4); c.fillStyle = "#fffaf0"; c.fill();
    c.strokeStyle = "#8a5a7a"; c.lineWidth = 4; c.stroke();
    const spineCols = ["#e05252", "#3a7bd5", "#57a773", "#f59b2e", "#8e5bd6", "#2ec4b6"];
    for (let shelf = 0; shelf < 2; shelf++) {
      const sy = 232 + shelf * 38;
      c.fillStyle = "#b98a52"; c.fillRect(40, sy + 26, 106, 5);
      for (let i = 0; i < 9; i++) {
        const bw = 8 + seeded(i, shelf + 61) * 5;
        c.fillStyle = spineCols[(i + shelf * 3) % spineCols.length];
        c.fillRect(44 + i * 11.4, sy + 26 - (20 + seeded(i, shelf + 67) * 6), bw, 20 + seeded(i, shelf + 67) * 6);
      }
    }
    rr(c, 40, 196, 106, 18, 4); c.fillStyle = "#8a5a7a"; c.fill();
    c.fillStyle = "#fff6e3"; c.font = "bold 12px Georgia, serif"; c.textAlign = "center";
    c.fillText("BOOKS", 93, 209);

    /* bakery: striped awning (colour swap), sign, cake window */
    awning(c, 196, 196, 168, on("awning") ? "#2a9d8f" : "#e05252", "#fff6e3");
    rr(c, 232, 164, 96, 26, 6); c.fillStyle = "#6d4630"; c.fill();
    c.fillStyle = "#ffd98a"; c.font = "bold 16px Georgia, serif";
    c.fillText("BAKERY", 280, 182);
    /* pretzel hanging sign — turns gold in the twin */
    line(c, 196, 214, 196, 232, "#6d4630", 3);
    circ(c, 196, 248, 17, "#fffaf0");
    c.beginPath(); c.arc(196, 248, 17, 0, Math.PI * 2);
    c.strokeStyle = "#6d4630"; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(196, 246, 8.5, 0, Math.PI * 2);
    c.strokeStyle = on("pretzel") ? "#ffc93c" : "#b97a34"; c.lineWidth = 5; c.stroke();
    line(c, 190, 252, 202, 240, on("pretzel") ? "#ffc93c" : "#b97a34", 4.4);
    line(c, 202, 252, 190, 240, on("pretzel") ? "#ffc93c" : "#b97a34", 4.4);
    /* display window with tiered cake — a tier goes missing */
    rr(c, 214, 232, 92, 72, 4); c.fillStyle = "#fffaf0"; c.fill();
    c.strokeStyle = "#b8543f"; c.lineWidth = 4; c.stroke();
    ell(c, 260, 296, 34, 5, "#d9c3a0");
    line(c, 260, 296, 260, 288, "#b8a888", 4);
    const tiers = on("cake") ? [[30, 16, "#ff9ec4"], [22, 14, "#fff0f6"]] :
                               [[30, 16, "#ff9ec4"], [22, 14, "#fff0f6"], [14, 12, "#ff9ec4"]];
    let cakeY = 288;
    for (const [tw, th, col] of tiers) {
      rr(c, 260 - tw, cakeY - th, tw * 2, th, 4); c.fillStyle = col; c.fill();
      c.fillStyle = "#ffffff";
      for (let i = 0; i < 5; i++) circ(c, 260 - tw + 6 + i * (tw * 2 - 12) / 4, cakeY - th + 2, 3.4, "#ffffff");
      cakeY -= th;
    }
    circ(c, 260, cakeY - 4, 5, "#e05252");
    line(c, 260, cakeY - 8, 264, cakeY - 14, "#57a773", 2.4);
    /* croissants beside the cake */
    for (const cx of [226, 296]) {
      c.beginPath(); c.arc(cx, 292, 9, Math.PI * 0.15, Math.PI * 0.85, true);
      c.strokeStyle = "#e0a458"; c.lineWidth = 7; c.lineCap = "round"; c.stroke();
    }
    /* bakery door — repainted in the twin */
    rr(c, 322, 238, 40, 86, 8); c.fillStyle = on("door") ? "#8e5bd6" : "#3a7bd5"; c.fill();
    windowPane(c, 330, 248, 24, 30, true);
    circ(c, 354, 288, 3.4, "#ffc93c");

    /* florist: buckets of blooms, one bucket changes flower colour */
    rr(c, 412, 196, 110, 18, 4); c.fillStyle = "#4a7a5c"; c.fill();
    c.fillStyle = "#fff6e3"; c.font = "bold 12px Georgia, serif";
    c.fillText("FLORIST", 467, 209);
    rr(c, 408, 222, 118, 82, 4); c.fillStyle = "#f4fbf0"; c.fill();
    c.strokeStyle = "#4a7a5c"; c.lineWidth = 4; c.stroke();
    const bucket = (x, bloom) => {
      poly(c, [[x - 15, 300], [x + 15, 300], [x + 11, 268], [x - 11, 268]], "#7d94b0");
      for (let i = 0; i < 5; i++) {
        const fx = x - 12 + i * 6, fy = 254 - (i % 2) * 8;
        line(c, x, 272, fx, fy + 4, "#57a773", 2.4);
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          circ(c, fx + Math.cos(a) * 4.4, fy + Math.sin(a) * 4.4, 3.6, bloom);
        }
        circ(c, fx, fy, 2.6, "#ffc93c");
      }
    };
    bucket(434, "#ff6b9d");
    bucket(472, on("tulips") ? "#8e5bd6" : "#ffc93c");
    bucket(508, "#ff8a5c");
    /* hanging planters */
    for (const px of [420, 516]) {
      line(c, px, 214, px, 228, "#6d4630", 2);
      poly(c, [[px - 11, 228], [px + 11, 228], [px + 7, 244], [px - 7, 244]], "#b8543f");
      ell(c, px, 226, 13, 7, "#57a773");
      circ(c, px - 7, 222, 3.4, "#ff6b9d"); circ(c, px + 6, 221, 3.4, "#ffc93c");
    }

    /* pavement + road */
    c.fillStyle = "#d9c8a8"; c.fillRect(0, 324, W, 30);
    line(c, 0, 324, W, 324, "#b8a888", 3);
    for (let x = 30; x < W; x += 62) line(c, x, 326, x, 352, "rgba(150,130,95,0.5)", 2);
    c.fillStyle = "#5a6274"; c.fillRect(0, 354, W, 46);
    c.fillStyle = "#ffd98a";
    for (let x = 16; x < W; x += 74) c.fillRect(x, 374, 36, 5);

    /* bicycle leaning by the bakery — frame colour swaps */
    const bikeCol = on("bike") ? "#e05252" : "#2a9d8f";
    const wheel = (x, y) => {
      c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2);
      c.strokeStyle = "#37415c"; c.lineWidth = 3.4; c.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4 + 0.4;
        line(c, x - Math.cos(a) * 16, y - Math.sin(a) * 16, x + Math.cos(a) * 16, y + Math.sin(a) * 16,
          "rgba(120,135,160,0.7)", 1.6);
      }
      circ(c, x, y, 3, "#37415c");
    };
    wheel(120, 340); wheel(178, 340);
    line(c, 120, 340, 146, 314, bikeCol, 4.4);
    line(c, 146, 314, 172, 316, bikeCol, 4.4);
    line(c, 172, 316, 178, 340, bikeCol, 4.4);
    line(c, 146, 314, 150, 340, bikeCol, 4.4);
    line(c, 150, 340, 178, 340, bikeCol, 4);
    line(c, 120, 340, 150, 340, bikeCol, 4);
    line(c, 146, 314, 142, 306, "#37415c", 3.4);
    ell(c, 140, 304, 10, 3.6, "#6d4630");
    line(c, 172, 316, 176, 304, "#37415c", 3.4);
    c.beginPath(); c.arc(180, 302, 7, Math.PI * 0.9, Math.PI * 1.9);
    c.strokeStyle = "#37415c"; c.lineWidth = 3.2; c.stroke();
    /* basket with baguettes */
    poly(c, [[182, 312], [206, 312], [201, 330], [187, 330]], "#b98a52");
    line(c, 190, 312, 184, 292, "#e0a458", 6);
    line(c, 198, 312, 198, 290, "#e8b468", 6);

    /* red post box — turns green in the twin */
    const postCol = on("postbox") ? "#2a9d5c" : "#d94f4f";
    rr(c, 496, 292, 34, 58, 12); c.fillStyle = postCol; c.fill();
    ell(c, 513, 292, 17, 7, postCol);
    rr(c, 503, 306, 20, 5, 2.5); c.fillStyle = "#2b3448"; c.fill();
    rr(c, 504, 320, 18, 14, 2); c.fillStyle = "#fff6e3"; c.fill();
    c.fillStyle = "#37415c"; c.fillRect(488, 348, 50, 6);

    /* street lamp — lit in broad daylight only in the twin */
    line(c, 36, 354, 36, 262, "#37415c", 5);
    c.beginPath(); c.arc(50, 262, 14, Math.PI, Math.PI * 1.55);
    c.strokeStyle = "#37415c"; c.lineWidth = 4.4; c.stroke();
    if (on("lamp")) circ(c, 60, 268, 22, "rgba(255,205,100,0.4)");
    rr(c, 52, 258, 16, 20, 5);
    c.fillStyle = on("lamp") ? "#ffd98a" : "#cfd8e6"; c.fill();
    c.strokeStyle = "#37415c"; c.lineWidth = 2.4; c.stroke();
    poly(c, [[49, 258], [60, 249], [71, 258]], "#37415c");

    /* pigeons on the pavement */
    const pigeon = (x, y, flip) => {
      ell(c, x, y, 11, 7.6, "#9aa5b8");
      circ(c, x + 10 * flip, y - 6, 5.2, "#6d7c96");
      poly(c, [[x + 14.5 * flip, y - 7], [x + 20 * flip, y - 5], [x + 14.5 * flip, y - 3.4]], "#f59b2e");
      poly(c, [[x - 10 * flip, y - 2], [x - 20 * flip, y - 7], [x - 18 * flip, y + 3]], "#7e8aa0");
      line(c, x - 2, y + 7, x - 2, y + 11, "#e07b6b", 2);
      line(c, x + 4, y + 7, x + 4, y + 11, "#e07b6b", 2);
    };
    pigeon(262, 342, 1); pigeon(420, 346, -1); pigeon(330, 348, 1);
  }

  /* ================================================================= */
  /* 6 · CORAL REEF                                                     */
  /* ================================================================= */
  function drawReef(c, d, t) {
    const on = (id) => d.has(id);
    c.fillStyle = vgrad(c, 0, 400, [[0, "#7fd4e8"], [0.35, "#3aa8c9"], [0.75, "#1d7ba3"], [1, "#14607f"]]);
    c.fillRect(0, 0, W, H);
    /* god rays slanting from the surface */
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 118 + Math.sin(t * 0.5 + i) * 8;
      poly(c, [[x, 0], [x + 44, 0], [x + 96, 400], [x + 30, 400]], "rgba(255,255,240,0.07)");
    }
    /* surface sparkle */
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 2.4; c.lineCap = "round";
    for (let i = 0; i < 14; i++) {
      const x = seeded(i, 71) * 520 + 10 + Math.sin(t * 1.7 + i * 1.3) * 6;
      c.beginPath(); c.moveTo(x, 12 + seeded(i, 73) * 16); c.lineTo(x + 22, 12 + seeded(i, 73) * 16); c.stroke();
    }
    /* distant reef silhouettes */
    poly(c, [[0, 400], [0, 300], [70, 262], [140, 306], [190, 400]], "rgba(20,90,120,0.45)");
    poly(c, [[560, 400], [560, 286], [486, 250], [420, 304], [376, 400]], "rgba(20,90,120,0.45)");
    /* sandy floor */
    c.fillStyle = vgrad(c, 338, 400, [[0, "#f2dfae"], [1, "#e0c48c"]]);
    c.beginPath(); c.moveTo(0, 356);
    c.quadraticCurveTo(150, 336, 300, 350);
    c.quadraticCurveTo(450, 364, 560, 348);
    c.lineTo(560, 400); c.lineTo(0, 400); c.closePath(); c.fill();
    for (let i = 0; i < 26; i++) {
      ell(c, seeded(i, 79) * W, 360 + seeded(i, 83) * 34, 3.4, 1.8, "rgba(180,150,100,0.5)");
    }

    /* branching coral — pink becomes purple */
    const coralCol = on("coral") ? "#9b5de5" : "#ff7b9c";
    const coralDark = on("coral") ? "#7b3fd4" : "#e0527a";
    const branch = (x, y, len, ang, wdt, depth) => {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      line(c, x, y, x2, y2, depth % 2 ? coralCol : coralDark, wdt);
      circ(c, x2, y2, wdt * 0.62, coralCol);
      if (depth <= 0) return;
      branch(x2, y2, len * 0.74, ang - 0.42, wdt * 0.72, depth - 1);
      branch(x2, y2, len * 0.7, ang + 0.38, wdt * 0.7, depth - 1);
    };
    branch(66, 372, 44, -Math.PI / 2, 11, 3);
    branch(112, 378, 32, -Math.PI / 2 + 0.2, 8, 2);
    /* fan coral + tube sponges on the right */
    c.save(); c.translate(492, 368);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.24;
      line(c, 0, 0, Math.cos(a) * 62, Math.sin(a) * 62, "rgba(255,150,90,0.75)", 3);
    }
    c.beginPath(); c.arc(0, 0, 62, Math.PI * 1.18, Math.PI * 1.82);
    c.strokeStyle = "rgba(255,150,90,0.5)"; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(0, 0, 44, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
    c.restore();
    for (const [sx, sh] of [[428, 46], [450, 62], [470, 38]]) {
      rr(c, sx, 376 - sh, 17, sh, 7); c.fillStyle = "#f2b84b"; c.fill();
      ell(c, sx + 8.5, 376 - sh, 8.5, 3.6, "#c98a2e");
      ell(c, sx + 8.5, 376 - sh, 4.6, 2, "#8a5c1a");
    }
    /* seaweed ribbons swaying (fixed roots, tips only) */
    const weed = (x, h, col) => {
      c.beginPath(); c.moveTo(x, 384);
      for (let s = 1; s <= 4; s++) {
        const y = 384 - (h / 4) * s;
        c.quadraticCurveTo(x + Math.sin(t * 1.4 + s * 1.2 + x) * 9, y + h / 8,
                           x + Math.sin(t * 1.4 + s * 1.2 + x + 0.8) * 7, y);
      }
      c.strokeStyle = col; c.lineWidth = 7; c.lineCap = "round"; c.stroke();
    };
    weed(196, 96, "#2a9d6e"); weed(216, 72, "#35b57e"); weed(356, 84, "#2a9d6e");

    /* sea turtle gliding — shell spots rearrange in the twin */
    const turtleBob = Math.sin(t * 1.1) * 3;
    c.save(); c.translate(150, 128 + turtleBob);
    ell(c, -34, 14, 20, 8, "#5c9a72", 0.6);
    ell(c, 30, 16, 19, 7.6, "#5c9a72", -0.5 + Math.sin(t * 2.2) * 0.08);
    ell(c, 0, 0, 46, 30, "#3f7a52");
    ell(c, 0, -3, 40, 25, "#57a773");
    const spots = on("turtle")
      ? [[-18, -12], [4, -16], [22, -8], [-8, 4], [16, 8]]
      : [[-24, -6], [-2, -14], [20, -14], [-14, 8], [10, 6], [28, 2]];
    for (const [px, py] of spots) {
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const vx = px + Math.cos(a) * 8, vy = py + Math.sin(a) * 6.4;
        i === 0 ? c.moveTo(vx, vy) : c.lineTo(vx, vy);
      }
      c.closePath(); c.fillStyle = "#2d5c3e"; c.fill();
    }
    circ(c, 52, -6, 12, "#6db386");
    circ(c, 56, -9, 2.2, "#1d3a28");
    c.beginPath(); c.arc(57, -2, 4.4, 0.15, Math.PI * 0.75);
    c.strokeStyle = "#1d3a28"; c.lineWidth = 1.8; c.stroke();
    c.restore();

    /* clownfish by its anemone — stripes vanish in the twin */
    const anemone = (x, y) => {
      for (let i = 0; i < 12; i++) {
        const a = -Math.PI / 2 + (i - 5.5) * 0.19;
        const sway = Math.sin(t * 2 + i) * 2.4;
        line(c, x, y, x + Math.cos(a) * 30 + sway, y + Math.sin(a) * 30, "#ff9ec4", 5.4);
        circ(c, x + Math.cos(a) * 30 + sway, y + Math.sin(a) * 30, 3.6, "#ffc4da");
      }
      ell(c, x, y + 4, 20, 9, "#e0527a");
    };
    anemone(286, 360);
    const fish = (x, y, s, body, stripeCol, flip = 1, stripes = true) => {
      c.save(); c.translate(x, y + Math.sin(t * 2.4 + x) * 2.4); c.scale(flip * s, s);
      poly(c, [[-16, 0], [-30, -11], [-30, 11]], body);
      ell(c, 0, 0, 21, 13, body);
      if (stripes) {
        c.save();
        c.beginPath(); c.ellipse(0, 0, 21, 13, 0, 0, Math.PI * 2); c.clip();
        c.fillStyle = stripeCol;
        c.fillRect(4, -14, 7, 28); c.fillRect(-11, -14, 6, 28);
        c.restore();
      }
      ell(c, -2, 6, 7, 4, "rgba(0,0,0,0.18)", 0.5);
      circ(c, 13, -3, 2.6, "#17303e");
      circ(c, 14, -4, 0.9, "#ffffff");
      c.restore();
    };
    fish(286, 316, 1, "#ff8a3c", "#ffffff", 1, !on("clown"));
    fish(338, 292, 0.72, "#ff8a3c", "#ffffff", -1, true);
    /* school of little blue fish; a purple one joins in the twin */
    fish(404, 96, 0.62, "#3a7bd5", "#bfe0f2", -1);
    fish(448, 122, 0.55, "#3a7bd5", "#bfe0f2", -1);
    fish(380, 136, 0.5, "#3a7bd5", "#bfe0f2", -1);
    if (on("purple")) fish(428, 162, 0.78, "#9b5de5", "#e8d5f7", -1);
    /* angelfish */
    c.save(); c.translate(84, 226 + Math.sin(t * 1.8) * 3);
    poly(c, [[-4, -22], [20, 0], [-4, 22], [-16, 0]], "#ffd93c");
    poly(c, [[-16, 0], [-30, -14], [-30, 14]], "#f2b84b");
    line(c, 2, -18, 2, 18, "#37415c", 5);
    circ(c, 12, -4, 2.6, "#17303e");
    c.restore();

    /* jellyfish drifting — bell turns pink in the twin */
    const jelly = (x, y, s, col) => {
      const pulse = 1 + Math.sin(t * 2.6 + x) * 0.07;
      c.save(); c.translate(x, y + Math.sin(t * 0.9 + x) * 5); c.scale(s * pulse, s);
      c.beginPath(); c.arc(0, 0, 24, Math.PI, 0);
      c.quadraticCurveTo(12, 8, 0, 5); c.quadraticCurveTo(-12, 8, -24, 0);
      c.fillStyle = col; c.fill();
      circ(c, -8, -12, 3.4, "rgba(255,255,255,0.5)");
      circ(c, 7, -16, 2.6, "rgba(255,255,255,0.5)");
      c.strokeStyle = col; c.lineWidth = 3; c.lineCap = "round";
      for (let i = 0; i < 5; i++) {
        const tx = -16 + i * 8;
        c.beginPath(); c.moveTo(tx, 5);
        c.quadraticCurveTo(tx + Math.sin(t * 3 + i * 1.4) * 5, 24, tx + Math.cos(t * 2.4 + i) * 4, 42);
        c.stroke();
      }
      c.restore();
    };
    jelly(486, 96, 1, on("jelly") ? "rgba(255,123,180,0.85)" : "rgba(150,210,240,0.85)");
    jelly(306, 74, 0.66, "rgba(190,170,255,0.8)");

    /* treasure chest — the gold heap vanishes in the twin */
    const cx = 140, cy = 368;
    rr(c, cx - 42, cy - 26, 84, 40, 5); c.fillStyle = "#8a5a34"; c.fill();
    c.fillStyle = "#6d4630"; c.fillRect(cx - 42, cy - 8, 84, 5);
    if (!on("gold")) {
      ell(c, cx, cy - 28, 38, 13, "#ffc93c");
      for (let i = 0; i < 12; i++) {
        circ(c, cx - 30 + seeded(i, 89) * 60, cy - 34 + seeded(i, 97) * 12, 4.6, "#ffd93c");
        circ(c, cx - 30 + seeded(i, 89) * 60, cy - 34 + seeded(i, 97) * 12, 2, "#f2b84b");
      }
      star(c, cx + 16, cy - 40, 6, "#fff3c4");
    }
    c.save(); c.translate(cx - 42, cy - 26); c.rotate(-0.72);
    rr(c, 0, -20, 84, 22, 10); c.fillStyle = "#9a6a3c"; c.fill();
    c.fillStyle = "#6d4630"; c.fillRect(36, -20, 12, 22);
    c.restore();
    rr(c, cx - 8, cy - 22, 16, 20, 3); c.fillStyle = "#f2b84b"; c.fill();
    circ(c, cx, cy - 14, 3.6, "#8a5c1a");

    /* crab on the sand — party hat in the twin */
    const crabX = 386, crabY = 374;
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        line(c, crabX + dir * 20, crabY + 4, crabX + dir * (34 + i * 4), crabY + 12 - i * 3, "#d94f4f", 4);
      }
      circ(c, crabX + dir * 30, crabY - 14, 11, "#e05252");
      poly(c, [[crabX + dir * 30, crabY - 14], [crabX + dir * 42, crabY - 24], [crabX + dir * 40, crabY - 10]], "#c94040");
    }
    ell(c, crabX, crabY, 26, 16, "#e05252");
    ell(c, crabX, crabY + 5, 18, 9, "#f28a7a");
    line(c, crabX - 8, crabY - 12, crabX - 9, crabY - 24, "#c94040", 3.4);
    line(c, crabX + 8, crabY - 12, crabX + 9, crabY - 24, "#c94040", 3.4);
    circ(c, crabX - 9, crabY - 27, 5, "#ffffff"); circ(c, crabX + 9, crabY - 27, 5, "#ffffff");
    circ(c, crabX - 9, crabY - 27, 2.4, "#17303e"); circ(c, crabX + 9, crabY - 27, 2.4, "#17303e");
    c.beginPath(); c.arc(crabX, crabY + 1, 7, 0.2, Math.PI - 0.2);
    c.strokeStyle = "#8a2c2c"; c.lineWidth = 2.4; c.stroke();
    if (on("crab")) {
      poly(c, [[crabX - 13, crabY - 18], [crabX + 13, crabY - 18], [crabX, crabY - 50]], "#2ec4b6");
      line(c, crabX - 8, crabY - 28, crabX + 8, crabY - 28, "#ffd93c", 4);
      line(c, crabX - 4.5, crabY - 38, crabX + 4.5, crabY - 38, "#ff6b9d", 4);
      circ(c, crabX, crabY - 52, 5.4, "#ffd93c");
    }
    /* clam with a pearl that only the twin reveals */
    ell(c, 500, 382, 26, 11, "#c9a8e8");
    c.save(); c.translate(476, 378); c.rotate(on("pearl") ? -0.85 : -0.18);
    ell(c, 24, 0, 26, 11, "#b18fd9");
    c.restore();
    if (on("pearl")) {
      circ(c, 500, 372, 8.5, "#fffaf0");
      circ(c, 497, 369, 2.8, "#ffffff");
      star(c, 514, 360, 5, "#fff3c4");
    }
    /* starfish + shells */
    star(c, 252, 382, 13, "#ff9a5c");
    circ(c, 252, 382, 2.6, "#e07b3c");
    ell(c, 318, 388, 11, 7, "#ffc4da");
    line(c, 310, 384, 310, 392, "#e08ab0", 2); line(c, 318, 382, 318, 394, "#e08ab0", 2);
    line(c, 326, 384, 326, 392, "#e08ab0", 2);

    /* rising bubbles on fixed columns */
    for (let i = 0; i < 16; i++) {
      const bx = 30 + seeded(i, 101) * 500;
      const speed = 22 + seeded(i, 103) * 26;
      const by = 400 - ((t * speed + seeded(i, 107) * 400) % 420);
      const r = 2.4 + seeded(i, 109) * 4.4;
      c.beginPath(); c.arc(bx + Math.sin(t * 2 + i) * 3, by, r, 0, Math.PI * 2);
      c.strokeStyle = "rgba(255,255,255,0.65)"; c.lineWidth = 1.6; c.stroke();
      circ(c, bx - r * 0.3, by - r * 0.3, r * 0.28, "rgba(255,255,255,0.8)");
    }
  }

  /* ================================================================= */
  /* scene table — difference hotspots match the drawings above         */
  /* ================================================================= */
  const SCENES = [
    {
      id: "harbor", name: "Harbor Dawn", time: 165, draw: drawHarbor,
      diffs: [
        { id: "flag", x: 140, y: 127, r: 26, label: "the boat flag changed colour" },
        { id: "beam", x: 468, y: 100, r: 34, label: "the lighthouse beam went out" },
        { id: "cloud", x: 332, y: 56, r: 36, label: "a cloud drifted away" },
        { id: "gull", x: 238, y: 64, r: 26, label: "an extra gull arrived" },
        { id: "window", x: 176, y: 224, r: 24, label: "a harbour window went dark" },
        { id: "sail", x: 412, y: 246, r: 30, label: "the sail stripe changed colour" },
        { id: "buoy", x: 84, y: 318, r: 28, label: "the buoy was repainted" },
        { id: "cat", x: 322, y: 336, r: 32, label: "the dock cat vanished" },
        { id: "barrel", x: 408, y: 336, r: 28, label: "a third barrel appeared" },
      ],
    },
    {
      id: "market", name: "Market Morning", time: 165, draw: drawMarket,
      diffs: [
        { id: "clock", x: 280, y: 132, r: 34, label: "the clock shows a different time" },
        { id: "awning", x: 100, y: 206, r: 40, label: "the stall awning changed colour" },
        { id: "fruit", x: 92, y: 242, r: 38, label: "apples became oranges" },
        { id: "bunting", x: 429, y: 142, r: 30, label: "a bunting flag is missing" },
        { id: "lantern", x: 164, y: 206, r: 26, label: "an extra lantern is hanging" },
        { id: "flowers", x: 469, y: 178, r: 26, label: "the window flowers changed colour" },
        { id: "sign", x: 520, y: 192, r: 28, label: "the bakery sign grew a star" },
        { id: "bread", x: 504, y: 240, r: 28, label: "a bread loaf is missing" },
        { id: "hat", x: 418, y: 352, r: 32, label: "a pigeon is wearing a hat" },
      ],
    },
    {
      id: "camp", name: "Forest Camp", time: 150, draw: drawCamp,
      diffs: [
        { id: "moon", x: 478, y: 62, r: 36, label: "the moon turned crescent" },
        { id: "tent", x: 128, y: 300, r: 42, label: "the tent changed colour" },
        { id: "bulb", x: 385, y: 276, r: 28, label: "a string-light bulb went out" },
        { id: "owl", x: 486, y: 230, r: 28, label: "the owl closed its eyes" },
        { id: "guitar", x: 262, y: 324, r: 34, label: "the guitar vanished" },
        { id: "pack", x: 449, y: 342, r: 30, label: "the backpack changed colour" },
        { id: "shroom", x: 118, y: 374, r: 26, label: "an extra mushroom sprouted" },
      ],
    },
    {
      id: "observatory", name: "Observatory Night", time: 180, draw: drawObservatory,
      diffs: [
        { id: "moonflip", x: 74, y: 64, r: 34, label: "the crescent moon flipped" },
        { id: "comet", x: 246, y: 84, r: 36, label: "a comet streaked in" },
        { id: "ring", x: 452, y: 88, r: 44, label: "the planet's ring turned gold" },
        { id: "star", x: 292, y: 146, r: 26, label: "the constellation gained a star" },
        { id: "dish", x: 202, y: 250, r: 36, label: "the satellite dish vanished" },
        { id: "slit", x: 395, y: 200, r: 40, label: "the dome shutter closed" },
        { id: "flag", x: 466, y: 172, r: 28, label: "the dome flag changed colour" },
        { id: "window", x: 451, y: 303, r: 28, label: "an observatory window went dark" },
        { id: "scope", x: 104, y: 314, r: 36, label: "the telescope changed colour" },
      ],
    },
    {
      id: "bakery", name: "Bakery Street", time: 180, draw: drawBakery,
      diffs: [
        { id: "cat", x: 130, y: 174, r: 30, label: "the bookshop cat vanished" },
        { id: "awning", x: 280, y: 206, r: 42, label: "the bakery awning changed colour" },
        { id: "pretzel", x: 196, y: 248, r: 28, label: "the pretzel sign turned gold" },
        { id: "cake", x: 260, y: 262, r: 34, label: "the cake lost a tier" },
        { id: "door", x: 342, y: 282, r: 34, label: "the bakery door was repainted" },
        { id: "tulips", x: 472, y: 262, r: 32, label: "the tulips changed colour" },
        { id: "bike", x: 149, y: 326, r: 38, label: "the bicycle changed colour" },
        { id: "postbox", x: 513, y: 318, r: 32, label: "the post box turned green" },
        { id: "lamp", x: 60, y: 266, r: 30, label: "the street lamp lit up" },
      ],
    },
    {
      id: "reef", name: "Coral Reef", time: 180, draw: drawReef,
      diffs: [
        { id: "turtle", x: 150, y: 124, r: 46, label: "the turtle's shell spots moved" },
        { id: "jelly", x: 486, y: 92, r: 38, label: "the jellyfish turned pink" },
        { id: "purple", x: 428, y: 162, r: 32, label: "a purple fish joined the school" },
        { id: "coral", x: 78, y: 322, r: 42, label: "the coral changed colour" },
        { id: "clown", x: 286, y: 316, r: 32, label: "the clownfish lost its stripes" },
        { id: "gold", x: 140, y: 344, r: 40, label: "the treasure gold vanished" },
        { id: "crab", x: 386, y: 350, r: 38, label: "the crab found a party hat" },
        { id: "pearl", x: 500, y: 372, r: 32, label: "the clam revealed a pearl" },
      ],
    },
  ];

  return { W, H, SCENES };
})();
