/*
 * Round table: the agent board as one round table seen from the ceiling.
 * Everything is drawn as inline SVG (chars.js draws the eight places); invisible buttons sit
 * over the drawn objects; a short card opens by whatever he points at or taps.
 */
(function () {
  var B = window.BOARD, C = RT.C;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var stage = document.getElementById("stage"), sceneEl = document.getElementById("scene");
  var spotsEl = document.getElementById("spots"), card = document.getElementById("card");
  var panelWrap = document.getElementById("panel-wrap"), panel = document.getElementById("panel");
  var toastEl = document.getElementById("toast");

  /* ---------------- state ---------------- */
  var S = { agents: {}, needs: B.needsMe.map(function (n) { return n.id; }), answered: {}, w04: "paused", draft: false, tasks: {}, next: {} };
  B.agents.forEach(function (a) { S.agents[a.id] = { state: a.state, now: a.now, since: a.since, taskId: a.taskId }; });

  var L = null, scale = 1, pinned = null, hoverKey = null, hideTimer = null, composeMode = null, lastFocus = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function f(n) { return Math.round(n * 10) / 10; }
  function need(id) { for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].id === id) return B.needsMe[i]; return null; }
  function pending(id) { return S.needs.indexOf(id) >= 0; }
  function needFor(agentName) {
    for (var i = 0; i < B.needsMe.length; i++) { var n = B.needsMe[i]; if (n.from === agentName && pending(n.id)) return n; }
    return null;
  }
  /* a task as it stands now: the data, with whatever his answers changed */
  function T(id) {
    var t = B.task(id);
    if (!t) return null;
    var o = {}, k, x = S.tasks[id] || {};
    for (k in t) o[k] = t[k];
    for (k in x) o[k] = x[k];
    return o;
  }
  var ALL = B.tasks.map(function (t) { return t.id; });
  function doneTray() { return ALL.filter(function (id) { return T(id).state === "done"; }); }
  function failedTray() { return ALL.filter(function (id) { return /gave_up|refused|retrying/.test(T(id).state); }); }
  function parcels() { return ALL.filter(function (id) { var t = T(id); return t.state === "queued" && !t.agent; }); }
  function nextFor(agentId) { return ALL.filter(function (id) { var t = T(id); return t.state === "queued" && t.agent === agentId; }); }

  function colourOf(who) {
    var id = who === "Vesper" ? "vesper" : who;
    return RT.WORKER[id] ? (id === "vesper" ? C.ink : RT.WORKER[id].c) : "#d9cdb8";
  }

  /* ---------------- layouts: laptop round table, phone long table ---------------- */
  var ORDER = ["vesper", "001", "002", "003", "004", "005", "006", "007"];

  function makeLayout() {
    var phone = document.documentElement.clientWidth < 760;
    if (!phone) {
      var k = 1.55, cx = 720, cy = 474, r = 268;
      return {
        phone: false, W: 1440, H: 900, k: k,
        table: { shape: "circle", cx: cx, cy: cy, r: r },
        seats: ORDER.map(function (id, i) {
          var th = i * 45, rs = r + (id === "vesper" ? 36 : 34) * k, a = th * Math.PI / 180;
          return { id: id, x: cx + rs * Math.sin(a), y: cy - rs * Math.cos(a), rot: th + 180, k: k };
        }),
        pile: { x: cx - 78, y: cy + 2, s: 1 }, bell: { x: cx + 92, y: cy + 6, s: 1 },
        lamps: [[165, 168], [165, 330], [165, 492], [165, 654]].map(function (p) { return { x: p[0], y: p[1], s: 1 }; }),
        clock: { x: 1280, y: 150, s: 1 }, trolley: { x: 1280, y: 378, s: 1 }, shelf: { x: 1280, y: 662, s: 1 },
        door: { x: 54, w: 92 }, rug: { cx: cx, cy: cy, r: 414 }
      };
    }
    var kp = 1.27, tx = 116, tw = 158, ty = 290, th2 = 560;
    var seats = [{ id: "vesper", x: 195, y: ty - 36 * kp, rot: 180, k: kp }];
    ["001", "002", "003", "004"].forEach(function (id, i) { seats.push({ id: id, x: tx + tw + 34 * kp, y: 376 + i * 113, rot: 270, k: kp }); });
    ["007", "006", "005"].forEach(function (id, i) { seats.push({ id: id, x: tx - 34 * kp, y: 432 + i * 113, rot: 90, k: kp }); });
    return {
      phone: true, W: 390, H: 1076, k: kp,
      table: { shape: "long", x: tx, y: ty, w: tw, h: th2 },
      seats: seats,
      pile: { x: 162, y: 790, s: .78 }, bell: { x: 236, y: 794, s: .8 },
      lamps: [[44, 56], [118, 56], [192, 56], [266, 56]].map(function (p) { return { x: p[0], y: p[1], s: .56 }; }),
      clock: { x: 346, y: 56, s: .52 }, trolley: { x: 104, y: 935, s: .78 }, shelf: { x: 284, y: 935, s: .66 },
      door: { x: 150, w: 70 }, rug: null
    };
  }

  /* ---------------- drawing the room ---------------- */
  var WOOD = "#6e5644", WOOD_D = "#4d3c30", BRASS = "#c99b3f", BRASS_D = "#8f6c25", KRAFT = "#c99d64";

  function drawTable(t) {
    if (t.shape === "circle") {
      return '<circle cx="' + (t.cx + 8) + '" cy="' + (t.cy + 12) + '" r="' + t.r + '" fill="' + C.shadow + '"/>' +
        '<circle cx="' + t.cx + '" cy="' + t.cy + '" r="' + t.r + '" fill="' + C.tableRim + '"/>' +
        '<circle cx="' + t.cx + '" cy="' + t.cy + '" r="' + (t.r - 6) + '" fill="' + C.table + '"/>' +
        '<circle cx="' + t.cx + '" cy="' + t.cy + '" r="' + (t.r - 34) + '" fill="none" stroke="' + C.tableGrain + '" stroke-width="2"/>' +
        '<circle cx="' + t.cx + '" cy="' + t.cy + '" r="' + (t.r - 120) + '" fill="none" stroke="' + C.tableGrain + '" stroke-width="2"/>';
    }
    return '<rect x="' + (t.x + 6) + '" y="' + (t.y + 9) + '" width="' + t.w + '" height="' + t.h + '" rx="60" fill="' + C.shadow + '"/>' +
      '<rect x="' + t.x + '" y="' + t.y + '" width="' + t.w + '" height="' + t.h + '" rx="60" fill="' + C.tableRim + '"/>' +
      '<rect x="' + (t.x + 5) + '" y="' + (t.y + 5) + '" width="' + (t.w - 10) + '" height="' + (t.h - 10) + '" rx="55" fill="' + C.table + '"/>' +
      '<rect x="' + (t.x + 26) + '" y="' + (t.y + 26) + '" width="' + (t.w - 52) + '" height="' + (t.h - 52) + '" rx="40" fill="none" stroke="' + C.tableGrain + '" stroke-width="2"/>';
  }

  function drawPile(p) {
    var n = S.needs.length, o = '<g transform="translate(' + p.x + ' ' + p.y + ') scale(' + p.s + ')">';
    if (n) {
      o += '<circle r="62" fill="' + C.signal + '" opacity=".12">' +
        '<animate attributeName="r" values="56;70;56" dur="2.6s" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values=".16;.06;.16" dur="2.6s" repeatCount="indefinite"/></circle>';
    }
    o += '<rect x="-48" y="-40" width="104" height="88" rx="9" fill="' + C.shadow + '" transform="translate(6 8)"/>' +
      '<rect x="-52" y="-44" width="104" height="88" rx="9" fill="' + WOOD + '" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<rect x="-44" y="-36" width="88" height="72" rx="5" fill="' + WOOD_D + '"/>';
    for (var i = 0; i < n; i++) {
      var a = [-9, 6, -4, 8, -2][i], dx = [-4, 3, -2, 4, 0][i], dy = -i * 2.4;
      o += '<g transform="translate(' + dx + ' ' + dy + ') rotate(' + a + ')">' +
        '<rect x="-35" y="-24" width="70" height="48" rx="3" fill="' + C.signal + '" stroke="' + C.ink + '" stroke-width="1.8"/>' +
        (i < n - 1 ? '<g fill="' + C.cream + '" opacity=".75"><rect x="-26" y="-14" width="30" height="3.4" rx="1.7"/><rect x="-26" y="-6" width="42" height="3.4" rx="1.7"/></g>' : "") + '</g>';
    }
    if (n) {
      o += '<text x="0" y="' + (17 - (n - 1) * 2.4) + '" text-anchor="middle" font-family="DM Serif Display, Georgia, serif" font-size="50" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="1.2" paint-order="stroke">' + n + '</text>';
    }
    return o + '</g>';
  }

  function drawBell(p) {
    return '<g transform="translate(' + p.x + ' ' + p.y + ') scale(' + p.s + ')">' +
      '<circle cx="5" cy="7" r="34" fill="' + C.shadow + '"/>' +
      '<circle r="34" fill="' + WOOD_D + '" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<circle r="27" fill="' + BRASS_D + '" stroke="' + C.ink + '" stroke-width="1.6"/>' +
      '<circle r="23" fill="' + BRASS + '"/>' +
      '<path d="M-15 -9 A18 18 0 0 1 3 -18" fill="none" stroke="#f3dc95" stroke-width="4" stroke-linecap="round"/>' +
      '<circle r="7" fill="' + BRASS_D + '" stroke="' + C.ink + '" stroke-width="1.6"/>' +
      '<circle cx="-2" cy="-2" r="2.2" fill="#f3dc95"/></g>';
  }

  function lampHealth(i) {
    var w = B.watches[i];
    if (w.id === "W-04") return S.w04 === "ok" ? "ok" : "paused";
    return w.health;
  }

  function drawLampGlow(p, h) {
    if (h === "ok") return '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + 92 * p.s + '" fill="' + C.lamp + '" opacity=".12"/>' +
      '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + 62 * p.s + '" fill="' + C.lamp + '" opacity=".14"/>';
    if (h === "late") return '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + 92 * p.s + '" fill="' + C.signal + '" opacity=".1">' +
      '<animate attributeName="opacity" values=".32;.04;.32" dur="1s" repeatCount="indefinite"/></circle>';
    return "";
  }

  /* what each watch looks at, as a small sign hung under its lamp: cards, a price tag, a page, a house */
  function pictogram(i) {
    var ink = C.ink, s = 'fill="none" stroke="' + ink + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
    var g = ['<rect x="-7" y="-4" width="11" height="8" rx="1.2" ' + s + '/><rect x="-4" y="-7" width="11" height="8" rx="1.2" fill="' + C.cream + '" stroke="' + ink + '" stroke-width="2.2"/><rect x="-1" y="-10" width="11" height="8" rx="1.2" fill="' + C.cream + '" stroke="' + ink + '" stroke-width="2.2"/>',
      '<path d="M-8 -2 L1 -10 H9 V-2 L0 7Z" ' + s + '/><circle cx="5" cy="-6" r="1.6" fill="' + ink + '"/>',
      '<path d="M-6 -9 H3 L7 -5 V9 H-6Z" ' + s + '/><path d="M3 -9 V-5 H7" ' + s + '/><path d="M-3 0 H4 M-3 4 H3" ' + s + '/>',
      '<path d="M-8 -1 L0 -9 L8 -1 M-6 -3 V8 H6 V-3" ' + s + '/><path d="M-1.5 8 V3 H1.5 V8" ' + s + '/>'][i];
    return '<g transform="translate(30 30)"><circle r="15" fill="' + C.shadow + '" transform="translate(3 4)"/><circle r="15" fill="' + C.cream + '" stroke="' + ink + '" stroke-width="2"/>' +
      '<g transform="translate(0 1)">' + g + '</g></g>';
  }

  function drawLamp(p, h, i) {
    var shade = h === "ok" ? "#efe3cb" : h === "late" ? C.signal : "#4b4139";
    var ring = h === "ok" ? "#d9c7a5" : h === "late" ? "#8f2312" : "#3a312b";
    var bulb = h === "ok" ? "#fff4c8" : h === "late" ? "#ffd8cc" : "#2a231e";
    var g = '<g transform="translate(' + p.x + ' ' + p.y + ') scale(' + p.s + ')">';
    var body = '<circle cx="5" cy="8" r="30" fill="' + C.shadow + '"/>' +
      '<circle r="30" fill="' + shade + '" stroke="' + C.ink + '" stroke-width="2.4"/>' +
      '<circle r="19" fill="' + ring + '"/>' +
      '<circle r="10" fill="' + bulb + '" stroke="' + C.ink + '" stroke-width="1.4">' +
      (h === "late" ? '<animate attributeName="fill" values="#ffd8cc;' + C.signal + ';#ffd8cc" dur="1s" repeatCount="indefinite"/>' : "") + '</circle>';
    if (h === "late") {
      /* the overdue lamp swings on its cord round the ceiling rose, inside a jagged red halo; still, it hangs askew */
      var spikes = "";
      for (var k = 0; k < 16; k++) { var a = k * Math.PI / 8, r = k % 2 ? 40 : 54; spikes += (k ? "L" : "M") + f(Math.sin(a) * r) + " " + f(-Math.cos(a) * r); }
      return g + '<path d="' + spikes + 'Z" fill="' + C.signal + '" opacity=".55" stroke="#8f2312" stroke-width="2" stroke-linejoin="round" transform="translate(0 18)"/>' +
        '<circle r="5" fill="' + C.ink + '"/>' +
        '<g transform="rotate(' + (reduced ? 32 : 0) + ')">' + (reduced ? "" : '<animateTransform attributeName="transform" type="rotate" values="-28 0 0;28 0 0;-28 0 0" dur="1.6s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>') +
        '<line x1="0" y1="0" x2="0" y2="24" stroke="' + C.ink + '" stroke-width="2.4"/>' +
        '<g transform="translate(0 24)">' + body + '</g></g>' + pictogram(i) + '</g>';
    }
    if (h === "paused") {
      /* unlit, its cord still coiled on top */
      body += '<path d="M-6 -2 q3 -5 6 0 q3 5 6 0" fill="none" stroke="#6d6158" stroke-width="2" stroke-linecap="round"/>';
    }
    return g + body + pictogram(i) + '</g>';
  }

  function drawClock(p) {
    var o = '<g transform="translate(' + p.x + ' ' + p.y + ') scale(' + p.s + ')">' +
      '<circle cx="6" cy="9" r="60" fill="' + C.shadow + '"/>' +
      '<circle r="60" fill="' + WOOD + '" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<circle r="46" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="3"/>';
    for (var i = 0; i < 12; i++) {
      var a = i * 30 * Math.PI / 180, r1 = i % 3 === 0 ? 33 : 37;
      o += '<line x1="' + f(Math.sin(a) * r1) + '" y1="' + f(-Math.cos(a) * r1) + '" x2="' + f(Math.sin(a) * 41) + '" y2="' + f(-Math.cos(a) * 41) + '" stroke="' + C.ink + '" stroke-width="' + (i % 3 === 0 ? 3.4 : 2) + '" stroke-linecap="round"/>';
    }
    var hh = (14 % 12 + 32 / 60) * 30, mm = 32 * 6;
    function hand(deg, len, w) { var a = deg * Math.PI / 180; return '<line x1="0" y1="0" x2="' + f(Math.sin(a) * len) + '" y2="' + f(-Math.cos(a) * len) + '" stroke="' + C.ink + '" stroke-width="' + w + '" stroke-linecap="round"/>'; }
    return o + hand(hh, 22, 5.5) + hand(mm, 34, 3.6) + '<circle r="4" fill="' + C.ink + '"/></g>';
  }

  function parcelX(i, n) { return n > 2 ? [-60, 0, 60][i] : (i ? 42 : -42); }

  function drawTrolley(p) {
    var o = '<g transform="translate(' + p.x + ' ' + p.y + ') scale(' + p.s + ')">' +
      '<rect x="-92" y="-58" width="196" height="124" rx="12" fill="' + C.shadow + '" transform="translate(6 8)"/>' +
      [[-86, -56], [86, -56], [-86, 56], [86, 56]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="8" fill="' + C.ink + '"/>'; }).join("") +
      '<rect x="-96" y="-60" width="192" height="120" rx="12" fill="' + WOOD + '" stroke="' + C.ink + '" stroke-width="2.4"/>' +
      '<rect x="-86" y="-50" width="172" height="100" rx="7" fill="' + WOOD_D + '"/>' +
      '<path d="M96 -40 h16 v80 h-16" fill="none" stroke="#b7ab9b" stroke-width="7" stroke-linejoin="round"/>';
    var ps = parcels();
    ps.forEach(function (id, i) {
      var x = parcelX(i, ps.length), a = [-6, 4, -3][i] || 0, sc = ps.length > 2 ? .8 : 1;
      o += '<g transform="translate(' + x + ' 0) rotate(' + a + ') scale(' + sc + ')">' +
        '<rect x="-30" y="-32" width="64" height="66" rx="4" fill="' + C.shadow + '" transform="translate(4 5)"/>' +
        '<rect x="-32" y="-34" width="64" height="66" rx="4" fill="' + KRAFT + '" stroke="' + C.ink + '" stroke-width="2"/>' +
        '<path d="M-32 -1 h64" stroke="#a87e48" stroke-width="2"/>' +
        '<path d="M-6 -34 v66 M-32 -6 h64" stroke="' + C.cream + '" stroke-width="3.4"/>' +
        '<rect x="8" y="10" width="18" height="12" rx="2" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="1.2"/></g>';
    });
    return o + '</g>';
  }

  function drawShelf(p) {
    var o = '<g transform="translate(' + p.x + ' ' + p.y + ') scale(' + p.s + ')">' +
      '<rect x="-110" y="-84" width="220" height="168" rx="10" fill="' + C.shadow + '" transform="translate(7 9)"/>' +
      '<rect x="-112" y="-86" width="224" height="172" rx="10" fill="' + WOOD + '" stroke="' + C.ink + '" stroke-width="2.4"/>' +
      '<rect x="-100" y="-74" width="96" height="148" rx="6" fill="' + WOOD_D + '"/>' +
      '<rect x="4" y="-74" width="96" height="148" rx="6" fill="' + WOOD_D + '"/>';
    var done = doneTray(), failed = failedTray();
    done.forEach(function (id, i) {
      var t = T(id), col = !t.agent ? "#d9cdb8" : t.agent === "vesper" ? C.ink : RT.WORKER[t.agent].c, top = i === done.length - 1;
      o += '<g transform="translate(' + (-52 + (i % 2 ? 3 : -3)) + ' ' + (10 - i * 5) + ') rotate(' + [-4, 3, -2, 2, -3, 4][i % 6] + ')">' +
        '<rect x="-36" y="-50" width="72" height="100" rx="4" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="1.8"/>' +
        '<rect x="' + (-30 + (i % 4) * 14) + '" y="-56" width="20" height="9" rx="2.5" fill="' + col + '" stroke="' + C.ink + '" stroke-width="1.4"/>' +
        (top ? '<g fill="#cdbfa6"><rect x="-24" y="-30" width="44" height="4" rx="2"/><rect x="-24" y="-18" width="34" height="4" rx="2"/><rect x="-24" y="-6" width="40" height="4" rx="2"/></g>' +
          '<path d="M-12 22 l8 8 l16 -18" fill="none" stroke="' + C.ink + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' : "") + '</g>';
    });
    failed.forEach(function (id, i) {
      o += '<g transform="translate(' + (52 + [4, -4, 2][i]) + ' ' + (4 - i * 6) + ') rotate(' + [6, -7, 3][i] + ')">' +
        '<path d="M-36 -50 H24 L36 -38 V50 H-36Z" fill="#8a847c" stroke="' + C.ink + '" stroke-width="1.8"/>' +
        '<path d="M24 -50 V-38 H36" fill="#6f6a63" stroke="' + C.ink + '" stroke-width="1.4"/>' +
        (i === failed.length - 1 ? '<path d="M-14 -16 l28 28 M14 -16 l-28 28" stroke="' + C.ink + '" stroke-width="4.5" stroke-linecap="round"/>' : "") + '</g>';
    });
    return o + '</g>';
  }

  function drawDoor(d) {
    var y = L.H - 14;
    return '<rect x="' + d.x + '" y="' + y + '" width="' + d.w + '" height="14" fill="' + C.floor + '"/>' +
      '<path d="M' + (d.x + d.w) + ' ' + y + ' A' + d.w + ' ' + d.w + ' 0 0 0 ' + d.x + ' ' + (y - d.w) + '" fill="none" stroke="#8c7d6c" stroke-width="2" stroke-dasharray="5 6"/>' +
      '<rect x="' + (d.x - 3) + '" y="' + (y - d.w) + '" width="7" height="' + d.w + '" rx="2" fill="#c9b79a" stroke="' + C.ink + '" stroke-width="1.5"/>' +
      '<text x="' + (d.x + d.w + 12) + '" y="' + (L.H - 22) + '" font-family="DM Sans, system-ui, sans-serif" font-size="14" font-weight="600" fill="#d8c9b1">All demos</text>';
  }

  function drawRoom() {
    var W = L.W, H = L.H;
    var o = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">';
    o += '<rect width="' + W + '" height="' + H + '" fill="' + C.floor + '"/>';
    for (var x = 30; x < W; x += 64) o += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="' + H + '" stroke="' + C.floorLine + '" stroke-width="2"/>';
    o += '<rect x="7" y="7" width="' + (W - 14) + '" height="' + (H - 14) + '" fill="none" stroke="' + "#231d19" + '" stroke-width="14"/>';
    if (L.rug) o += '<circle cx="' + L.rug.cx + '" cy="' + L.rug.cy + '" r="' + L.rug.r + '" fill="#463b33"/><circle cx="' + L.rug.cx + '" cy="' + L.rug.cy + '" r="' + (L.rug.r - 14) + '" fill="none" stroke="#51453b" stroke-width="3"/>';
    L.lamps.forEach(function (p, i) { o += drawLampGlow(p, lampHealth(i)); });
    o += drawTable(L.table);
    o += drawPile(L.pile) + drawBell(L.bell);
    L.seats.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (s) {
      o += '<g transform="translate(' + f(s.x) + ' ' + f(s.y) + ') scale(' + s.k + ')">' + RT.seat(B.agent(s.id), S.agents[s.id].state, { rot: s.rot }) + '</g>';
      var nx = nextFor(s.id);
      if (nx.length) {
        var q = RT.rot(s.id === "vesper" ? -42 : -34, s.id === "vesper" ? -56 : -50, s.rot);
        o += '<g transform="translate(' + f(s.x + q[0] * s.k) + ' ' + f(s.y + q[1] * s.k) + ') scale(' + s.k + ') rotate(-8)">' +
          '<path d="M-9 -12 H5 L10 -7 V12 H-9Z" fill="' + C.shadow + '" transform="translate(2 3)"/>' +
          '<path d="M-9 -12 H5 L10 -7 V12 H-9Z" fill="#8a847c" stroke="' + C.ink + '" stroke-width="1.4"/>' +
          '<path d="M5 -12 V-7 H10" fill="#6f6a63" stroke="' + C.ink + '" stroke-width="1.1"/>' +
          '<g fill="#cfc8bd"><rect x="-5" y="-4" width="10" height="2" rx="1"/><rect x="-5" y="1" width="8" height="2" rx="1"/></g></g>';
      }
    });
    L.lamps.forEach(function (p, i) { o += drawLamp(p, lampHealth(i), i); });
    o += drawClock(L.clock) + drawTrolley(L.trolley) + drawShelf(L.shelf) + drawDoor(L.door);
    o += '<g id="lines"></g></svg>';
    sceneEl.innerHTML = o;
    var svg = sceneEl.firstChild;
    if (reduced && svg.pauseAnimations) { svg.pauseAnimations(); svg.setCurrentTime(2.9); }
  }

  /* ---------------- where things are (for hit areas, cards and sight lines) ---------------- */
  function seatOf(id) { for (var i = 0; i < L.seats.length; i++) if (L.seats[i].id === id) return L.seats[i]; }
  function agentPos(id) {
    var s = seatOf(id), b = RT.bodyAt(id, S.agents[id].state), p = RT.rot(b[0], b[1], s.rot);
    return [s.x + p[0] * s.k, s.y + p[1] * s.k];
  }
  function parcelPos(i) { var t = L.trolley, n = parcels().length; return [t.x + parcelX(i, n) * t.s, t.y]; }

  var STATE_WORD = { working: "working", asleep: "asleep", waiting: "waiting for you", offline: "not connected" };
  var HEALTH_WORD = { ok: "running", late: "overdue", paused: "not started" };

  function spots() {
    var list = [];
    L.seats.forEach(function (s) {
      var a = B.agent(s.id), st = S.agents[s.id].state, p = agentPos(s.id), sc = s.id === "vesper" ? 1.3 : 1;
      var size = Math.max(46, 48 * s.k * sc), top = st === "waiting" ? 60 * s.k * sc : size / 2;
      list.push({ key: "agent=" + s.id, x: p[0] - size / 2, y: p[1] - top, w: size, h: top + size / 2,
        label: a.name + ", " + STATE_WORD[st] + ". " + S.agents[s.id].now, hover: true });
    });
    var n = S.needs.length;
    list.push({ key: "needs", x: L.pile.x - 56 * L.pile.s, y: L.pile.y - 48 * L.pile.s, w: 112 * L.pile.s, h: 96 * L.pile.s,
      label: n ? "Needs you: " + n + (n === 1 ? " item" : " items") : "Needs you: nothing", hover: true });
    list.push({ key: "compose", x: L.bell.x - 36 * L.bell.s, y: L.bell.y - 36 * L.bell.s, w: 72 * L.bell.s, h: 72 * L.bell.s, label: "Give work", bell: true });
    L.lamps.forEach(function (p, i) {
      var w = B.watches[i], h = lampHealth(i), r = Math.max(44, 72 * p.s);
      list.push({ key: "watch=" + w.id, x: p.x - r / 2, y: p.y - r / 2 + (h === "late" ? 12 * p.s : 0), w: r, h: r + (h === "late" ? 12 * p.s : 0),
        label: "Watch " + w.id + ", " + w.name + ": " + HEALTH_WORD[h], hover: true });
    });
    list.push({ key: "clock", x: L.clock.x - 60 * L.clock.s, y: L.clock.y - 60 * L.clock.s, w: Math.max(44, 120 * L.clock.s), h: Math.max(44, 120 * L.clock.s), label: "Clock: 14:32, Wednesday 9 December" });
    parcels().forEach(function (id, i) {
      var t = T(id), p = parcelPos(i), r = (parcels().length > 2 ? 58 : 70) * L.trolley.s;
      list.push({ key: "task=" + t.id, x: p[0] - r / 2, y: p[1] - r / 2, w: r, h: r, label: "Waiting for a worker: " + t.title, hover: true, parcel: i });
    });
    list.push({ key: "shelf", x: L.shelf.x - 112 * L.shelf.s, y: L.shelf.y - 86 * L.shelf.s, w: 224 * L.shelf.s, h: 172 * L.shelf.s,
      label: "Finished work: " + doneTray().length + " files. Failed: " + failedTray().length + " files." });
    list.push({ key: "door", href: "../index.html", x: L.door.x - 6, y: L.H - 14 - L.door.w, w: L.door.w + 100, h: L.door.w + 14, label: "All demos" });
    return list;
  }

  function renderSpots() {
    var focusedKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    spotsEl.innerHTML = "";
    spots().forEach(function (s) {
      var el = document.createElement(s.href ? "a" : "button");
      el.className = "spot";
      if (s.href) el.href = s.href; else el.type = "button";
      el.setAttribute("aria-label", s.label);
      el.dataset.key = s.key;
      el.style.left = f(s.x * scale) + "px"; el.style.top = f(s.y * scale) + "px";
      el.style.width = f(s.w * scale) + "px"; el.style.height = f(s.h * scale) + "px";
      if (!s.href) {
        el.addEventListener("click", function () {
          lastFocus = s.key;
          if (s.bell) composeMode = "fresh";
          open(s.key);
        });
      }
      el.addEventListener("mouseenter", function () { lines(s.key); if (s.hover && finePointer && s.key.indexOf("agent=") === 0) hoverShow(s.key); });
      el.addEventListener("mouseleave", function () { if (!pinned) lines(null); hoverHide(); });
      el.addEventListener("focus", function () { lines(s.key); });
      el.addEventListener("blur", function () { if (!pinned) lines(null); });
      spotsEl.appendChild(el);
      if (focusedKey === s.key) el.focus({ preventScroll: true });
    });
  }

  /* sight lines: thin dotted threads from a thing to what it is tied to */
  function targetsOf(key) {
    var out = [], kv = key.split("=");
    if (kv[0] === "agent") {
      var a = S.agents[kv[1]], from = agentPos(kv[1]);
      if (a.state === "waiting") out.push([from, [L.pile.x, L.pile.y]]);
      else if (a.state === "working" && a.taskId) {
        var t = B.task(a.taskId);
        if (t && /^Watch W-0(\d)/.test(t.from)) { var i = +t.from.match(/W-0(\d)/)[1] - 1; out.push([from, [L.lamps[i].x, L.lamps[i].y]]); }
        else out.push([from, [L.bell.x, L.bell.y]]);
      } else if (a.state === "asleep") out.push([from, parcelPos(0)]);
    } else if (key === "needs") {
      Object.keys(S.agents).forEach(function (id) { if (S.agents[id].state === "waiting") out.push([[L.pile.x, L.pile.y], agentPos(id)]); });
    } else if (kv[0] === "watch") {
      var wi = ["W-01", "W-02", "W-03", "W-04"].indexOf(kv[1]), lp = [L.lamps[wi].x, L.lamps[wi].y];
      Object.keys(S.agents).forEach(function (id) {
        var ag = S.agents[id], tk = ag.taskId && B.task(ag.taskId);
        if (ag.state === "working" && tk && tk.from.indexOf(kv[1]) >= 0) out.push([lp, agentPos(id)]);
      });
      if (kv[1] === "W-01") parcels().forEach(function (id, i) { if (/W-01/.test(T(id).from)) out.push([lp, parcelPos(i)]); });
    } else if (kv[0] === "task" && L) {
      var pi = parcels().indexOf(kv[1]);
      if (pi >= 0) Object.keys(S.agents).forEach(function (id) { if (S.agents[id].state === "asleep") out.push([parcelPos(pi), agentPos(id)]); });

    }
    return out;
  }
  function lines(key) {
    var g = document.getElementById("lines");
    if (!g) return;
    var o = "";
    (key ? targetsOf(key) : []).forEach(function (l) {
      var a = l[0], b = l[1];
      o += '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="' + C.ink + '" stroke-width="5" stroke-linecap="round" opacity=".35"/>' +
        '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="' + C.cream + '" stroke-width="2.2" stroke-dasharray="1 7" stroke-linecap="round"/>' +
        '<circle cx="' + f(b[0]) + '" cy="' + f(b[1]) + '" r="5" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="1.5"/>';
    });
    g.innerHTML = o;
  }

  /* ---------------- sizing ---------------- */
  function layoutAll() {
    var nl = makeLayout();
    L = nl;
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var w = L.phone ? vw : Math.min(vw, vh * L.W / L.H);
    scale = w / L.W;
    stage.style.width = f(w) + "px"; stage.style.height = f(w * L.H / L.W) + "px";
    drawRoom(); renderSpots();
    if (pinned) placeCard(pinned);
  }

  /* ---------------- cards ---------------- */
  function since(iso) { return B.clock(iso) + ", " + B.ago(iso); }

  function agentCard(id) {
    var a = B.agent(id), s = S.agents[id], n = needFor(a.name), o = "";
    var meta = { working: "Working · since " + (s.since ? since(s.since) : ""),
      asleep: "Asleep · wakes at " + B.clock(a.nextWake) + ", " + B.until(a.nextWake),
      waiting: "Waiting for you · asked " + (n ? B.ago(n.since) : ""),
      offline: "Not connected · never checked in" }[s.state];
    o += '<h2 id="card-title">' + esc(a.name) + '</h2><p class="meta">' + esc(meta) + '</p><p>' + esc(s.now) + '</p>';
    nextFor(id).forEach(function (tid) { o += '<p class="next">Next: <button class="link" data-open="task=' + tid + '">' + esc(T(tid).title) + '</button></p>'; });
    if (s.state === "waiting" && n) o += answerBlock(n);
    else if (s.taskId) o += '<div class="row"><button class="btn" data-open="task=' + s.taskId + '">Open its task</button></div>';
    return o;
  }

  function answerBlock(n) {
    var o = "";
    if (n.id === "N-2" && S.draft) {
      var d = B.task("T-0412").draft;
      o += '<div class="draft"><p class="note">To ' + esc(d.to) + ' · ' + esc(d.subject) + '</p>' +
        d.paragraphs.map(function (p) { return '<p>' + esc(p).replace("[time]", '<span class="blank">time?</span>') + '</p>'; }).join("") + '</div>' +
        '<p class="note">' + esc(d.note) + '</p>';
      return o + '<div class="row">' + ["Tuesday 10:00", "Thursday 15:30"].map(function (opt) {
        return '<button class="btn" data-answer="' + n.id + '" data-opt="' + esc(opt) + '">' + esc(opt) + '</button>'; }).join("") + '</div>';
    }
    return '<div class="row">' + n.options.map(function (opt, i) {
      return '<button class="btn' + (i ? " ghost" : "") + '" data-answer="' + n.id + '" data-opt="' + esc(opt) + '">' + esc(opt) + '</button>';
    }).join("") + '</div>';
  }

  function needsCard() {
    var n = S.needs.length;
    var o = '<h2 id="card-title">' + (n ? "Needs you" : "Nothing needs you") + '</h2>';
    if (!n) return o + '<p>The pile is empty. Every question has an answer.</p>';
    o += '<ul class="needs">';
    S.needs.forEach(function (id) {
      var q = need(id);
      o += '<li><button class="q" data-open="task=' + q.taskId + '"><span class="dot" style="background:' + colourOf(q.from) + '"></span>' + esc(q.title) + '</button>' + answerBlock(q) + '</li>';
    });
    return o + '</ul>';
  }

  function composeCard(mode) {
    var u = B.compose.understood, typed = mode === "fresh" ? "" : B.compose.typed;
    var o = '<h2 id="card-title">Give work</h2><form class="compose" id="compose-form">' +
      '<label class="sr" for="ask">What needs doing?</label>' +
      '<textarea id="ask" rows="3" autocomplete="off" placeholder="' + esc(B.compose.placeholder) + '">' + esc(typed) + '</textarea>' +
      '<div class="row" id="read-row"' + (mode === "fresh" ? "" : " hidden") + '><button class="btn" type="submit">Read it</button></div></form><div id="reading"></div>';
    return o;
  }
  function readingHtml(text) {
    var u = B.compose.understood, o = "";
    if (text.trim() !== B.compose.typed) o += '<p class="warn">This mock-up always shows the same reading, whatever you type.</p>';
    o += '<ul class="reading">' +
      [["Type", u.type + ": " + u.name], ["Watches", u.watches], ["Looking for", u.lookingFor], ["Every", u.every], ["Who", u.whoCanTakeIt]]
        .map(function (r) { return '<li><b>' + r[0] + '</b><span>' + esc(r[1]) + '</span></li>'; }).join("") + '</ul>' +
      '<p class="unsure">' + esc(u.unsure) + '</p>' +
      '<div class="row"><button class="btn" data-confirm="1">Confirm</button><button class="btn ghost" data-close="1">Cancel</button></div>';
    return o;
  }

  function watchCard(id) {
    var w = B.watch(id), i = B.watches.indexOf(w), h = lampHealth(i), o = '<h2 id="card-title">' + esc(w.name) + '</h2>';
    o += '<p class="meta">Watch ' + w.id + ' · every ' + esc(w.every) + '</p>';
    if (h === "late") o += '<p class="err">' + esc(w.warning) + '</p>';
    else if (w.id === "W-04" && S.w04 === "ok") o += '<p>Confirmed. First check at 18:00, then every 6 hours.</p>';
    else if (w.id === "W-04" && S.w04 === "discarded") o += '<p>Discarded. It will not run.</p>';
    else if (h === "paused") o += '<p>' + esc(w.lastFound) + '</p>' + (pending("N-5") ? '<div class="row"><button class="btn" data-open="compose">See what it understood</button></div>' : "");
    else o += '<p>Last ran ' + B.clock(w.lastRun) + ': ' + esc(w.lastFound) + '</p><p class="meta">Next ' + (B.day(w.nextRun) === "today" ? "at " : B.day(w.nextRun) + " ") + B.clock(w.nextRun) + '</p>';
    return o;
  }

  var TASK_WORD = { queued: "Waiting for a worker", working: "Being worked on", waiting: "Waiting for you", done: "Done",
    retrying: "Failed, trying again", gave_up: "Gave up", refused: "Refused", confirm: "Waiting for you to confirm", dropped: "Dropped" };

  function shelfCard() {
    var o = '<h2 id="card-title">Finished and failed</h2><ul class="files">';
    doneTray().concat(failedTray()).forEach(function (id) {
      var t = T(id), who = t.agent || t.lastAgent;
      var tag = t.state === "retrying" ? "Retry " + B.clock(t.retryAt) : TASK_WORD[t.state];
      o += '<li><button data-open="task=' + id + '"><span class="dot" style="background:' + colourOf(who === "vesper" ? "Vesper" : who) + '"></span>' + esc(t.title) +
        '<span class="tag' + (t.state === "done" ? "" : " bad") + '">' + esc(tag) + '</span></button></li>';
    });
    return o + '</ul>';
  }

  function cardHtml(key) {
    var kv = key.split("=");
    switch (kv[0]) {
      case "agent": return B.agent(kv[1]) ? agentCard(kv[1]) : null;
      case "needs": return needsCard();
      case "compose": return composeCard(composeMode || "deep");
      case "watch": return B.watch(kv[1]) ? watchCard(kv[1]) : null;
      case "shelf": return shelfCard();
      case "clock": return '<h2 id="card-title">14:32</h2><p class="meta">Wednesday 9 December 2026</p>';
    }
    return null;
  }

  function anchorOf(key) {
    var kv = key.split("=");
    if (kv[0] === "agent") return agentPos(kv[1]);
    if (key === "needs") return [L.pile.x, L.pile.y];
    if (key === "compose") return [L.bell.x, L.bell.y];
    if (kv[0] === "watch") { var i = ["W-01", "W-02", "W-03", "W-04"].indexOf(kv[1]); return [L.lamps[i].x, L.lamps[i].y]; }
    if (key === "shelf") return [L.shelf.x, L.shelf.y];
    if (key === "clock") return [L.clock.x, L.clock.y];
    return [L.W / 2, L.H / 2];
  }

  function placeCard(key) {
    if (L.phone) { card.style.left = ""; card.style.top = ""; return; }
    var a = anchorOf(key), ax = a[0] * scale, ay = a[1] * scale;
    var sw = stage.clientWidth, sh = stage.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight, gap = 56 * scale;
    var left = a[0] < L.W / 2 ? ax - gap - cw : ax + gap;
    if (left < 10) left = ax + gap;
    if (left + cw > sw - 10) left = ax - gap - cw;
    if (key === "compose") left = ax + gap;
    if (key === "needs") left = 12;
    var top = Math.max(10, Math.min(sh - ch - 10, ay - Math.min(ch / 2, 90)));
    card.style.left = f(Math.max(10, Math.min(left, sw - cw - 10))) + "px"; card.style.top = f(top) + "px";
  }

  function showCard(key, opts) {
    var html = cardHtml(key);
    if (html == null) return notFound(key);
    card.innerHTML = '<button class="x" data-close="1" aria-label="Close">×</button>' + html;
    card.classList.toggle("needs-card", key === "needs");
    card.setAttribute("aria-labelledby", "card-title");
    card.hidden = false;
    placeCard(key);
    if (key === "compose") wireCompose();
    if (!(opts && opts.hover)) {
      pinned = key; lines(key);
      var first = card.querySelector("textarea");
      (first || card).focus({ preventScroll: true });
    }
  }

  function wireCompose() {
    var form = document.getElementById("compose-form"), input = document.getElementById("ask"), reading = document.getElementById("reading");
    var row = document.getElementById("read-row");
    function read() { reading.innerHTML = readingHtml(input.value); row.hidden = true; placeCard("compose"); }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (input.value.trim()) read();
      else { reading.innerHTML = '<p class="warn">Type the job first, in one sentence.</p>'; input.focus(); placeCard("compose"); }
    });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
    input.addEventListener("input", function () { if (!row.hidden) return; row.hidden = false; reading.innerHTML = ""; placeCard("compose"); });
    if (composeMode !== "fresh") read();
    composeMode = null;
  }

  function hideCard() { card.hidden = true; card.innerHTML = ""; pinned = null; lines(null); }

  function hoverShow(key) {
    if (pinned) return;
    clearTimeout(hideTimer); hoverKey = key; showCard(key, { hover: true });
  }
  function hoverHide() {
    if (pinned || !hoverKey) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { if (!pinned && !card.matches(":hover")) { hoverKey = null; hideCard(); } }, 220);
  }
  card.addEventListener("mouseleave", hoverHide);
  card.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });

  /* ---------------- the task's story ---------------- */
  function taskPanel(id) {
    var t = T(id), o = '<button class="x" data-close="1" aria-label="Close">×</button>';
    if (!t) {
      o += '<h2 id="panel-title">' + esc(id || "That task") + ' is not on the board</h2><p>There is no task with that number. It may have been typed wrong.</p>' +
        '<div class="row"><button class="btn" data-close="1">Back to the table</button></div>';
      return o;
    }
    var who = t.agent === "vesper" ? "Vesper" : (t.agent || (t.state === "queued" ? "no one yet" : t.lastAgent) || (/^You/.test(t.from) ? "You" : "no one yet"));
    var word = t.state === "queued" && t.agent ? "Next for " + who : TASK_WORD[t.state];
    o += '<h2 id="panel-title">' + esc(t.title) + '</h2><p class="meta">' + id + ' · ' + word + ' · ' + esc(who) + ' · from ' + esc(t.from) + '</p>';
    var later = (S.tasks[id] && S.tasks[id].log) || [];
    var laterHtml = later.map(function (e) {
      return '<li><span class="stop now"></span><time>14:32</time><b>' + esc(e.what) + '</b> <span class="who">You</span><span class="txt">' + esc(e.text) + '</span></li>'; }).join("");
    var d = B.detail.taskId === id ? B.detail : B.detailFailed.taskId === id ? B.detailFailed : null;
    if (d) {
      o += '<ol class="tl">' + d.timeline.map(function (e) {
        var bad = /Failed|Gave up/.test(e.what), good = /Delivered|Result/.test(e.what);
        return '<li><span class="stop' + (bad ? " bad" : good ? " good" : "") + '"></span><time>' + B.clock(e.at) + '</time><b>' + esc(e.what) + '</b> <span class="who">' + esc(e.who) + '</span><span class="txt">' + esc(e.text) + '</span></li>';
      }).join("") + laterHtml + '</ol>';
    } else {
      o += '<ol class="tl"><li><span class="stop"></span><time>' + B.clock(t.created) + '</time><b>Created</b><span class="txt">' + esc(t.from) + '</span></li>' +
        (later.length ? "" : '<li><span class="stop' + (/gave_up|refused|retrying/.test(t.state) ? " bad" : t.state === "done" ? " good" : "") + '"></span><time>' + (t.finished ? B.clock(t.finished) : "now") + '</time><b>' + TASK_WORD[t.state] + '</b><span class="txt">' + esc(t.progress) + '</span></li>') + laterHtml + '</ol>';
    }
    if (t.error) o += '<p class="err">' + esc(t.error) + '</p>';
    if (t.draft) {
      o += '<div class="result"><h3>The draft</h3><div class="draft">' + t.draft.paragraphs.map(function (p) {
        return '<p>' + esc(p).replace("[time]", '<span class="blank">' + esc(S.answered["N-2"] || "time?") + '</span>') + '</p>'; }).join("") + '</div></div>';
    }
    var r = t.result;
    if (r && r.kind === "company") {
      o += '<div class="result"><h3>Result</h3><dl class="fields">' + r.fields.map(function (x) {
        return '<dt>' + esc(x.label) + '</dt><dd' + (x.problem ? ' class="problem"' : "") + '>' + esc(x.value) + '</dd>'; }).join("") + '</dl>' +
        r.facts.map(function (x) { return '<blockquote><b>' + esc(x.claim) + '</b><br>“' + esc(x.quote) + '”<cite>' + esc(x.source) + '</cite></blockquote>'; }).join("") + '</div>';
    } else if (r && r.kind === "report") {
      o += '<div class="result"><h3>' + esc(r.title) + '</h3>' + r.paragraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join("") +
        (r.sources.length ? '<p class="note">' + r.sources.map(esc).join(" · ") + '</p>' : "") + '</div>';
    }
    return o + '<div class="row" style="margin-top:12px"><button class="btn ghost" data-close="1">Close</button></div>';
  }

  function showPanel(html) {
    panel.innerHTML = html; panel.setAttribute("aria-labelledby", "panel-title");
    panelWrap.hidden = false; panel.scrollTop = 0; panel.focus({ preventScroll: true });
  }
  function hidePanel() { panelWrap.hidden = true; panel.innerHTML = ""; }
  panelWrap.addEventListener("click", function (e) { if (e.target === panelWrap) close(); });

  function notFound(key) {
    var kv = key.split("=");
    showPanel('<button class="x" data-close="1" aria-label="Close">×</button><h2 id="panel-title">' + esc(kv[1] || kv[0]) + ' is not on the board</h2>' +
      '<p>Nothing here goes by that name.</p><div class="row"><button class="btn" data-close="1">Back to the table</button></div>');
  }

  /* ---------------- answering ---------------- */
  var undoState = null, toastTimer = null;
  function answer(nid, opt) {
    var q = need(nid);
    if (nid === "N-2" && opt === "Show me the draft") { S.draft = true; refreshCard(); return; }
    if (nid === "N-5" && opt === "Edit") { composeMode = "edit"; open("compose"); return; }
    if (!pending(nid)) return;
    undoState = JSON.stringify(S);
    S.needs = S.needs.filter(function (x) { return x !== nid; });
    S.answered[nid] = opt;
    if (nid === "N-1") S.agents["004"] = { state: "working", since: B.now, taskId: "T-0415",
      now: opt === "Research both" ? "Researching both companies called Orrin, one after the other." : "Researching " + opt + ", the one you picked." };
    if (nid === "N-2") { S.draft = false; S.agents.vesper = { state: "working", since: B.now, taskId: "T-0412", now: "Sending your reply to Ines Marchetti: " + opt + "." }; }
    if (nid === "N-5") S.w04 = opt === "Confirm" ? "ok" : "discarded";
    effects(nid, opt);
    drawRoom(); renderSpots(); refreshCard();
    toast("“" + q.title + "”: " + opt);
  }
  function setTask(id, x, what, text) {
    x.log = ((S.tasks[id] && S.tasks[id].log) || []).concat([{ what: what, text: text }]);
    S.tasks[id] = x;
  }
  function effects(nid, opt) {
    if (nid === "N-1") setTask("T-0415", { state: "working", leaseUntil: null, progress: "Researching " + (opt === "Research both" ? "both companies" : opt) + "." }, "Answered", opt + ". 004 went back to work.");
    if (nid === "N-2") setTask("T-0412", { state: "working", progress: "Sending the reply: " + opt + "." }, "Answered", opt + ". Vesper is sending the reply.");
    if (nid === "N-3") {
      if (opt === "Try again") setTask("T-0409", { state: "queued", agent: null, error: null, progress: "Offered again. Waiting for a worker." }, "Try again", "Back on the trolley, waiting for a worker.");
      if (opt === "Give it to Vesper") setTask("T-0409", { state: "queued", agent: "vesper", "for": "vesper", error: null, progress: "Given to Vesper. It can sign in as you. Next after the reply to Ines." }, "Given to Vesper", "Next on Vesper's list.");
      if (opt === "Drop it") setTask("T-0409", { state: "dropped", progress: "Dropped by you." }, "Dropped", "Taken off the board.");
    }
    if (nid === "N-4") {
      var r = B.task("T-0414").result, fields;
      if (opt === "Send it back to 003") {
        setTask("T-0414", { state: "queued", agent: "003", progress: "Sent back to 003. Next after Tidewater Labs." }, "Sent back", "Next on 003's list, after Tidewater Labs.");
      } else {
        fields = opt === "Send it as 50"
          ? r.fields.map(function (x) { return x.label === "Headcount" ? { label: "Headcount", value: "50" } : x; })
          : r.fields.filter(function (x) { return x.label !== "Headcount"; });
        setTask("T-0414", { state: "done", error: null, finished: B.now, result: { kind: r.kind, fields: fields, facts: r.facts },
          progress: "Delivered to the research notebook." }, "Delivered", (opt === "Send it as 50" ? "Sent with headcount 50." : "Sent without a headcount.") + " The research notebook accepted it.");
      }
    }
    if (nid === "N-5") {
      if (opt === "Confirm") setTask("T-0423", { state: "done", finished: B.now, progress: "Confirmed. Watch W-04 starts at 18:00." }, "Confirmed", "Watch W-04 starts at 18:00, then every 6 hours.");
      else setTask("T-0423", { state: "dropped", progress: "Discarded by you." }, "Discarded", "It will not run.");
    }
  }
  function refreshCard() {
    if (!pinned) return;
    var key = pinned, f0 = document.activeElement && card.contains(document.activeElement);
    showCard(key);
    if (!f0) { /* keep focus where it was */ }
  }
  function toast(msg) {
    clearTimeout(toastTimer);
    toastEl.innerHTML = '<span>' + esc(msg) + '</span><button class="btn" id="undo">Undo</button>';
    document.getElementById("undo").addEventListener("click", function () {
      if (!undoState) return;
      S = JSON.parse(undoState); undoState = null; toastEl.innerHTML = "";
      drawRoom(); renderSpots(); refreshCard();
    });
    toastTimer = setTimeout(function () { toastEl.innerHTML = ""; }, 8000);
  }

  /* ---------------- clicks inside cards ---------------- */
  function onCardClick(e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.close) { close(); return; }
    if (b.dataset.open) { open(b.dataset.open); return; }
    if (b.dataset.answer) { answer(b.dataset.answer, b.dataset.opt); return; }
    if (b.dataset.confirm) {
      if (pending("N-5")) { close(); answer("N-5", "Confirm"); }
      else { close(); toast("Already on the board: Pinecrest one-bedrooms."); }
    }
  }
  card.addEventListener("click", onCardClick);
  panel.addEventListener("click", onCardClick);

  /* ---------------- history: every opened thing is a hash; Back closes it ---------------- */
  var pushed = [];
  function open(h) {
    if (location.hash === "#" + h) { route(); return; }
    pushed.push(h); location.hash = h;
  }
  function close() {
    if (pushed.length) { history.back(); return; }
    history.replaceState(null, "", location.pathname + location.search);
    route();
  }
  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    var idx = pushed.lastIndexOf(h); pushed = h && idx >= 0 ? pushed.slice(0, idx + 1) : (h ? pushed : []);
    hidePanel(); hideCard(); hoverKey = null;
    if (!h) { restoreFocus(); return; }
    var kv = h.split("=");
    if (kv[0] === "task") { showPanel(taskPanel(kv[1])); return; }
    if (kv[0] === "agent" && !B.agent(kv[1])) { notFound(h); return; }
    if (kv[0] === "watch" && !B.watch(kv[1])) { notFound(h); return; }
    if (["agent", "needs", "compose", "watch", "shelf", "clock"].indexOf(kv[0]) < 0) { notFound(h); return; }
    if (kv[0] !== "needs") S.draft = S.draft && kv[0] === "agent" && kv[1] === "vesper";
    showCard(h);
  }
  function restoreFocus() {
    if (!lastFocus) return;
    var el = spotsEl.querySelector('[data-key="' + lastFocus + '"]');
    if (el) el.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", route);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && (pinned || !panelWrap.hidden)) close(); });

  var lastPhone = null;
  window.addEventListener("resize", function () { layoutAll(); });

  layoutAll();
  route();
})();
