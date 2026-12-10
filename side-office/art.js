/*
 * Side office: the drawing kit. All artwork here is original, drawn in code for this repository.
 * Every function returns SVG markup as a string.
 *
 * The creature: a soft round body about as wide as it is tall (66 x 70 units), origin at the middle of its base.
 * A worker's desk bay is 150 x 170 units, Vesper's 200 x 170; the floor in a bay is y = 152, the seat y = 112.
 */
(function () {
  var C = {
    ink: "#1a1c1b", wall: "#1e4643", wallDk: "#173836", wallLt: "#24524e", skirting: "#122c2a",
    floor: "#d8b98b", floorDk: "#c7a474", floorLine: "#b89262",
    body: "#fbf3e2", bodyShade: "#eadfc6", paper: "#f1e6cc", cream: "#f6eedb",
    desk: "#b9c7b1", deskDk: "#94a78e", deskTop: "#cfdac7",
    monitor: "#e9dcbd", screen: "#17372d", screenOff: "#0e1f1a", phos: "#bfe8c4",
    lamp: "#f4c542", lampShade: "#2b302e", red: "#e0482a", redDk: "#a8301b",
    cheek: "#f2a196", seat: "#3a3d3a", green: "#7fd38a", greenDk: "#2e6b3a",
    suit: "#25282e", suitLine: "#3b4048", shirt: "#fdfcf6",
    wood: "#9a5f3a", woodDk: "#7a4729", woodTop: "#b5764b", leather: "#5b2f26", leatherDk: "#41201a",
    banker: "#2f7a5a", brass: "#c9a14a", brassDk: "#8f6f2a", glass: "#bfe0dc", parcel: "#c08a52", parcelDk: "#8d5f33",
    metal: "#8fa39a", metalDk: "#5f7169"
  };

  /* The seven workers: colour, a deeper shade, one prop each. */
  var WORKERS = {
    "001": { col: "#2a9d8f", dk: "#1d6f66", prop: "phones" },
    "002": { col: "#d9a521", dk: "#a87b10", prop: "scarf" },
    "003": { col: "#f07a5f", dk: "#c4553d", prop: "glasses" },
    "004": { col: "#6cb4e4", dk: "#3d7fb3", prop: "beanie" },
    "005": { col: "#b49be0", dk: "#8466c2", prop: "bow" },
    "006": { col: "#6fb24a", dk: "#4c8a2c", prop: "visor" },
    "007": { col: "#a3a39d", dk: "#6f6f6a", prop: "cap" }
  };

  var uid = 0;
  function nid(p) { uid += 1; return p + uid; }
  var INK = 'stroke="' + C.ink + '"';

  function limb(x1, y1, x2, y2, w, fill) {
    return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" ' + INK + ' stroke-width="' + (w + 4.4) + '" stroke-linecap="round"/>' +
      '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + fill + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  }
  /* A stubby arm: sleeve-coloured, ending in a round cream mitten. */
  function arm(who, x1, y1, x2, y2, cls) {
    var sl = who === "vesper" ? C.suit : C.body;
    return '<g' + (cls ? ' class="' + cls + '"' : '') + '>' + limb(x1, y1, x2, y2, 9, sl) +
      (who === "vesper" ? '<circle cx="' + x2 + '" cy="' + y2 + '" r="5" fill="' + C.body + '" ' + INK + ' stroke-width="2"/>' : '') + '</g>';
  }

  var BODY = "M-36,-9 C-38,-40 -21,-62 0,-62 C21,-62 38,-40 36,-9 C35,0 19,2.5 0,2.5 C-19,2.5 -35,0 -36,-9Z";

  function face(look, mood) {
    var s = "", fr = look === "front";
    var ex = fr ? [-9, 9] : [4, 20], mx = fr ? 0 : 12;
    var ch = fr ? [[-18, 4], [18, 4]] : [[-4, 4.4], [27, 3]];
    var sq = mood === "asleep" ? 1.5 : 1;
    s += '<ellipse cx="' + ch[0][0] + '" cy="-32" rx="' + ch[0][1] * sq + '" ry="2.5" fill="' + C.cheek + '"/>';
    s += '<ellipse cx="' + ch[1][0] + '" cy="-31" rx="' + ch[1][1] * sq + '" ry="2.3" fill="' + C.cheek + '"/>';
    if (mood === "asleep") {
      s += '<path d="M' + (ex[0] - 3.6) + ',-40 Q' + ex[0] + ',-36.2 ' + (ex[0] + 3.6) + ',-40" fill="none" ' + INK + ' stroke-width="2" stroke-linecap="round"/>';
      s += '<path d="M' + (ex[1] - 3.2) + ',-40 Q' + ex[1] + ',-36.6 ' + (ex[1] + 3.2) + ',-40" fill="none" ' + INK + ' stroke-width="2" stroke-linecap="round"/>';
      s += '<ellipse cx="' + mx + '" cy="-33" rx="1.7" ry="1.4" fill="' + C.ink + '"/>';
      return s;
    }
    s += '<g class="blink"><ellipse cx="' + ex[0] + '" cy="-40" rx="3.2" ry="3.6" fill="' + C.ink + '"/><ellipse cx="' + ex[1] + '" cy="-40" rx="' + (fr ? 3.2 : 2.8) + '" ry="' + (fr ? 3.6 : 3.2) + '" fill="' + C.ink + '"/>' +
      '<circle cx="' + (ex[0] + 1) + '" cy="-41.4" r="1.05" fill="#fff"/><circle cx="' + (ex[1] + 0.9) + '" cy="-41.4" r="0.95" fill="#fff"/></g>';
    if (mood === "call") {
      s += '<path d="M' + (mx - 4.5) + ',-34.5 Q' + mx + ',-25.5 ' + (mx + 4.5) + ',-34.5Z" fill="' + C.ink + '"/>' +
        '<path d="M' + (mx - 2.4) + ',-30 Q' + mx + ',-27.8 ' + (mx + 2.4) + ',-30" fill="' + C.cheek + '"/>';
    } else {
      s += '<path d="M' + (mx - 3.6) + ',-34 Q' + mx + ',-30.2 ' + (mx + 3.6) + ',-34" fill="none" ' + INK + ' stroke-width="1.8" stroke-linecap="round"/>';
    }
    return s;
  }

  /* The jersey carries the last digit, large; the desk plate carries the full number. */
  function digit(num, x, y) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="middle" class="num" font-size="21" fill="' + C.cream + '" ' + INK + ' stroke-width="3" paint-order="stroke" stroke-linejoin="round">' + num.slice(2) + '</text>';
  }

  function outfit(who, look) {
    var cid = nid("cl"), fr = look === "front";
    var s = '<clipPath id="' + cid + '"><path d="' + BODY + '"/></clipPath><g clip-path="url(#' + cid + ')">';
    var cx = fr ? 0 : 9;
    if (who === "vesper") {
      s += '<path d="M-40,-19 Q0,-26 40,-19 L40,8 L-40,8Z" fill="' + C.suit + '"/>';
      s += '<path d="M' + (cx - 8) + ',-24 L' + (cx + 8) + ',-24 L' + cx + ',-5Z" fill="' + C.shirt + '" ' + INK + ' stroke-width="1.2"/>';
      s += '<path d="M' + (cx - 2.3) + ',-23 L' + (cx + 2.3) + ',-23 L' + (cx + 2.9) + ',-11 L' + cx + ',-6.5 L' + (cx - 2.9) + ',-11Z" fill="' + C.ink + '"/>';
      s += '<path d="M' + (cx - 9) + ',-23 L' + (cx - 1.5) + ',-5 M' + (cx + 9) + ',-23 L' + (cx + 1.5) + ',-5" stroke="' + C.suitLine + '" stroke-width="1.6" fill="none"/>';
      s += '<path d="M' + (cx - 23) + ',-14 l7,0 l-1,4 l-5,0Z" fill="' + C.shirt + '"/>';
      s += '<circle cx="' + cx + '" cy="-3" r="1.3" fill="' + C.suitLine + '"/>';
    } else {
      var w = WORKERS[who];
      s += '<path d="M-40,-17 Q0,-26 40,-17 L40,8 L-40,8Z" fill="' + w.col + '"/>';
      s += '<path d="M' + (cx - 7) + ',-22.5 Q' + cx + ',-15 ' + (cx + 7) + ',-22.5" fill="' + C.body + '" ' + INK + ' stroke-width="1.4"/>';
      s += '<path d="M-40,-17 Q0,-26 40,-17" fill="none" ' + INK + ' stroke-width="1.6"/>';
      s += digit(who, fr ? 0 : -8, 1);
    }
    return s + '</g>';
  }

  function prop(who, look) {
    var w = WORKERS[who]; if (!w) return "";
    var fr = look === "front", s = "";
    var o = INK + ' stroke-width="1.8" stroke-linejoin="round"';
    switch (w.prop) {
      case "phones":
        s += '<path d="M-31,-38 C-33,-80 33,-80 31,-38" fill="none" ' + INK + ' stroke-width="5.4" stroke-linecap="round"/>';
        s += '<path d="M-31,-38 C-33,-80 33,-80 31,-38" fill="none" stroke="' + w.dk + '" stroke-width="2.2"/>';
        s += '<rect x="-39" y="-48" width="11" height="18" rx="5" fill="' + w.dk + '" ' + o + '/>';
        s += '<rect x="28" y="-48" width="11" height="18" rx="5" fill="' + w.dk + '" ' + o + '/>';
        break;
      case "scarf":
        s += '<path d="M-33,-27 Q0,-17 33,-27 L33,-18 Q0,-8 -33,-18Z" fill="' + C.cream + '" ' + o + '/>';
        s += '<path d="M-22,-24 L-22,-14 M-9,-22 L-9,-11.5 M9,-22 L9,-11.5 M22,-24 L22,-14" stroke="' + w.dk + '" stroke-width="4"/>';
        s += '<path d="M-26,-17 L-16,-17 L-15,4 L-25,4Z" fill="' + C.cream + '" ' + o + '/>';
        s += '<path d="M-25.6,-9 L-15.5,-9 M-25.3,-2 L-15.2,-2" stroke="' + w.dk + '" stroke-width="3"/>';
        s += '<path d="M-24,4 l0,4 M-20,4 l0,4 M-16,4 l0,4" ' + INK + ' stroke-width="1.3"/>';
        break;
      case "glasses":
        var g = fr ? [-9, 9] : [4, 20];
        s += '<circle cx="' + g[0] + '" cy="-40" r="7" fill="rgba(255,255,255,.3)" ' + INK + ' stroke-width="2.3"/>';
        s += '<circle cx="' + g[1] + '" cy="-40" r="' + (fr ? 7 : 6.2) + '" fill="rgba(255,255,255,.3)" ' + INK + ' stroke-width="2.3"/>';
        s += '<path d="M' + (g[0] + 7) + ',-41 Q' + ((g[0] + g[1]) / 2) + ',-44 ' + (g[1] - (fr ? 7 : 6.2)) + ',-41" fill="none" ' + INK + ' stroke-width="2"/>';
        s += fr ? '<path d="M-16,-41 L-30,-43 M16,-41 L30,-43" ' + INK + ' stroke-width="2"/>' : '<path d="M-3,-41 L-26,-43" ' + INK + ' stroke-width="2"/>';
        break;
      case "beanie":
        s += '<path d="M-27,-53 C-26,-81 26,-81 27,-53Z" fill="' + w.dk + '" ' + o + '/>';
        s += '<path d="M-13,-56 C-12,-70 -5,-75 -2,-76 M3,-56 C3,-68 4,-74 4,-76 M16,-56 C15,-68 10,-74 7,-75" fill="none" ' + INK + ' stroke-width="1" opacity=".45"/>';
        s += '<rect x="-29" y="-58" width="58" height="8.5" rx="4.2" fill="' + w.col + '" ' + o + '/>';
        s += '<circle cx="0" cy="-80" r="6.5" fill="' + C.cream + '" ' + o + '/>';
        break;
      case "bow":
        var bx = fr ? 12 : 13, by = -65;
        s += '<path d="M' + bx + ',' + by + ' L' + (bx - 13) + ',' + (by - 9) + ' L' + (bx - 12) + ',' + (by + 7) + 'Z" fill="' + w.dk + '" ' + o + '/>';
        s += '<path d="M' + bx + ',' + by + ' L' + (bx + 13) + ',' + (by - 9) + ' L' + (bx + 12) + ',' + (by + 7) + 'Z" fill="' + w.dk + '" ' + o + '/>';
        s += '<circle cx="' + bx + '" cy="' + by + '" r="4" fill="' + w.col + '" ' + o + '/>';
        break;
      case "visor":
        s += '<path d="M-31,-49 Q0,-56 31,-49" fill="none" ' + INK + ' stroke-width="5.6"/>';
        s += '<path d="M-31,-49 Q0,-56 31,-49" fill="none" stroke="' + w.dk + '" stroke-width="2.4"/>';
        s += fr ? '<path d="M-25,-51 Q0,-58 25,-51 Q13,-43 0,-43 Q-13,-43 -25,-51Z" fill="' + w.col + '" fill-opacity=".92" ' + o + '/>'
                : '<path d="M4,-53 Q27,-58 43,-46 Q27,-43 8,-46Z" fill="' + w.col + '" fill-opacity=".92" ' + o + '/>';
        break;
      case "cap":
        s += '<path d="M-28,-53 C-28,-76 25,-78 30,-57 Q2,-50 -28,-53Z" fill="' + w.dk + '" ' + o + '/>';
        s += '<path d="M-15,-69 Q2,-74 18,-66" fill="none" ' + INK + ' stroke-width="1" opacity=".45"/><circle cx="0" cy="-71" r="2" fill="' + C.ink + '"/>';
        s += fr ? '<path d="M-22,-54 Q0,-45 22,-54 Q0,-50 -22,-54Z" fill="' + C.ink + '"/>'
                : '<path d="M17,-56 Q35,-58 43,-51 Q31,-49 17,-53Z" fill="' + w.dk + '" ' + o + '/>';
        break;
    }
    return s;
  }

  function core(who, look, mood) {
    var feet = look === "front"
      ? '<ellipse cx="-13" cy="2" rx="9" ry="5" fill="' + C.body + '" ' + INK + ' stroke-width="2.2"/><ellipse cx="13" cy="2" rx="9" ry="5" fill="' + C.body + '" ' + INK + ' stroke-width="2.2"/>'
      : '<ellipse cx="27" cy="1" rx="8" ry="4.8" fill="' + C.bodyShade + '" ' + INK + ' stroke-width="2.2"/><ellipse cx="18" cy="3.5" rx="8.5" ry="5" fill="' + C.body + '" ' + INK + ' stroke-width="2.2"/>';
    return feet + '<path d="' + BODY + '" fill="' + C.body + '" ' + INK + ' stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M-28,-12 C-33,-30 -27,-46 -16,-54" fill="none" stroke="' + C.bodyShade + '" stroke-width="5" stroke-linecap="round" opacity=".85"/>' +
      outfit(who, look) + '<g transform="translate(0,6)">' + face(look, mood) + prop(who, look) + '</g>';
  }

  /* pose: "type" seated at the desk, side-on, face turned to us, mittens on the keys
   *       "sleep" seated, settled forward, face resting on the desk edge (the desk top is 30 units above the seat)
   *       "call" standing on the stool, facing out, both arms up holding a big red slip, bouncing
   *       "stand" facing out, arms down (line-up) */
  function creature(who, pose) {
    var s = "";
    if (pose === "type") {
      s += arm(who, 28, -20, 37, -27, "tap-b");
      s += '<g class="breathe">' + core(who, "side", "") + '</g>';
      s += arm(who, 27, -13, 38, -24, "tap-a");
    } else if (pose === "sleep") {
      /* the round body stays on the stool and settles forward; the desk top (drawn over it by the bay) takes its chin */
      s += '<g class="sleepy"><g transform="rotate(13 32 0) scale(1.08,.86)">' + core(who, "side", "asleep") + '</g></g>';
    } else if (pose === "call") {
      var sl = who === "vesper" ? C.suit : C.body;
      var land = '<path class="land" d="M-30,14 l-9,0 M30,14 l9,0 M-24,19 l-6,3 M24,19 l6,3" ' + INK + ' stroke-width="2.4" stroke-linecap="round"/>';
      s += '<g class="caller' + (who === "vesper" ? " later" : "") + '">' + land + '<g class="bounce">';
      s += '<path d="M-10,0 L-10,9 M10,0 L10,9" ' + INK + ' stroke-width="12" stroke-linecap="round"/><path d="M-10,0 L-10,9 M10,0 L10,9" stroke="' + C.body + '" stroke-width="7.4" stroke-linecap="round"/>';
      s += '<path class="whoosh" d="M-48,-50 q-7,14 0,28 M-56,-44 q-5,9 0,17 M48,-50 q7,14 0,28 M56,-44 q5,9 0,17" fill="none" stroke="' + C.cream + '" stroke-width="2.6" stroke-linecap="round"/>';
      s += '<g class="wave">' + limb(-33, -50, -30, -74, 11, sl) + limb(33, -50, 30, -74, 11, sl) +
        '<g transform="translate(0,-88) rotate(-3)"><rect x="-32" y="-15" width="64" height="30" rx="2" fill="' + C.red + '" ' + INK + ' stroke-width="2.6"/>' +
        '<path d="M-22,-6 L22,-6 M-22,1 L16,1 M-22,8 L8,8" stroke="' + C.cream + '" stroke-width="2.6" stroke-linecap="round"/></g></g>';
      s += '<g transform="translate(0,-8)">' + core(who, "front", "call") + '</g>';
      s += '<g class="wave"><circle cx="-30" cy="-75" r="6.5" fill="' + C.body + '" ' + INK + ' stroke-width="2.2"/><circle cx="30" cy="-75" r="6.5" fill="' + C.body + '" ' + INK + ' stroke-width="2.2"/>' +
        '<path class="flick" d="M-42,-110 l-6,-7 M0,-114 l0,-9 M42,-110 l6,-7 M-48,-90 l-9,0 M48,-90 l9,0" stroke="' + C.red + '" stroke-width="3.2" stroke-linecap="round"/></g>';
      s += '</g></g>';
    } else {
      s += '<g class="breathe">' + core(who, "front", "") + arm(who, -33, -18, -39, -8) + arm(who, 33, -18, 39, -8) + '</g>';
    }
    return s;
  }

  /* ---------- Furniture ---------- */
  function stool(who, x, back) {
    var w = WORKERS[who], s = "";
    s += '<rect x="' + (x - 3) + '" y="118" width="6" height="28" fill="' + C.seat + '" ' + INK + ' stroke-width="1.6"/>';
    s += '<path d="M' + (x - 17) + ',148 L' + (x + 17) + ',148" ' + INK + ' stroke-width="4" stroke-linecap="round"/>';
    s += '<circle cx="' + (x - 16) + '" cy="150.5" r="2.6" fill="' + C.ink + '"/><circle cx="' + (x + 16) + '" cy="150.5" r="2.6" fill="' + C.ink + '"/><circle cx="' + x + '" cy="150.5" r="2.6" fill="' + C.ink + '"/>';
    if (back !== false) {
      s += '<path d="M' + (x - 21) + ',115 L' + (x - 24) + ',90" ' + INK + ' stroke-width="3.5" stroke-linecap="round"/>';
      s += '<rect x="' + (x - 32) + '" y="74" width="14" height="23" rx="4.5" fill="' + w.col + '" ' + INK + ' stroke-width="2"/>';
    }
    s += '<rect x="' + (x - 22) + '" y="111" width="44" height="7.5" rx="3.7" fill="' + C.seat + '" ' + INK + ' stroke-width="2"/>';
    return s;
  }

  function screenLines(x, y, w, h, live) {
    var cid = nid("sc"), s = '<clipPath id="' + cid + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3"/></clipPath>';
    s += '<g clip-path="url(#' + cid + ')"><g class="' + (live ? "scroll" : "") + '">';
    var widths = [0.7, 0.45, 0.85, 0.6, 0.3, 0.75, 0.5, 0.65, 0.4, 0.8, 0.55, 0.35];
    for (var r = 0; r < 2; r++) for (var i = 0; i < widths.length; i++)
      s += '<rect x="' + (x + 3.5) + '" y="' + (y + 4 + (r * 12 + i) * 4) + '" width="' + Math.round((w - 7) * widths[i] * 10) / 10 + '" height="1.8" rx=".9" fill="' + C.phos + '"/>';
    return s + '</g></g>';
  }

  function monitor(x, y, state, k, body) {
    k = k || 1; var mc = body || C.monitor;
    var w = 36 * k, h = 38 * k, s = "", sx = x + 5 * k, sy = y + 5 * k, sw = w - 10 * k, sh = h - 15 * k;
    s += '<rect x="' + (x + 8 * k) + '" y="' + (y + h) + '" width="' + (w - 16 * k) + '" height="3" fill="' + mc + '" ' + INK + ' stroke-width="1.6"/>';
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="' + mc + '" ' + INK + ' stroke-width="2.2"/>';
    s += '<rect x="' + sx + '" y="' + sy + '" width="' + sw + '" height="' + sh + '" rx="3" fill="' + (state === "working" || state === "waiting" ? C.screen : C.screenOff) + '" ' + INK + ' stroke-width="1.6"/>';
    if (state === "working") {
      s += screenLines(sx, sy, sw, sh, true) + '<rect class="cursor" x="' + (sx + 4) + '" y="' + (sy + sh - 6) + '" width="4" height="2.2" fill="' + C.phos + '"/>';
    } else if (state === "waiting") {
      s += screenLines(sx, sy, sw, sh, false) + '<rect class="pulse" x="' + (sx + sw / 2 - 6) + '" y="' + (sy + sh / 2 - 4.5) + '" width="12" height="9" rx="1" fill="' + C.red + '" ' + INK + ' stroke-width="1.2"/>';
    }
    s += '<circle cx="' + (x + w - 7 * k) + '" cy="' + (y + h - 4.5 * k) + '" r="1.5" fill="' + (state === "working" ? C.phos : C.ink) + '"/>';
    return s;
  }

  function dustSheet(x, y) {
    return '<path d="M' + (x - 5) + ',' + (y + 43) + ' C' + (x - 6) + ',' + (y + 20) + ' ' + (x - 2) + ',' + (y - 2) + ' ' + (x + 18) + ',' + (y - 3) +
      ' C' + (x + 38) + ',' + (y - 2) + ' ' + (x + 42) + ',' + (y + 20) + ' ' + (x + 42) + ',' + (y + 43) +
      ' L' + (x + 36) + ',' + (y + 40) + ' L' + (x + 30) + ',' + (y + 44) + ' L' + (x + 22) + ',' + (y + 40) + ' L' + (x + 14) + ',' + (y + 44) + ' L' + (x + 6) + ',' + (y + 40) + 'Z" fill="' + C.paper + '" ' + INK + ' stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M' + (x + 8) + ',' + (y + 4) + ' C' + (x + 6) + ',' + (y + 18) + ' ' + (x + 8) + ',' + (y + 30) + ' ' + (x + 6) + ',' + (y + 40) +
      ' M' + (x + 24) + ',' + (y + 2) + ' C' + (x + 26) + ',' + (y + 16) + ' ' + (x + 22) + ',' + (y + 30) + ' ' + (x + 22) + ',' + (y + 40) + '" fill="none" ' + INK + ' stroke-width="1.2" opacity=".4"/>';
  }

  function lamp(x, deskY, on) {
    var s = "";
    if (on) {
      s += '<polygon class="glow" points="' + (x - 23) + ',' + (deskY - 38) + ' ' + (x - 8) + ',' + (deskY - 34) + ' ' + (x - 2) + ',' + deskY + ' ' + (x - 66) + ',' + deskY + '" fill="' + C.lamp + '" opacity=".22"/>';
      s += '<ellipse cx="' + (x - 34) + '" cy="' + deskY + '" rx="34" ry="3.2" fill="' + C.lamp + '" opacity=".8"/>';
    }
    s += '<path d="M' + x + ',' + (deskY - 1) + ' L' + (x + 4) + ',' + (deskY - 30) + ' L' + (x - 9) + ',' + (deskY - 48) + '" fill="none" ' + INK + ' stroke-width="2.4" stroke-linejoin="round"/>';
    s += '<circle cx="' + (x + 4) + '" cy="' + (deskY - 30) + '" r="2.2" fill="' + C.ink + '"/>';
    s += '<g transform="translate(' + (x - 12) + ',' + (deskY - 44) + ') rotate(28)"><path d="M-5,-7 L5,-7 L12,8 L-12,8Z" fill="' + C.lampShade + '" ' + INK + ' stroke-width="2"/>' +
      '<ellipse cx="0" cy="8" rx="12" ry="2.6" fill="' + (on ? C.lamp : C.ink) + '" ' + INK + ' stroke-width="1.6"/></g>';
    s += '<ellipse cx="' + x + '" cy="' + (deskY - 1.5) + '" rx="7" ry="2.6" fill="' + C.ink + '"/>';
    return s;
  }

  function bankerLamp(x, deskY, on) {
    var s = "";
    if (on) {
      s += '<polygon class="glow" points="' + (x - 14) + ',' + (deskY - 22) + ' ' + (x + 14) + ',' + (deskY - 22) + ' ' + (x + 30) + ',' + deskY + ' ' + (x - 30) + ',' + deskY + '" fill="' + C.lamp + '" opacity=".24"/>';
      s += '<ellipse cx="' + x + '" cy="' + deskY + '" rx="30" ry="3" fill="' + C.lamp + '" opacity=".8"/>';
    }
    s += '<path d="M' + x + ',' + deskY + ' L' + x + ',' + (deskY - 22) + '" stroke="' + C.brass + '" stroke-width="3"/>';
    s += '<path d="M' + (x - 16) + ',' + (deskY - 20) + ' Q' + x + ',' + (deskY - 36) + ' ' + (x + 16) + ',' + (deskY - 20) + 'Z" fill="' + C.banker + '" ' + INK + ' stroke-width="2"/>';
    if (on) s += '<path d="M' + (x - 14) + ',' + (deskY - 20) + ' L' + (x + 14) + ',' + (deskY - 20) + '" stroke="' + C.lamp + '" stroke-width="2"/>';
    s += '<ellipse cx="' + x + '" cy="' + (deskY - 1.5) + '" rx="9" ry="3" fill="' + C.brass + '" ' + INK + ' stroke-width="1.6"/>';
    return s;
  }

  function plate(x, y, label, w, fill) {
    w = w || 28;
    return '<rect x="' + (x - w / 2) + '" y="' + y + '" width="' + w + '" height="14" rx="1.5" fill="' + (fill || C.paper) + '" ' + INK + ' stroke-width="1.6"/>' +
      '<text x="' + x + '" y="' + (y + 11) + '" text-anchor="middle" class="plate" font-size="11" fill="' + C.ink + '">' + label + '</text>';
  }

  function zzz(x, y) {
    var z = function (k, d) {
      var w = 14 * k;
      return '<path class="z z' + d + '" d="M' + x + ',' + y + ' l' + w + ',0 l' + (-w) + ',' + w + ' l' + w + ',0" fill="none" stroke="' + C.cream + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
    };
    return '<g class="zs">' + z(0.8, 1) + z(1.1, 2) + z(1.4, 3) + '</g>';
  }

  /* A plain strip of wall and floor, for the sheet. */
  function room(w) {
    return '<rect x="0" y="-60" width="' + w + '" height="192" fill="' + C.wall + '"/>' +
      '<rect x="0" y="94" width="' + w + '" height="36" fill="' + C.wallDk + '"/>' +
      '<rect x="0" y="92" width="' + w + '" height="3" fill="' + C.skirting + '"/>' +
      '<rect x="0" y="127" width="' + w + '" height="5" fill="' + C.skirting + '"/>' +
      '<rect x="0" y="132" width="' + w + '" height="38" fill="' + C.floor + '"/>' +
      '<path d="M0,146 L' + w + ',146 M0,160 L' + w + ',160" stroke="' + C.floorLine + '" stroke-width="1" opacity=".55"/>';
  }

  /* ---------- A worker's bay, 150 x 170 ----------
   * A desk whose lamp is off is drawn in darker tints, with a pool of shadow on the floor under it. */
  var DIM = { desk: "#7f9179", deskDk: "#667761", deskTop: "#93a48d", monitor: "#a99f86", paper: "#c9bea4" };
  function workerBay(who, state) {
    var s = "", deskY = 86, lit = state === "working" || state === "waiting";
    var D = lit ? { desk: C.desk, deskDk: C.deskDk, deskTop: C.deskTop, monitor: C.monitor, paper: C.paper } : DIM;
    if (!lit) s += '<ellipse cx="88" cy="152" rx="76" ry="7" fill="' + C.ink + '" opacity=".28"/>';
    s += '<rect x="74" y="' + (deskY + 5) + '" width="4.5" height="' + (152 - deskY - 5) + '" fill="' + D.deskDk + '" ' + INK + ' stroke-width="1.8"/>';
    s += '<rect x="114" y="' + (deskY + 4) + '" width="32" height="' + (152 - deskY - 4) + '" fill="' + D.desk + '" ' + INK + ' stroke-width="2"/>';
    s += '<path d="M114,126 L146,126" ' + INK + ' stroke-width="1.6"/><rect x="126" y="136" width="8" height="2.6" rx="1.3" fill="' + C.ink + '"/>';
    s += plate(130, deskY + 12, who, 28, lit ? C.paper : D.paper);
    s += monitor(96, deskY - 41, state === "offline" ? "off" : state, 1, D.monitor);
    if (state === "offline") s += dustSheet(96, deskY - 41);
    else s += '<rect x="74" y="' + (deskY - 3.5) + '" width="20" height="3.5" rx="1" fill="' + D.monitor + '" ' + INK + ' stroke-width="1.5"/>';
    s += lamp(141, deskY, lit);
    var top = '<rect x="68" y="' + deskY + '" width="80" height="6" rx="1.5" fill="' + D.deskTop + '" ' + INK + ' stroke-width="2"/>';
    if (state === "working") s += top + stool(who, 42) + '<g transform="translate(44,112)">' + creature(who, "type") + '</g>';
    else if (state === "asleep") s += stool(who, 42) + '<g transform="translate(44,112)">' + creature(who, "sleep") + '</g>' + top +
      '<ellipse cx="80" cy="' + (deskY - 1) + '" rx="8" ry="4" fill="' + C.body + '" ' + INK + ' stroke-width="2"/>' + zzz(84, 30);
    else if (state === "waiting") s += top + stool(who, 34, false) + '<g transform="translate(34,103)">' + creature(who, "call") + '</g>';
    else s += top + stool(who, 42);
    return s;
  }

  /* ---------- Vesper's bay, 200 x 170: a wooden desk and a leather chair ---------- */
  function vesperBay(state) {
    var s = "", deskY = 77, lit = state !== "asleep", k = 1.15;
    if (!lit) s += '<ellipse cx="110" cy="152" rx="96" ry="7" fill="' + C.ink + '" opacity=".28"/>';
    s += '<rect x="104" y="' + (deskY + 5) + '" width="26" height="' + (152 - deskY - 5) + '" fill="' + C.wood + '" ' + INK + ' stroke-width="2"/>';
    s += '<rect x="162" y="' + (deskY + 5) + '" width="30" height="' + (152 - deskY - 5) + '" fill="' + C.wood + '" ' + INK + ' stroke-width="2"/>';
    s += '<path d="M104,118 L130,118 M162,118 L192,118" ' + INK + ' stroke-width="1.6"/>';
    s += '<circle cx="117" cy="135" r="2" fill="' + C.brass + '" ' + INK + '/><circle cx="177" cy="135" r="2" fill="' + C.brass + '" ' + INK + '/>';
    s += '<rect x="130" y="' + (deskY + 5) + '" width="32" height="16" fill="' + C.woodDk + '" ' + INK + ' stroke-width="1.6"/>';
    s += plate(146, deskY + 6.5, "Vesper", 40);
    s += monitor(126, deskY - 46, lit ? (state === "waiting" ? "waiting" : "working") : "off", 1.12);
    s += '<rect x="102" y="' + (deskY - 3.5) + '" width="22" height="3.5" rx="1" fill="' + C.monitor + '" ' + INK + ' stroke-width="1.5"/>';
    s += bankerLamp(182, deskY, lit);
    var top = '<rect x="96" y="' + deskY + '" width="100" height="7" rx="2" fill="' + C.woodTop + '" ' + INK + ' stroke-width="2.2"/>';
    var cx = 54;
    var chair = '<rect x="' + (cx - 3) + '" y="118" width="6" height="26" fill="' + C.seat + '" ' + INK + ' stroke-width="1.6"/>' +
      '<path d="M' + (cx - 20) + ',148 L' + (cx + 20) + ',148" ' + INK + ' stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="' + (cx - 19) + '" cy="150.5" r="2.8" fill="' + C.ink + '"/><circle cx="' + (cx + 19) + '" cy="150.5" r="2.8" fill="' + C.ink + '"/><circle cx="' + cx + '" cy="150.5" r="2.8" fill="' + C.ink + '"/>';
    var back = '<path d="M' + (cx - 40) + ',116 C' + (cx - 46) + ',80 ' + (cx - 42) + ',44 ' + (cx - 28) + ',40 C' + (cx - 20) + ',40 ' + (cx - 22) + ',80 ' + (cx - 24) + ',116Z" fill="' + C.leather + '" ' + INK + ' stroke-width="2.2"/>' +
      '<path d="M' + (cx - 35) + ',58 L' + (cx - 29) + ',58 M' + (cx - 36) + ',76 L' + (cx - 28) + ',76 M' + (cx - 36) + ',94 L' + (cx - 28) + ',94" stroke="' + C.leatherDk + '" stroke-width="2" stroke-linecap="round"/>';
    var seat = '<rect x="' + (cx - 40) + '" y="110" width="70" height="10" rx="5" fill="' + C.leather + '" ' + INK + ' stroke-width="2.2"/>';
    var g = function (pose, tx, ty) { return '<g transform="translate(' + tx + ',' + ty + ') scale(' + k + ')">' + creature("vesper", pose) + '</g>'; };
    if (state === "working") s += top + chair + back + seat + g("type", cx + 10, 111);
    else if (state === "asleep") s += chair + back + seat + g("sleep", cx + 10, 111) + top + zzz(112, 24);
    else s += top + chair + seat + g("call", cx, 101);
    return s;
  }

  function bay(who, state, bg) {
    var w = who === "vesper" ? 200 : 150;
    return (bg === false ? "" : room(w)) + (who === "vesper" ? vesperBay(state) : workerBay(who, state));
  }

  function portrait(who) {
    return '<g transform="translate(50,112) scale(' + (who === "vesper" ? 1.15 : 1) + ')">' + creature(who, "stand") + '</g>';
  }

  function svg(w, h, inner, attrs) {
    return '<svg xmlns="http://www.w3.org/2000/svg" ' + (/viewBox/.test(attrs || "") ? "" : 'viewBox="0 0 ' + w + ' ' + h + '" ') + (attrs || "") + '>' + inner + '</svg>';
  }

  window.ART = { C: C, WORKERS: WORKERS, creature: creature, bay: bay, portrait: portrait, svg: svg, plate: plate, limb: limb, nid: nid };
})();
