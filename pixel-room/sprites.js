/*
 * Pixel room: every sprite, drawn in code on a strict pixel grid. All original artwork for this repository.
 * One game pixel = one canvas pixel; the page scales canvases up with image-rendering: pixelated.
 * window.PX = { PAL, AGENTS, drawWorkerDesk, drawVesperDesk, ... }
 */
(function () {
  /* ---------- The palette (listed in ASSETS.md) ---------- */
  var PAL = {
    ink: "#3b2c35",     // outlines, eyes, z marks
    cream: "#f6ead0",   // the creatures, paper, screen text
    creamS: "#dcc8a4",  // cream in shadow, keyboards, monitor casings
    cheek: "#eb9a8c",
    suit: "#2d2a36",    // Vesper's suit, dark screens
    wine: "#8b3a4a",    // Vesper's tie, chair and rug
    floor: "#cfab82",
    floorD: "#bb966c",
    wood: "#a2724b",
    woodD: "#73503a",
    red: "#d9443a",     // alarm and the waiting "!"
    teal: "#2f8b84", mustard: "#c7952f", coral: "#d9644d", sky: "#4f8dc5",
    lilac: "#8e74ba", leaf: "#5e9346", grey: "#7d7874",
    wall: "#5d7266", wallD: "#4c5f55"   // the back wall
  };

  var AGENTS = {
    vesper: { id: "vesper", color: PAL.suit, prop: "suit" },
    "001": { id: "001", color: PAL.teal, prop: "headphones" },
    "002": { id: "002", color: PAL.mustard, prop: "beanie" },
    "003": { id: "003", color: PAL.coral, prop: "glasses" },
    "004": { id: "004", color: PAL.sky, prop: "scarf" },
    "005": { id: "005", color: PAL.lilac, prop: "bow" },
    "006": { id: "006", color: PAL.leaf, prop: "headband" },
    "007": { id: "007", color: PAL.grey, prop: "cap" }
  };

  /* ---------- Drawing primitives ---------- */
  function px(c, x, y, col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
  function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function box(c, x, y, w, h, fill, line) {           // filled rectangle with a 1px outline
    rect(c, x, y, w, h, line || PAL.ink); rect(c, x + 1, y + 1, w - 2, h - 2, fill);
  }
  function blit(c, rows, ox, oy, map) {
    for (var y = 0; y < rows.length; y++) {
      var r = rows[y];
      for (var x = 0; x < r.length; x++) {
        var ch = r[x];
        if (ch === "." || ch === " ") continue;
        var col = map[ch];
        if (col) px(c, ox + x, oy + y, col);
      }
    }
  }
  function mirror(half) {
    return half.map(function (r) { return r + r.split("").reverse().join(""); });
  }
  function flipRows(rows) { return rows.map(function (r) { return r.split("").reverse().join(""); }); }

  /* 3x5 digits */
  var DIG = {
    "0": ["ooo", "o.o", "o.o", "o.o", "ooo"], "1": [".o.", "oo.", ".o.", ".o.", "ooo"],
    "2": ["ooo", "..o", "ooo", "o..", "ooo"], "3": ["ooo", "..o", ".oo", "..o", "ooo"],
    "4": ["o.o", "o.o", "ooo", "..o", "..o"], "5": ["ooo", "o..", "ooo", "..o", "ooo"],
    "6": ["ooo", "o..", "ooo", "o.o", "ooo"], "7": ["ooo", "..o", ".o.", ".o.", ".o."],
    "8": ["ooo", "o.o", "ooo", "o.o", "ooo"], "9": ["ooo", "o.o", "ooo", "..o", "ooo"]
  };
  function digits(c, str, x, y, col) {
    for (var i = 0; i < str.length; i++) blit(c, DIG[str[i]], x + i * 4, y, { o: col });
  }

  /* ---------- The worker body: 22 x 20, one soft shape, a jersey on its lower half ---------- */
  var WBODY = mirror([
    "......ooooo",
    "....oobbbbb",
    "...obbbbbbb",
    "..obbbbbbbb",
    "..obbbbbbbb",
    ".obbbbbbbbb",
    ".obbbbbbbbb",
    ".obbbbbbbbb",
    ".obbbbbbbbb",
    ".ojjbbbbbbb",
    ".ojjjjjbbbb",
    ".ojjjjjjjjb",
    ".ojjjjjjjjj",
    ".ojjjjjjjjj",
    ".ojjjjjjjjj",
    ".ojjjjjjjjj",
    ".ojjjjjjjjj",
    ".ojjjjjjjjj",
    "..ojjjjjjjj",
    "...oooooooo"
  ]);
  /* Vesper: 26 x 25, the same shape grown up: head above, dark suit below, cream shirt V, wine tie */
  var VBODY = mirror([
    ".......oooooo",
    ".....oobbbbbb",
    "....obbbbbbbb",
    "...obbbbbbbbb",
    "..obbbbbbbbbb",
    "..obbbbbbbbbb",
    ".obbbbbbbbbbb",
    ".obbbbbbbbbbb",
    ".obbbbbbbbbbb",
    ".obbbbbbbbbbb",
    ".obbbbbbbbbbb",
    ".ouuuuuuooooo",
    ".ouuuuuuoccss",
    ".ouuuuuuuocss",
    ".ouuuuuuuuoss",
    ".ouuuuuuuuuos",
    ".ouuuuuuuuuuo",
    ".ouuuuuuuuuuu",
    ".ouuuuuuuuuuu",
    ".ouuuuuuuuuuu",
    ".ouuuuuuuuuuu",
    ".ouuuuuuuuuuu",
    ".ouuuuuuuuuuu",
    "..ouuuuuuuuuu",
    "...oooooooooo"
  ]);

  var ARM_DOWN = [".oo.", "obbo", "obbo", "obbo", ".oo."];
  var VARM_DOWN = [".oo.", "ouuo", "ouuo", "ouuo", "obbo", ".oo."];
  var ARM_UP_A = [".oo.", "obbo", "obbo", "obbo", "obbo", "obbo", "obbo", "obbo", "obbo", ".oo."];
  var ARM_UP_B = [
    "....oo.",
    "...obbo",
    "...obbo",
    "..obbo.",
    "..obbo.",
    ".obbo..",
    ".obbo..",
    "obbo...",
    "obbo...",
    ".oo...."
  ];

  function shade(c, rows, ox, oy, from, to) {     // a touch of shadow on the right flank of the head
    for (var y = from; y <= to; y++) {
      var r = rows[y];
      for (var x = r.length - 1; x >= 0; x--) {
        if (r[x] === "b") { px(c, ox + x, oy + y, PAL.creamS); break; }
      }
    }
  }

  /* face: kind = open | down | closed | happy. w = body width, eyeY = eye row */
  function face(c, ox, oy, w, eyeY, kind) {
    var ink = PAL.ink, ex = w === 22 ? 7 : 8, ex2 = w - 1 - ex, cx = w / 2;
    if (kind === "closed") {                       // sleepy arcs
      rect(c, ox + ex - 1, oy + eyeY + 1, 3, 1, ink); rect(c, ox + ex2 - 1, oy + eyeY + 1, 3, 1, ink);
    } else if (kind === "happy") {                 // ^ ^
      px(c, ox + ex - 1, oy + eyeY + 1, ink); px(c, ox + ex, oy + eyeY, ink); px(c, ox + ex + 1, oy + eyeY + 1, ink);
      px(c, ox + ex2 - 1, oy + eyeY + 1, ink); px(c, ox + ex2, oy + eyeY, ink); px(c, ox + ex2 + 1, oy + eyeY + 1, ink);
    } else {
      var dy = kind === "down" ? 1 : 0;
      rect(c, ox + ex, oy + eyeY + dy, 1, 2, ink); rect(c, ox + ex2, oy + eyeY + dy, 1, 2, ink);
    }
    var ck = w === 22 ? 4 : 5;
    rect(c, ox + ck, oy + eyeY + 2, 2, 1, PAL.cheek); rect(c, ox + w - ck - 2, oy + eyeY + 2, 2, 1, PAL.cheek);
    if (kind === "happy") {                        // open mouth, calling out
      rect(c, ox + cx - 1, oy + eyeY + 2, 2, 2, ink);
    } else if (kind === "closed") {
      rect(c, ox + cx - 1, oy + eyeY + 3, 2, 1, ink);
    } else {
      px(c, ox + cx - 2, oy + eyeY + 2, ink); px(c, ox + cx + 1, oy + eyeY + 2, ink);
      rect(c, ox + cx - 1, oy + eyeY + 3, 2, 1, ink);
    }
  }

  /* ---------- Props: one per worker, drawn over the head ---------- */
  function prop(c, a, ox, oy) {
    var ink = PAL.ink, col = a.color;
    switch (a.prop) {
      case "headphones":                         // a coloured band floating over the crown, big ear cups
        blit(c, [
          "......oooooooooo......",
          "....oommmmmmmmmmoo....",
          "...omm..........mmo..."
        ], ox, oy - 3, { o: ink, m: col });
        rect(c, ox + 1, oy - 1, 1, 4, ink); rect(c, ox + 2, oy - 1, 1, 4, col);
        rect(c, ox + 20, oy - 1, 1, 4, ink); rect(c, ox + 19, oy - 1, 1, 4, col);
        box(c, ox - 2, oy + 3, 5, 7, col); box(c, ox + 19, oy + 3, 5, 7, col);
        rect(c, ox - 1, oy + 4, 1, 5, PAL.cream); rect(c, ox + 22, oy + 4, 1, 5, PAL.cream);
        break;
      case "beanie":                             // knitted cap with a bobble
        blit(c, [
          ".......oooooooo.......",
          ".....oommmmmmmmoo.....",
          "...oommmmmmmmmmmmoo...",
          "..ommmmmmmmmmmmmmmmo..",
          "..oooooooooooooooooo..",
          "..omcmcmcmcmcmcmcmco..",
          "..oooooooooooooooooo.."
        ], ox, oy - 3, { o: ink, m: col, c: PAL.cream });
        blit(c, [".oooo.", "occcco", "occcco", ".oooo."], ox + 8, oy - 6, { o: ink, c: PAL.cream });
        break;
      case "glasses":                            // big round spectacles
        [[4, 4], [12, 4]].forEach(function (p) {
          blit(c, [".oooo.", "o....o", "o....o", ".oooo."], ox + p[0], oy + p[1], { o: ink });
        });
        rect(c, ox + 10, oy + 5, 2, 1, ink);
        break;
      case "scarf":                              // striped scarf, tail hanging at the right edge
        blit(c, [
          ".oooooooooooooooooooo.",
          "ocwwccwwccwwccwwccwwco",
          "ooooooooooooooooocwwco",
          ".................occwo",
          ".................owwco",
          ".................occwo",
          ".................ooooo"
        ], ox, oy + 8, { o: ink, c: PAL.cream, w: PAL.wine });
        break;
      case "bow":                                // a big ribbon bow on top
        blit(c, [
          "oo.....oo",
          "owoo.oowo",
          "owwwowwwo",
          "owwwowwwo",
          "owoo.oowo",
          "oo.....oo"
        ], ox + 12, oy - 4, { o: ink, w: PAL.wine });
        break;
      case "headband":                           // a sweatband with two loose ends
        rect(c, ox + 2, oy + 2, 18, 1, ink);
        rect(c, ox + 2, oy + 3, 18, 2, PAL.cream);
        rect(c, ox + 2, oy + 5, 18, 1, ink);
        rect(c, ox + 6, oy + 3, 2, 2, col); rect(c, ox + 14, oy + 3, 2, 2, col);
        blit(c, ["oo...", "occo.", ".occo", "..oco", "...o."], ox + 19, oy + 2, { o: ink, c: PAL.cream });
        break;
      case "cap":                                // a peaked cap, peak to the side
        blit(c, [
          ".....oooooooooo.......",
          "...oommmmmmmmmmoo.....",
          "..ommmmmmcmmmmmmmo....",
          "..ommmmmmmmmmmmmmmoooo",
          "..oooooooooooooooccccco",
          ".................oooooo"
        ], ox, oy - 3, { o: ink, m: PAL.wine, c: PAL.cream });
        break;
    }
  }

  /* ---------- Characters ---------- */
  // o: { arms: down | wave | none, wave: bool, face, feet, number }
  function drawWorker(c, id, ox, oy, o) {
    var a = AGENTS[id], m = { o: PAL.ink, b: PAL.cream };
    var arms = o.arms || "down";
    if (arms === "down" || arms === "wave") blit(c, ARM_DOWN, ox - 2, oy + 10, m);
    if (arms === "down") blit(c, ARM_DOWN, ox + 20, oy + 10, m);
    if (o.feet) {
      blit(c, ["obbbo", ".ooo."], ox + 4, oy + 19, m);
      blit(c, ["obbbo", ".ooo."], ox + 13, oy + 19, m);
    }
    blit(c, WBODY, ox, oy, { o: PAL.ink, b: PAL.cream, j: a.color });
    shade(c, WBODY, ox, oy, 2, 9);
    face(c, ox, oy, 22, 5, o.face || "open");
    if (o.number !== false) digits(c, id, ox + 5, oy + 12, PAL.cream);
    prop(c, a, ox, oy);
    if (arms === "wave") blit(c, o.wave ? ARM_UP_A : ARM_UP_B, o.wave ? ox + 19 : ox + 18, oy - 1, m);
  }

  function drawVesper(c, ox, oy, o) {
    var arms = o.arms || "down";
    var m = { o: PAL.ink, b: PAL.cream, u: PAL.suit, s: PAL.creamS, c: PAL.cream };
    if (arms === "down" || arms === "wave") blit(c, VARM_DOWN, ox - 2, oy + 13, m);
    if (arms === "down") blit(c, VARM_DOWN, ox + 24, oy + 13, m);
    if (o.feet) {
      blit(c, ["obbbbo", ".oooo."], ox + 5, oy + 24, { o: PAL.ink, b: PAL.suit });
      blit(c, ["obbbbo", ".oooo."], ox + 15, oy + 24, { o: PAL.ink, b: PAL.suit });
    }
    blit(c, VBODY, ox, oy, m);
    shade(c, VBODY, ox, oy, 2, 10);
    // tie: knot, then a blade that widens and ends in a point
    rect(c, ox + 12, oy + 12, 2, 1, PAL.wine);
    rect(c, ox + 12, oy + 13, 2, 4, PAL.wine);
    rect(c, ox + 11, oy + 15, 1, 3, PAL.wine); rect(c, ox + 14, oy + 15, 1, 3, PAL.wine);
    rect(c, ox + 12, oy + 17, 2, 2, PAL.wine);
    px(c, ox + 12, oy + 19, PAL.wine); px(c, ox + 13, oy + 19, PAL.wine);
    px(c, ox + 10, oy + 15, PAL.ink); px(c, ox + 15, oy + 15, PAL.ink);
    // pocket square and two buttons
    rect(c, ox + 18, oy + 16, 3, 1, PAL.cream);
    px(c, ox + 8, oy + 21, PAL.creamS); px(c, ox + 17, oy + 21, PAL.creamS);
    face(c, ox, oy, 26, 5, o.face || "open");
    if (arms === "wave") {
      var up = (o.wave ? ARM_UP_A : ARM_UP_B).map(function (r, i) { return i > 4 ? r.replace(/b/g, "u") : r; });
      blit(c, up, o.wave ? ox + 23 : ox + 22, oy + 3, m);
    }
  }

  /* Slumped asleep: only the head shows, lying on the desk top, tipped over; arms flat beside it */
  function drawSlump(c, rows, ox, oy, map, headRows, tilt) {
    var top = rows.slice(0, headRows);
    for (var y = 0; y < top.length; y++) {
      var shift = y < 4 ? tilt : 0;
      blit(c, [top[y]], ox + shift, oy + y, map);
    }
    // close the bottom of the head with an outline
    var last = rows[headRows - 1], w = last.length;
    rect(c, ox + 1, oy + headRows, w - 2, 1, PAL.ink);
  }

  /* ---------- Bits of scene ---------- */
  function floor(c, w, h) {
    rect(c, 0, 0, w, h, PAL.floor);
    for (var y = 7; y < h; y += 8) {
      rect(c, 0, y, w, 1, PAL.floorD);
      var off = ((y / 8) | 0) % 2 ? 9 : 25;
      for (var x = off; x < w; x += 32) rect(c, x, y - 7, 1, 7, PAL.floorD);
    }
  }
  var Z_BIG = ["oooooo", "oooooo", "...oo.", "..oo..", ".oo...", "oooooo", "oooooo"], Z_SMALL = ["oooo", "..o.", ".o..", "oooo"];
  function zMarks(c, x, y, t) {                    // two z marks drifting up and to the right, looping
    var p1 = t % 16, p2 = (t + 8) % 16;
    blit(c, Z_SMALL, x + (p1 >> 2), y - (p1 >> 1), { o: PAL.ink });
    blit(c, Z_BIG, x + 4 + (p2 >> 2), y - 3 - (p2 >> 1), { o: PAL.ink });
  }
  function zStill(c, x, y) {
    blit(c, Z_SMALL, x, y, { o: PAL.ink });
    blit(c, Z_BIG, x + 5, y - 9, { o: PAL.ink });
  }
  function bubble(c, x, y) {                       // a red speech bubble with a cream "!"
    blit(c, [
      ".ooooooooo.",
      "orrrrccrrro",
      "orrrrccrrro",
      "orrrrccrrro",
      "orrrrccrrro",
      "orrrrccrrro",
      "orrrrrrrrro",
      "orrrrccrrro",
      "orrrrccrrro",
      ".oooorroooo",
      "....oro....",
      "....oo....."
    ], x, y, { o: PAL.ink, c: PAL.cream, r: PAL.red });
  }

  function monitor(c, x, y, mode, t, seed) {       // 13 x 14 incl. stand
    box(c, x, y, 13, 11, PAL.creamS);
    rect(c, x + 2, y + 2, 9, 7, PAL.suit);
    rect(c, x + 5, y + 11, 3, 2, PAL.ink);
    rect(c, x + 3, y + 13, 7, 1, PAL.ink);
    if (mode === "work") {                         // lines of text scrolling up
      var still = t < 0, tt = still ? 0 : t;
      for (var r = 0; r < 3; r++) {
        var n = (seed * 7 + r + tt) % 9;
        var len = [6, 4, 7, 3, 5, 7, 2, 6, 4][n], ind = n % 3 === 0 ? 1 : 0;
        rect(c, x + 3 + ind, y + 3 + r * 2, Math.min(len, 7 - ind), 1, PAL.leaf);
      }
      if (still || (tt >> 1) % 2 === 0) rect(c, x + 3, y + 9 - 2, 2, 1, PAL.cream);   // cursor
    } else if (mode === "ask") {                   // a question mark, blinking
      if (t < 0 || ((t >> 2) % 2) === 0) blit(c, ["ooo", "..o", ".o.", "...", ".o."], x + 5, y + 3, { o: PAL.cream });
    } else if (mode === "sleep") {                 // dim, one slow dot
      if (t < 0 || (t >> 3) % 2 === 0) px(c, x + 3, y + 7, PAL.grey);
    } else {                                       // off: a faint glare, no power light
      px(c, x + 8, y + 3, PAL.grey); px(c, x + 9, y + 4, PAL.grey);
    }
    px(c, x + 11, y + 9, mode === "off" ? PAL.ink : mode === "sleep" ? PAL.mustard : PAL.leaf);
  }

  function workerChair(c, x, y, id) {              // back of a small chair, 18 x 20, its number on it
    blit(c, [
      "...oooooooooooo...",
      ".ooddddddddddddoo.",
    ], x, y, { o: PAL.ink, d: PAL.woodD });
    box(c, x, y + 2, 18, 18, PAL.woodD);
    rect(c, x + 1, y + 1, 16, 2, PAL.woodD);
    rect(c, x + 3, y + 1, 12, 1, PAL.wood);
    box(c, x + 2, y + 4, 14, 8, PAL.wood);
    digits(c, id, x + 3, y + 5, PAL.cream);
  }

  function workerDesk(c, x, y, w) {                // 46 wide, or narrower on the phone
    w = w || 46;
    box(c, x, y, w, 7, PAL.wood);
    rect(c, x + 1, y + 1, w - 2, 1, PAL.floor);
    box(c, x, y + 6, w, 10, PAL.woodD);
    rect(c, x + 2, y + 15, 3, 3, PAL.ink); rect(c, x + w - 5, y + 15, 3, 3, PAL.ink);
    box(c, x + w - 15, y + 8, 12, 5, PAL.wood); rect(c, x + w - 10, y + 10, 2, 1, PAL.ink);
  }
  function keyboard(c, x, y) {
    box(c, x, y, 14, 4, PAL.creamS);
    for (var i = 2; i < 12; i += 2) px(c, x + i, y + 1, PAL.wood);
    for (var j = 3; j < 11; j += 2) px(c, x + j, y + 2, PAL.wood);
  }
  function mug(c, x, y, col) {
    blit(c, ["oooo.", "occoo", "occ.o", "occoo", "oooo."], x, y, { o: PAL.ink, c: col || PAL.cream });
  }
  function plate(c, x, y, id) {                    // a small name plate standing on the desk
    box(c, x, y, 15, 7, PAL.cream);
    rect(c, x + 1, y + 6, 13, 1, PAL.creamS);
    digits(c, id, x + 2, y + 1, PAL.ink);
  }

  /* ---------- A worker at its desk: 48 x 72 (the floor in front is where it steps out to wave) ---------- */
  // state: working | asleep | waiting | offline ; t: frame counter, or -1 for the still pose
  var WDESK = { w: 48, h: 90 };
  var HOP = [0, -1, -3, -4, -3, -1, 0, 0];
  /* A dust sheet thrown over a monitor nobody has used, 15 x 16 */
  function dustSheet(c, x, y) {
    var body = "occcscccccsccco";
    blit(c, ["....ooooooo....", "..oohhhhhhhoo..", ".ohcccccccccco."]
      .concat([body, body, body, body, body, body, body, body, body, body])
      .concat(["ocscccsccccscco", ".oo.ooo.ooo.oo."]), x, y, { o: PAL.ink, c: PAL.creamS, h: PAL.cream, s: PAL.floorD });
  }
  function cobweb(c, x, y) {                       // a corner web: threads fanning from (x, y) down and right
    var col = PAL.cream;
    [[8, 0], [8, 5], [6, 8], [2, 9]].forEach(function (p) {
      var steps = Math.max(Math.abs(p[0]), Math.abs(p[1]));
      for (var i = 0; i <= steps; i++) px(c, x + Math.round(p[0] * i / steps), y + Math.round(p[1] * i / steps), col);
    });
    [[3, 0], [3, 2], [2, 3], [1, 3]].forEach(function (p) { px(c, x + p[0], y + p[1], col); });
    [[6, 1], [6, 4], [5, 6], [2, 6]].forEach(function (p) { px(c, x + p[0], y + p[1], col); });
  }
  function slip(c, x, y) {                         // a queued job waiting on the desk: a small folded note
    box(c, x, y, 8, 6, PAL.cream);
    rect(c, x + 2, y + 2, 4, 1, PAL.creamS); rect(c, x + 2, y + 3, 3, 1, PAL.creamS);
    px(c, x + 6, y + 1, PAL.red);
  }

  function drawWorkerDesk(c, id, state, t, opt) {
    opt = opt || {};
    var still = t < 0, tt = still ? 0 : t, seed = parseInt(id, 10) || 0;
    var a = AGENTS[id], m = { o: PAL.ink, b: PAL.cream, j: a.color };
    if (!opt.noFloor) floor(c, WDESK.w, WDESK.h);
    var N = !!opt.narrow, dx = N ? -2 : 0, DW = N ? 40 : 46, DXd = N ? 0 : 1, MX = N ? 0 : 2;
    var DY = 30, off = state === "offline";
    // the chair: pushed in under the desk when nobody has ever sat in it
    workerChair(c, 15 + dx, off ? 16 : 8, id);
    if (state === "working") drawWorker(c, id, 13 + dx, 9, { arms: "none", face: "down" });
    workerDesk(c, DXd, DY, DW);
    var mmode = state === "working" ? "work" : state === "waiting" ? "ask" : state === "asleep" ? "sleep" : "off";
    monitor(c, MX, 17, mmode, still ? -1 : tt, seed);
    if (off) {
      dustSheet(c, MX - 1, 15);
      plate(c, N ? 17 : 22, 25, id);
      cobweb(c, 15 + dx + 18, 16);
    } else {
      if (!(N && state === "asleep")) keyboard(c, state === "asleep" ? 30 : 17 + dx, 32);
      mug(c, N ? 34 : 38, 27);
    }
    if (opt.slip && !off) slip(c, N ? 2 : 4, 32);
    if (state === "working") {
      var k = still ? 0 : (tt + seed) % 2;          // one hand taps while the other rests
      blit(c, ["oooo", "obbo", "oooo"], 17 + dx, 30 - (k === 0 ? 1 : 0), m);
      blit(c, ["oooo", "obbo", "oooo"], 27 + dx, 30 - (k === 1 ? 1 : 0), m);
    }
    if (state === "asleep") {
      var br = still ? 0 : ((tt >> 3) % 2);        // slow breathing: the head rises a pixel
      if (opt.dim) {                               // lights off: chair, screen and desk go dim
        c.fillStyle = "rgba(45,42,54,0.36)";
        c.fillRect(15 + dx, 8, 18, 22); c.fillRect(MX, 17, 13, 14); c.fillRect(DXd, 30, DW, 18);
      }
      drawSlump(c, WBODY, 12 + dx, 24 - br, m, 14, 1);
      prop(c, a, 13 + dx, 24 - br);
      face(c, 12 + dx, 24 - br, 22, 4, "closed");
      blit(c, ["oooooooo", "obbbbbbo", "oooooooo"], 6 + dx, 33, m);
      blit(c, ["oooooooo", "obbbbbbo", "oooooooo"], 28 + dx, 33, m);
      if (opt.dim) { c.fillStyle = "rgba(45,42,54,0.16)"; c.fillRect(6 + dx, 19 - br, 30, 20); }
      if (still) zStill(c, N ? 29 : 34, 16); else zMarks(c, N ? 29 : 34, 18, tt);
    }
    if (state === "waiting" && !opt.noStand) drawWaiter(c, id, 12, 66, t);
  }

  /* A waiting agent out on the floor: hopping, waving, a red "!" over its head. (x, y) = top of its head */
  function drawWaiter(c, id, x, y, t) {
    var still = t < 0, tt = still ? 0 : t;
    var hop = still ? 0 : HOP[tt % 8];
    var wv = still ? true : ((tt >> 1) % 2 === 0);
    var w = id === "vesper" ? 26 : 22, h = id === "vesper" ? 26 : 21;
    c.fillStyle = "rgba(59,44,53,0.22)"; c.fillRect(x + 3, y + h, w - 6, 2);   // a shadow that stays put
    if (id === "vesper") {
      drawVesper(c, x, y + hop, { arms: "wave", wave: wv, face: "happy", feet: true });
      bubble(c, x + 7, y - 15 + hop);
    } else {
      drawWorker(c, id, x, y + hop, { arms: "wave", wave: wv, face: "happy", feet: true });
      bubble(c, x + 5, y - 15 + hop);
    }
  }

  /* ---------- Vesper's corner: 72 x 80; rug, big desk, tall buttoned chair, lamp ---------- */
  var VDESK = { w: 72, h: 98 };
  function drawVesperDesk(c, state, t, opt) {
    opt = opt || {};
    var still = t < 0, tt = still ? 0 : t;
    var m = { o: PAL.ink, b: PAL.cream, u: PAL.suit, s: PAL.creamS, c: PAL.cream };
    if (!opt.noFloor) floor(c, VDESK.w, VDESK.h);
    // rug, under everything
    var RH = opt.rugH || 53, RW = opt.rugW || 68;
    box(c, 2, 44, RW, RH, PAL.wine);
    rect(c, 4, 46, RW - 4, 1, PAL.creamS); rect(c, 4, 44 + RH - 3, RW - 4, 1, PAL.creamS);
    rect(c, 4, 46, 1, RH - 4, PAL.creamS); rect(c, RW - 1, 46, 1, RH - 4, PAL.creamS);
    for (var ry = 56; ry < 40 + RH; ry += 6) for (var rx = 9; rx < RW - 4; rx += 6) { px(c, rx + ((ry / 6) % 2 ? 3 : 0), ry, PAL.creamS); }
    // tall chair
    blit(c, [
      "....oooooooooooooooooo....",
      "..oowwwwwwwwwwwwwwwwwwoo..",
    ], 23, 0, { o: PAL.ink, w: PAL.wine });
    box(c, 23, 2, 26, 30, PAL.wine);
    rect(c, 24, 1, 24, 2, PAL.wine);
    for (var by = 5; by < 30; by += 5) for (var bx = 27; bx < 47; bx += 6) px(c, bx + ((by / 5) % 2 ? 3 : 0), by, PAL.ink);
    if (state === "working") drawVesper(c, 23, 8, { arms: "none", face: "down" });
    // desk
    box(c, 2, 31, 68, 8, PAL.wood);
    rect(c, 3, 32, 66, 1, PAL.floor);
    box(c, 2, 38, 68, 11, PAL.woodD);
    box(c, 5, 40, 16, 6, PAL.wood); rect(c, 12, 42, 2, 1, PAL.ink);
    box(c, 51, 40, 16, 6, PAL.wood); rect(c, 58, 42, 2, 1, PAL.ink);
    rect(c, 3, 48, 3, 3, PAL.ink); rect(c, 66, 48, 3, 3, PAL.ink);
    monitor(c, 5, 18, state === "working" ? "work" : state === "waiting" ? "ask" : state === "asleep" ? "sleep" : "off", still ? -1 : tt, 9);
    // a neat stack of papers and a brass lamp
    blit(c, ["oooooooo..", "occcccco..", "ossssssoo.", "occcccccco", "oooooooooo"], 51, 28, { o: PAL.ink, c: PAL.cream, s: PAL.creamS });
    blit(c, [
      "..oooooo",
      ".ommmmmo",
      "ommmmmmmo",
      "ooooooooo",
      "....o....",
      "....o....",
      "....o....",
      "....o....",
      "..ooooo.."
    ], 61, 22, { o: PAL.ink, m: state === "asleep" ? PAL.woodD : PAL.mustard });
    if (state !== "asleep") keyboard(c, 29, 33);
    if (state === "working") {
      var k = still ? 0 : (tt * 5) % 3;
      blit(c, ["ooooo", "ouuuo", "obbbo", ".ooo."], 28, 30 - (k === 1 ? 2 : 0), m);
      blit(c, ["ooooo", "ouuuo", "obbbo", ".ooo."], 39, 30 - (k === 2 ? 2 : 0), m);
    }
    if (state === "asleep") {
      var br = still ? 0 : ((tt >> 3) % 2);
      if (opt.dim) { c.fillStyle = "rgba(45,42,54,0.36)"; c.fillRect(23, 0, 26, 31); c.fillRect(5, 18, 13, 14); c.fillRect(2, 31, 68, 20); }
      drawSlump(c, VBODY, 22, 24 - br, m, 14, 1);
      rect(c, 34, 36 - br, 2, 2, PAL.wine);
      face(c, 22, 24 - br, 26, 4, "closed");
      blit(c, ["oooooooooo", "ouuuuuubbo", "oooooooooo"], 14, 34, m);
      blit(c, ["oooooooooo", "obbuuuuuuo", "oooooooooo"], 46, 34, m);
      if (opt.dim) { c.fillStyle = "rgba(45,42,54,0.16)"; c.fillRect(14, 19 - br, 42, 20); }
      if (still) zStill(c, 50, 16); else zMarks(c, 50, 18, tt);
    }
    if (opt.slip) slip(c, 22, 33);
    if (state === "waiting" && !opt.noStand) drawWaiter(c, "vesper", 23, 69, t);
  }

  /* A character standing on its own, for line-ups */
  function drawStanding(c, id, x, y, kind) {
    if (id === "vesper") drawVesper(c, x, y, { arms: "down", feet: true, face: kind || "open" });
    else drawWorker(c, id, x, y, { arms: "down", feet: true, face: kind || "open" });
  }

  /* ======================= The room's furniture ======================= */
  function disc(c, cx, cy, r, col) {               // a filled pixel circle
    c.fillStyle = col;
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++)
      if (dx * dx + dy * dy <= r * r + r * 0.6) c.fillRect(cx + dx, cy + dy, 1, 1);
  }
  function line(c, x0, y0, x1, y1, col) {          // Bresenham
    c.fillStyle = col;
    var dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, e = dx + dy;
    for (;;) {
      c.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  function hand(c, cx, cy, deg, len, col) {        // deg clockwise from 12 o'clock
    var a = (deg - 90) * Math.PI / 180;
    line(c, cx, cy, Math.round(cx + Math.cos(a) * len), Math.round(cy + Math.sin(a) * len), col);
  }

  /* 5 x 7 numerals for the big count on the tray */
  var BIG = {
    "0": [".ooo.", "o...o", "o..oo", "o.o.o", "oo..o", "o...o", ".ooo."],
    "1": ["..o..", ".oo..", "..o..", "..o..", "..o..", "..o..", ".ooo."],
    "2": [".ooo.", "o...o", "....o", "...o.", "..o..", ".o...", "ooooo"],
    "3": ["ooooo", "...o.", "..o..", "...o.", "....o", "o...o", ".ooo."],
    "4": ["...o.", "..oo.", ".o.o.", "o..o.", "ooooo", "...o.", "...o."],
    "5": ["ooooo", "o....", "oooo.", "....o", "....o", "o...o", ".ooo."]
  };
  function bigNumeral(c, n, x, y, col, k) {       // k = size of each numeral pixel
    var rows = BIG[String(n)] || BIG["5"];
    c.fillStyle = col;
    for (var r = 0; r < 7; r++) for (var q = 0; q < 5; q++) if (rows[r][q] === "o") c.fillRect(x + q * k, y + r * k, k, k);
  }

  function wall(c, x, y, w, h) {
    rect(c, x, y, w, h, PAL.wall);
    for (var i = x + 6; i < x + w; i += 16) rect(c, i, y + 3, 1, h - 9, PAL.wallD);
    rect(c, x, y, w, 2, PAL.wallD);
    rect(c, x, y + h - 5, w, 1, PAL.ink);
    rect(c, x, y + h - 4, w, 1, PAL.wood);
    rect(c, x, y + h - 3, w, 3, PAL.woodD);
  }

  function door(c, x, y) {                         // 22 x 36, with a little arrow sign above
    box(c, x, y, 22, 36, PAL.woodD);
    box(c, x + 2, y + 2, 18, 34, PAL.wood);
    box(c, x + 5, y + 5, 12, 10, PAL.creamS);
    rect(c, x + 10, y + 5, 1, 10, PAL.ink); rect(c, x + 5, y + 9, 12, 1, PAL.ink);
    box(c, x + 5, y + 19, 12, 13, PAL.wood); rect(c, x + 6, y + 20, 10, 1, PAL.floor);
    rect(c, x + 16, y + 18, 2, 2, PAL.mustard); px(c, x + 16, y + 18, PAL.cream);
  }
  function doorSign(c, x, y) {                     // an arrow pointing out
    box(c, x, y, 14, 7, PAL.leaf);
    blit(c, ["..o......", ".oo......", "ooooooooo", ".oo......", "..o......"], x + 3, y + 1, { o: PAL.cream });
  }

  function parcel(c, x, y, kind) {                 // 13 x 10, a taped box with a tag
    box(c, x, y, 13, 10, kind === "retry" ? PAL.creamS : PAL.wood);
    rect(c, x + 1, y + 1, 11, 2, kind === "retry" ? PAL.cream : PAL.floor);
    rect(c, x + 6, y + 1, 1, 8, PAL.wine);
    rect(c, x + 1, y + 4, 11, 1, PAL.wine);
    box(c, x + 8, y + 5, 4, 3, PAL.cream);
  }
  function shelf(c, x, y, w, n, t) {               // a wall shelf; n parcels sit on it, bobbing in turn
    rect(c, x, y + 12, w, 1, PAL.ink);
    rect(c, x, y + 13, w, 2, PAL.wood);
    rect(c, x, y + 15, w, 1, PAL.ink);
    blit(c, ["ooo", ".oo", "..o"], x + 2, y + 16, { o: PAL.ink });
    blit(c, ["ooo", "oo.", "o.."], x + w - 5, y + 16, { o: PAL.ink });
    for (var i = 0; i < n; i++) {
      var b = t >= 0 && ((t >> 2) + i) % 2 === 0 ? 1 : 0;
      parcel(c, x + 2 + i * 14, y + 2 - b, "new");
    }
  }

  function clock(c, cx, cy, r, hh, mm) {
    disc(c, cx, cy, r + 1, PAL.ink);
    disc(c, cx, cy, r, PAL.woodD);
    disc(c, cx, cy, r - 1, PAL.cream);
    for (var k = 0; k < 12; k++) {
      var a = (k * 30 - 90) * Math.PI / 180, rr = r - 2;
      px(c, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), k % 3 === 0 ? PAL.ink : PAL.creamS);
    }
    hand(c, cx, cy, (hh % 12 + mm / 60) * 30, Math.round(r * 0.5), PAL.ink);
    hand(c, cx, cy, mm * 6, r - 3, PAL.ink);
    px(c, cx, cy, PAL.red);
  }

  /* A watch dial. health: ok | late | paused. seed varies the idle sweep */
  function dial(c, cx, cy, r, health, t, seed) {
    var still = t < 0, tt = still ? 0 : t;
    var flash = health === "late" && !still && (tt >> 1) % 2 === 0;
    disc(c, cx, cy, r + 1, PAL.ink);
    disc(c, cx, cy, r, health === "late" ? (flash ? PAL.red : PAL.wine) : PAL.woodD);
    disc(c, cx, cy, r - 1, health === "paused" ? PAL.suit : PAL.cream);
    if (health !== "paused") {
      // a red zone at the right end of the scale
      for (var d = 95; d <= 130; d += 6) {
        var a = (d - 90) * Math.PI / 180;
        px(c, Math.round(cx + Math.cos(a) * (r - 2)), Math.round(cy + Math.sin(a) * (r - 2)), PAL.red);
      }
      for (var d2 = -120; d2 <= 60; d2 += 30) {
        var a2 = (d2 - 90) * Math.PI / 180;
        px(c, Math.round(cx + Math.cos(a2) * (r - 2)), Math.round(cy + Math.sin(a2) * (r - 2)), PAL.creamS);
      }
    }
    var deg;
    if (health === "late") deg = 125 + (still ? 0 : (tt % 2));          // stuck in the red, trembling
    else if (health === "paused") deg = -135;                            // dropped to rest
    else deg = (seed === 1 ? -40 : -70) + (still ? 0 : Math.round(25 * Math.sin((tt + seed * 7) / 5)));
    hand(c, cx, cy, deg, r - 2, health === "paused" ? PAL.grey : PAL.ink);
    px(c, cx, cy, health === "paused" ? PAL.grey : PAL.ink);
    // the lamp under the dial
    var lamp = health === "late" ? (flash || still ? PAL.red : PAL.wine) : health === "paused" ? PAL.suit : PAL.leaf;
    box(c, cx - 2, cy + r + 3, 5, 4, lamp);
    if (health !== "paused" && (health !== "late" || flash || still)) px(c, cx - 1, cy + r + 4, PAL.cream);
  }
  function dialBoard(c, x, y, w, h) {
    box(c, x, y, w, h, PAL.woodD);
    rect(c, x + 1, y + 1, w - 2, 1, PAL.wood);
    px(c, x + 2, y + 3, PAL.mustard); px(c, x + w - 3, y + 3, PAL.mustard);
  }

  function cabinet(c, x, y, done, trouble) {      // 28 x 40, two drawers with coloured tags and counts
    box(c, x, y, 28, 40, PAL.woodD);
    rect(c, x + 1, y + 1, 26, 2, PAL.wood);
    // papers peeking out of the top
    box(c, x + 5, y - 4, 8, 6, PAL.cream); box(c, x + 13, y - 3, 9, 5, PAL.creamS);
    rect(c, x, y, 28, 1, PAL.ink);
    [[y + 5, PAL.leaf, done], [y + 22, PAL.red, trouble]].forEach(function (d) {
      box(c, x + 3, d[0], 22, 14, PAL.wood);
      rect(c, x + 4, d[0] + 1, 20, 1, PAL.floor);
      box(c, x + 8, d[0] + 3, 12, 7, d[1]);
      digits(c, String(d[2]), x + 12, d[0] + 4, PAL.cream);
      rect(c, x + 11, d[0] + 11, 6, 1, PAL.ink);
    });
    rect(c, x + 2, y + 40, 3, 2, PAL.ink); rect(c, x + 23, y + 40, 3, 2, PAL.ink);
  }

  /* The inbox tray: a stack of n slips and a big numeral on a red flag. 44 x 30 */
  function tray(c, x, y, n, t) {
    var still = t < 0, tt = still ? 0 : t;
    // slips
    for (var i = 0; i < n; i++) {
      var off = [0, 2, -1, 1, -2][i % 5], lift = (!still && i === n - 1 && (tt >> 2) % 2 === 0) ? 1 : 0;
      box(c, x + 4 + off, y + 18 - i * 3 - lift, 20, 4, PAL.cream);
      rect(c, x + 7 + off, y + 19 - i * 3 - lift, 10, 1, PAL.creamS);
    }
    // the tray itself
    rect(c, x, y + 21, 28, 1, PAL.ink);
    box(c, x, y + 21, 28, 7, PAL.wood);
    rect(c, x + 1, y + 22, 26, 1, PAL.floor);
    rect(c, x + 2, y + 28, 24, 1, PAL.ink);
    if (n > 0) {
      var bob = (!still && (tt >> 2) % 2 === 0) ? 1 : 0;
      box(c, x + 29, y - 2 - bob, 15, 21, PAL.red);
      rect(c, x + 30, y - 1 - bob, 13, 1, PAL.coral);
      bigNumeral(c, n, x + 32, y + 1 - bob, PAL.cream, 2);
      rect(c, x + 31, y + 19 - bob, 1, 11 + bob, PAL.ink);      // its little post
    }
  }

  /* The service bell on its base: 20 x 14 */
  function bell(c, x, y, t) {
    var still = t < 0, tt = still ? 0 : t;
    var ring = !still && (tt % 24) < 2 ? 1 : 0;      // a small shake now and then
    rect(c, x + 9 + ring, y, 2, 2, PAL.ink);
    blit(c, [
      "....oooooo....",
      "..oommmmmmoo..",
      ".omcmmmmmmmmo.",
      ".omcmmmmmmmmo.",
      "ommmmmmmmmmmmo",
      "oooooooooooooo"
    ], x + 3 + ring, y + 2, { o: PAL.ink, m: PAL.mustard, c: PAL.cream });
    box(c, x, y + 8, 20, 5, PAL.woodD);
    rect(c, x + 1, y + 9, 18, 1, PAL.wood);
  }

  function counter(c, x, y, w, h) {                // the front edge: a low wooden counter
    rect(c, x, y, w, 1, PAL.ink);
    rect(c, x, y + 1, w, 4, PAL.wood);
    rect(c, x, y + 2, w, 1, PAL.floor);
    rect(c, x, y + 5, w, 1, PAL.ink);
    rect(c, x, y + 6, w, h - 6, PAL.woodD);
    for (var i = x + 10; i < x + w - 4; i += 20) rect(c, i, y + 8, 1, h - 10, PAL.ink);
  }

  function plant(c, x, y, t) {                     // 14 x 22
    var sway = t >= 0 && (t >> 3) % 2 === 0 ? 1 : 0;
    blit(c, [
      "....oo....",
      "...olo..oo",
      "oo.oll.olo",
      "olo.olloll",
      "olloolloo.",
      ".olloll...",
      "..ollo....",
      "...lo....."
    ].map(function (r) { return r; }), x + 2 + sway, y, { o: PAL.ink, l: PAL.leaf });
    blit(c, [
      "..oooooooo",
      "..occcccco",
      "...owwwwo.",
      "...owwwwo.",
      "...owwwwo.",
      "....oooo.."
    ], x, y + 8, { o: PAL.ink, c: PAL.coral, w: PAL.wine });
  }

  function picture(c, x, y) {                      // a small framed landscape, 22 x 15
    box(c, x, y, 22, 15, PAL.wood);
    rect(c, x + 2, y + 2, 18, 11, PAL.sky);
    rect(c, x + 2, y + 9, 18, 4, PAL.leaf);
    disc(c, x + 15, y + 5, 1, PAL.cream);
    blit(c, ["...oo....", "..oooo...", ".oooooo.o", "oooooooooo"], x + 3, y + 6, { o: PAL.wallD });
  }

  window.PX = {
    PAL: PAL, AGENTS: AGENTS, WDESK: WDESK, VDESK: VDESK,
    drawWorkerDesk: drawWorkerDesk, drawVesperDesk: drawVesperDesk, drawStanding: drawStanding,
    drawWorker: drawWorker, drawVesper: drawVesper, drawWaiter: drawWaiter, floor: floor,
    disc: disc, wall: wall, door: door, doorSign: doorSign, shelf: shelf, clock: clock, dial: dial, dialBoard: dialBoard,
    cabinet: cabinet, tray: tray, bell: bell, counter: counter, plant: plant, picture: picture, digits: digits, bubble: bubble,
    zMarks: zMarks, monitor: monitor, rect: rect, box: box, blit: blit, px: px
  };
})();
