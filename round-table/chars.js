/*
 * Round table: the eight agents seen from directly above, drawn as flat SVG.
 * Original artwork for this repository.
 *
 * RT.seat(agent, state, opts) returns an SVG <g> string for one place at the table:
 * the chair, the creature, its laptop, its place card and whatever its state adds.
 * The seat is drawn in a local frame where the table lies towards -y (up); opts.rot turns the
 * whole place round the table. The creature's face, the slip it waves and the place card are
 * kept upright on screen (it has glanced up at the ceiling), everything else turns with the seat.
 */
(function () {
  var C = {
    floor: "#3a322c", floorLine: "#443a33",
    table: "#dcbf93", tableRim: "#c4a072", tableGrain: "#d3b487",
    ink: "#2a2420", cream: "#f7efdf", creamShade: "#e6d9c1", cheek: "#f1a39a",
    lamp: "#fbe6a2", screen: "#26332f", screenLine: "#f3e2b0",
    signal: "#d93a22",
    shadow: "rgba(25,15,5,0.30)",
    suit: "#2b2830", suitLine: "#46414c", tie: "#16141a", leather: "#5b3a2c", leatherDark: "#432a20"
  };
  var WORKER = {
    "001": { c: "#2a9d8f", d: "#1f7a6f", prop: "headphones", head: ["headphones"] },
    "002": { c: "#d9a521", d: "#ad8317", prop: "beanie", head: ["beanie"] },
    "003": { c: "#f2a2bd", d: "#c97b97", prop: "glasses", head: ["glasses"] },
    "004": { c: "#6cb4e4", d: "#4c8fbd", prop: "pencil", head: ["visor", "pencil"] },
    "005": { c: "#b49ad8", d: "#8f76b5", prop: "mug", head: ["bow"] },
    "006": { c: "#6aaa4b", d: "#4f8737", prop: "scarf", head: ["sprout"] },
    "007": { c: "#9c9a94", d: "#787670", prop: "cap", head: ["cap"] },
    "vesper": { c: "#2b2830", d: "#16141a", prop: "suit", head: [] }
  };

  var uid = 0;
  function rot(x, y, deg) {
    var r = deg * Math.PI / 180;
    return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  }
  function f(n) { return Math.round(n * 100) / 100; }

  /* ---------- pieces in the seat's local frame (table towards -y) ---------- */

  function chair(w, vesper, pos, rotDeg, empty) {
    var t = "translate(" + pos[0] + " " + pos[1] + ") rotate(" + rotDeg + ")" + (vesper ? " scale(1.25)" : "");
    if (vesper) {
      return '<g transform="' + t + '">' +
        '<rect x="-27" y="-15" width="54" height="40" rx="11" fill="' + C.leatherDark + '"/>' +
        '<rect x="-22" y="-12" width="44" height="32" rx="9" fill="' + C.leather + '"/>' +
        /* high back: a broad rounded slab behind the seat, tufted */
        '<path d="M-44 -6 Q-46 18 -38 34 Q0 46 38 34 Q46 18 44 -6 L34 -6 L32 18 L-32 18 L-34 -6Z" fill="' + C.leatherDark + '"/>' +
        '<path d="M-40 -2 Q-41 17 -35 29 Q0 39 35 29 Q41 17 40 -2 L36 -2 L34 20 L-34 20 L-36 -2Z" fill="' + C.leather + '"/>' +
        '<rect x="-34" y="16" width="68" height="22" rx="11" fill="' + C.leatherDark + '"/>' +
        '<rect x="-30" y="19" width="60" height="15" rx="7.5" fill="' + C.leather + '"/>' +
        [-18, -6, 6, 18].map(function (x) { return '<circle cx="' + x + '" cy="26.5" r="1.4" fill="' + C.leatherDark + '"/>'; }).join("") +
        /* arm rests */
        '<rect x="-33" y="-10" width="7" height="30" rx="3.5" fill="' + C.leatherDark + '"/>' +
        '<rect x="26" y="-10" width="7" height="30" rx="3.5" fill="' + C.leatherDark + '"/>' +
        (empty ? '<rect x="-16" y="-6" width="32" height="20" rx="7" fill="' + C.leatherDark + '" opacity=".35"/>' : "") +
        '</g>';
    }
    return '<g transform="' + t + '">' +
      '<rect x="-21" y="-13" width="42" height="34" rx="10" fill="' + w.d + '"/>' +
      '<rect x="-18" y="-10" width="36" height="28" rx="8" fill="' + w.c + '"/>' +
      '<rect x="-23" y="17" width="46" height="10" rx="5" fill="' + w.d + '"/>' +
      (empty ? '<rect x="-12" y="-5" width="24" height="16" rx="6" fill="' + w.d + '" opacity=".35"/>' : "") +
      '</g>';
  }

  function chairShadow(vesper, pos, rotDeg, sh) {
    var t = "translate(" + f(pos[0] + sh[0]) + " " + f(pos[1] + sh[1]) + ") rotate(" + rotDeg + ")" + (vesper ? " scale(1.25)" : "");
    return vesper
      ? '<g transform="' + t + '" fill="' + C.shadow + '"><rect x="-44" y="-15" width="88" height="40" rx="11"/><path d="M-44 -6 Q-46 18 -38 34 Q0 46 38 34 Q46 18 44 -6Z"/></g>'
      : '<g transform="' + t + '" fill="' + C.shadow + '"><rect x="-23" y="-13" width="46" height="40" rx="10"/></g>';
  }

  function screenLines(id, mode) {
    /* screen inner area: x -14..14, y -71..-55 */
    if (mode === "dark") return "";
    if (mode === "cursor") {
      return '<rect x="-11" y="-68" width="10" height="1.6" rx=".8" fill="' + C.screenLine + '" opacity=".45"/>' +
        '<rect x="-11" y="-64.6" width="3" height="2.4" fill="' + C.screenLine + '">' +
        '<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;.5;.5;1" dur="1.1s" repeatCount="indefinite"/></rect>';
    }
    var widths = [18, 11, 22, 14, 7, 20, 16, 9, 21, 12, 17, 8];
    var rows = "";
    for (var k = 0; k < 2; k++) for (var i = 0; i < widths.length; i++) {
      var y = -70 + (k * widths.length + i) * 3;
      var ind = (i % 4 === 1 || i % 4 === 2) ? 3 : 0;
      rows += '<rect x="' + (-12 + ind) + '" y="' + y + '" width="' + Math.min(widths[i], 24 - ind) + '" height="1.5" rx=".75" fill="' + C.screenLine + '" opacity="' + (i % 3 === 0 ? 1 : .7) + '"/>';
    }
    return '<g clip-path="url(#' + id + ')">' +
      '<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -36" dur="4.8s" repeatCount="indefinite"/>' + rows + '</g></g>';
  }

  function laptop(mode, big) {
    /* mode: "on" (typing), "cursor" (paused), "dark" (asleep), "closed" */
    var id = "scr" + (++uid);
    var s = big ? 1.15 : 1;
    var g = '<g transform="translate(0 -38) scale(' + s + ') translate(0 38)">';
    if (mode === "closed") {
      g += '<rect x="-17" y="-66" width="34" height="26" rx="3" fill="' + C.shadow + '" transform="translate(1.5 2)"/>' +
        '<rect x="-17" y="-66" width="34" height="26" rx="3" fill="#8d877f" stroke="' + C.ink + '" stroke-width="1.2"/>' +
        '<rect x="-17" y="-43" width="34" height="3" rx="1.5" fill="#6f6a63"/>' +
        '<circle cx="0" cy="-54" r="2" fill="#a7a199"/>';
      return g + '</g>';
    }
    g += '<clipPath id="' + id + '"><rect x="-14" y="-71" width="28" height="16" rx="1.5"/></clipPath>' +
      /* lid, opened back flat enough to see from above, then the keyboard nearest the creature */
      '<rect x="-17" y="-74" width="34" height="22" rx="3" fill="' + C.ink + '"/>' +
      '<rect x="-14" y="-71" width="28" height="16" rx="1.5" fill="' + C.screen + '"/>' +
      screenLines(id, mode) +
      '<rect x="-17" y="-52" width="34" height="14" rx="2.5" fill="#a39d94" stroke="' + C.ink + '" stroke-width="1.2"/>' +
      '<g fill="#7d776f">' +
      [-48.5, -45.5].map(function (y) { return '<rect x="-13" y="' + y + '" width="26" height="1.6" rx=".8"/>'; }).join("") +
      '<rect x="-6" y="-42.5" width="12" height="2" rx="1"/></g>';
    return g + '</g>';
  }

  function placeCard(w, label, p) {
    var wide = label.length > 3;
    var cw = wide ? 32 : label ? 24 : 16;
    return '<g transform="translate(' + f(p[0]) + ' ' + f(p[1]) + ')">' +
      '<rect x="' + (-cw / 2 + 1.2) + '" y="-4.8" width="' + cw + '" height="11" rx="1.5" fill="' + C.shadow + '"/>' +
      '<rect x="' + (-cw / 2) + '" y="-6" width="' + cw + '" height="11" rx="1.5" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width=".8"/>' +
      '<rect x="' + (-cw / 2) + '" y="-6" width="' + cw + '" height="2.4" rx="1" fill="' + w.c + '"/>' +
      '<text x="0" y="3.4" text-anchor="middle" font-size="' + (wide ? 6.8 : 8) + '" font-weight="800" fill="' + C.ink + '" font-family="DM Sans, system-ui, sans-serif" letter-spacing=".2">' + label + '</text></g>';
  }

  function mug(p, steaming) {
    return '<g transform="translate(' + f(p[0]) + ' ' + f(p[1]) + ')">' +
      '<circle cx="1.3" cy="1.6" r="6.2" fill="' + C.shadow + '"/>' +
      '<rect x="4" y="-2" width="5" height="4" rx="2" fill="none" stroke="' + C.ink + '" stroke-width="1.3"/>' +
      '<circle r="6" fill="' + WORKER["005"].c + '" stroke="' + C.ink + '" stroke-width="1.2"/>' +
      '<circle r="3.8" fill="#5a3a26"/>' +
      (steaming ? '<path d="M-1 -6 q-2 -3 0 -6 q2 -3 0 -6" fill="none" stroke="' + C.cream + '" stroke-width="1.2" stroke-linecap="round" opacity=".8">' +
        '<animate attributeName="opacity" values=".8;.2;.8" dur="2.4s" repeatCount="indefinite"/></path>' : "") +
      '</g>';
  }

  function arm(d, w) {
    w = w || 7;
    return '<path d="' + d + '" fill="none" stroke="' + C.ink + '" stroke-width="' + (w + 2.8) + '" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + C.cream + '" stroke-width="' + w + '" stroke-linecap="round"/>';
  }

  /* ---------- the creature, upright on screen, centred on its own origin ---------- */

  var BODY = "M0,-20 C13,-20 22,-11 22,1 C22,13 13,19 0,19 C-13,19 -22,13 -22,1 C-22,-11 -13,-20 0,-20Z";

  function face(state, blinkBegin, vesper) {
    var ey = vesper ? -6 : -4;
    if (state === "asleep") {
      return '<g stroke="' + C.ink + '" stroke-width="1.5" fill="none" stroke-linecap="round">' +
        '<path d="M-10 ' + (ey - .5) + ' q3 2.6 6 0"/><path d="M4 ' + (ey - .5) + ' q3 2.6 6 0"/></g>' +
        '<ellipse cx="-12.5" cy="' + (ey + 4.5) + '" rx="3.6" ry="2" fill="' + C.cheek + '"/>' +
        '<ellipse cx="12.5" cy="' + (ey + 4.5) + '" rx="3.6" ry="2" fill="' + C.cheek + '"/>' +
        '<ellipse cx="0" cy="' + (ey + 6) + '" rx="1.6" ry="1.9" fill="' + C.ink + '"/>';
    }
    var eye = function (x) {
      return '<ellipse cx="' + x + '" cy="' + ey + '" rx="2.2" ry="2.5" fill="' + C.ink + '">' +
        '<animate attributeName="ry" values="2.5;2.5;.3;2.5;2.5" keyTimes="0;.9;.94;.98;1" dur="4.6s" begin="' + blinkBegin + 's" repeatCount="indefinite"/></ellipse>';
    };
    var mouth = state === "waiting"
      ? '<path d="M-3 ' + (ey + 4) + ' q3 4.4 6 0 z" fill="' + C.ink + '"/>'
      : '<path d="M-3 ' + (ey + 4.2) + ' q3 3 6 0" fill="none" stroke="' + C.ink + '" stroke-width="1.4" stroke-linecap="round"/>';
    return eye(-7) + eye(7) +
      '<ellipse cx="-12.5" cy="' + (ey + 4) + '" rx="3.6" ry="2" fill="' + C.cheek + '"/>' +
      '<ellipse cx="12.5" cy="' + (ey + 4) + '" rx="3.6" ry="2" fill="' + C.cheek + '"/>' + mouth;
  }

  function propOnHead(prop, w) {
    switch (prop) {
      case "headphones":
        return '<path d="M-22 -3 C-22 -28 22 -28 22 -3" fill="none" stroke="' + C.ink + '" stroke-width="3.6"/>' +
          '<rect x="-30" y="-11" width="10" height="17" rx="5" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.5"/>' +
          '<rect x="20" y="-11" width="10" height="17" rx="5" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.5"/>';
      case "beanie":
        return '<path d="M-19.5 -9 C-18 -24 18 -24 19.5 -9 Q0 -12 -19.5 -9Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.4"/>' +
          '<path d="M-19 -9.5 Q0 -13 19 -9.5" fill="none" stroke="' + w.d + '" stroke-width="2.4"/>' +
          '<g stroke="' + w.d + '" stroke-width="1"><path d="M-8 -14 l-1 -6"/><path d="M0 -14.5 v-6"/><path d="M8 -14 l1 -6"/></g>' +
          '<circle cx="0" cy="-26" r="6.6" fill="#f0cf6e" stroke="' + C.ink + '" stroke-width="1.4"/>';
      case "glasses":
        return '<g fill="rgba(255,255,255,.35)" stroke="' + C.ink + '" stroke-width="2.2"><circle cx="-8" cy="-4" r="7"/><circle cx="8" cy="-4" r="7"/></g>' +
          '<g fill="none" stroke="' + C.ink + '" stroke-width="2.2" stroke-linecap="round"><path d="M-1.5 -5 q1.5 -1.6 3 0"/><path d="M-15 -6 l11 -3" transform="translate(-11 0)"/><path d="M15 -6 l-11 -3" transform="translate(11 0)"/></g>';
      case "pencil":
        return '<g transform="translate(15 -13) rotate(-40)">' +
          '<rect x="-12" y="-2.2" width="20" height="4.4" fill="#f4c34b" stroke="' + C.ink + '" stroke-width="1"/>' +
          '<rect x="-15" y="-2.2" width="3.5" height="4.4" rx="1" fill="#ec8f9b" stroke="' + C.ink + '" stroke-width="1"/>' +
          '<path d="M8 -2.2 L13 0 L8 2.2Z" fill="#e8cfa6" stroke="' + C.ink + '" stroke-width="1"/><path d="M11.4 -.7 L13 0 L11.4 .7Z" fill="' + C.ink + '"/></g>';
      case "visor":
        return '<path d="M-20 -8 Q0 -16 20 -8 L22 -12 Q0 -22 -22 -12Z" fill="' + w.d + '" stroke="' + C.ink + '" stroke-width="1.3"/>' +
          '<path d="M-14 -13 Q0 -36 14 -13 Q0 -19 -14 -13Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.5"/>';
      case "bow":
        return '<g transform="translate(13 -17) rotate(18)">' +
          '<path d="M0 0 L-13 -8 Q-16 0 -13 8Z M0 0 L13 -8 Q16 0 13 8Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<circle r="3.6" fill="' + w.d + '" stroke="' + C.ink + '" stroke-width="1.4"/></g>';
      case "sprout":
        return '<path d="M0 -19 Q1 -25 0 -30" fill="none" stroke="' + w.d + '" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M0 -29 Q-12 -38 -16 -28 Q-8 -24 0 -29Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.4"/>' +
          '<path d="M0 -29 Q11 -40 16 -31 Q9 -25 0 -29Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.4"/>';
      case "cap":
        return '<path d="M-17 -10 C-16 -24 16 -24 17 -10 Q0 -13 -17 -10Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.4"/>' +
          '<path d="M6 -12 Q19 -16 22 -8 Q14 -8 6 -9Z" fill="' + w.d + '" stroke="' + C.ink + '" stroke-width="1.3"/>' +
          '<circle cx="0" cy="-20" r="1.6" fill="' + w.d + '"/>';
    }
    return "";
  }

  function creature(o) {
    /* o: { id, w, state, vesper, label, blink } */
    var w = o.w, s = o.state, vesper = o.vesper;
    var clip = "bd" + (++uid);
    var out = '<g>';
    if (s === "asleep") out += '<g><animateTransform attributeName="transform" type="scale" values="1 1;1.035 .965;1 1" dur="3.8s" repeatCount="indefinite"/>';
    else out += '<g><animateTransform attributeName="transform" type="scale" values="1 1;1.012 .988;1 1" dur="3.2s" repeatCount="indefinite"/>';
    out += '<clipPath id="' + clip + '"><path d="' + BODY + '"/></clipPath>';
    /* scarf tail goes under the body */
    if (w.prop === "scarf") {
      out += '<path d="M10 4 L22 20 L16 23 L5 7Z" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.2"/>' +
        '<path d="M22 20 l1.5 2.5 M19.6 21.3 l1.2 2.7 M17.3 22.4 l.9 2.6" stroke="' + w.d + '" stroke-width="1.2"/>';
    }
    out += '<path d="' + BODY + '" fill="' + C.cream + '"/>';
    out += '<g clip-path="url(#' + clip + ')">' +
      '<ellipse cx="0" cy="22" rx="26" ry="9" fill="' + C.creamShade + '"/>';
    if (vesper) {
      out += '<path d="M-26 1 L-6 1 L0 9 L6 1 L26 1 L26 30 L-26 30Z" fill="' + C.suit + '"/>' +
        '<path d="M-6 1 L0 9 L6 1Z" fill="#fbf7ef"/>' +
        '<path d="M-1.8 2.6 L1.8 2.6 L2.6 11 L0 14.5 L-2.6 11Z" fill="' + C.tie + '"/>' +
        '<path d="M-6 1 L-2 12 L-9 19 M6 1 L2 12 L9 19" fill="none" stroke="' + C.suitLine + '" stroke-width="1.2"/>' +
        '<path d="M12 9 h6 l-.6 2.4 h-4.8z" fill="#fbf7ef"/>' +
        '<circle cx="0" cy="17" r="1" fill="' + C.suitLine + '"/>';
    } else if (w.prop === "scarf") {
      out += '<path d="M-26 1 Q0 7 26 1 L26 9 Q0 15 -26 9Z" fill="' + w.c + '"/>' +
        '<path d="M-26 5 Q0 11 26 5" stroke="' + w.d + '" stroke-width="1" fill="none"/>';
    }
    out += '</g>';
    out += '<path d="' + BODY + '" fill="none" stroke="' + C.ink + '" stroke-width="1.7"/>';
    out += face(s, o.blink, vesper);
    if (!vesper) {
      var by = w.prop === "scarf" ? 8 : 5.5;
      out += '<rect x="-13" y="' + by + '" width="26" height="11" rx="3.5" fill="' + w.c + '" stroke="' + C.ink + '" stroke-width="1.1"/>' +
        '<text x="0" y="' + (by + 8.6) + '" text-anchor="middle" font-size="9.2" font-weight="800" fill="' + C.ink + '" font-family="DM Sans, system-ui, sans-serif">' + o.label + '</text>';
    }
    (w.head || []).forEach(function (h) {
      out += (s === "asleep" && h === "glasses") ? '<g transform="translate(0 2) rotate(8)">' + propOnHead(h, w) + '</g>' : propOnHead(h, w);
    });
    out += '</g></g>';
    return out;
  }

  function zs(begin) {
    var out = '<g fill="none" stroke-linecap="round" stroke-linejoin="round">';
    [0, 1.2, 2.4].forEach(function (d, i) {
      var b = (begin + d) + "s", z = 9 + i * 3, zp = "M0 " + -z + " h" + z * .8 + " L0 0 h" + z * .8;
      out += '<g opacity="0"><path d="' + zp + '" stroke="' + C.ink + '" stroke-width="5.4"/><path d="' + zp + '" stroke="' + C.cream + '" stroke-width="2.6"/>' +
        '<animateTransform attributeName="transform" type="translate" values="0 0;11 -14;22 -32" dur="3.6s" begin="' + b + '" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.7;1" dur="3.6s" begin="' + b + '" repeatCount="indefinite"/></g>';
    });
    return out + '</g>';
  }

  function slip(w) {
    /* held over the head with both arms, waved; on screen axes, origin = body centre */
    return '<g><animateTransform attributeName="transform" type="rotate" values="-11 0 4;11 0 4;-11 0 4" dur=".95s" repeatCount="indefinite"/>' +
      /* arms reaching up */
      /* the slip floats just above the stubby hands, nearer the ceiling than anything, so its shadow is long */
      '<rect x="-27" y="-56" width="54" height="32" rx="2.5" fill="' + C.shadow + '" transform="translate(7 10)"/>' +
      '<rect x="-27" y="-56" width="54" height="32" rx="2.5" fill="' + C.signal + '" stroke="' + C.ink + '" stroke-width="1.6"/>' +
      '<path d="M27 -56 l-8 0 l8 8z" fill="#a82a17"/>' +
      '<g fill="' + C.cream + '"><rect x="-19" y="-49" width="26" height="3" rx="1.5"/><rect x="-19" y="-42.5" width="34" height="3" rx="1.5"/><rect x="-19" y="-36" width="18" height="3" rx="1.5"/></g>' +
      arm("M-19 0 L-28 -15", 9.5) + arm("M19 0 L28 -15", 9.5) +
      '</g>';
  }

  function ring(p) {
    var r = '';
    [0, .8].forEach(function (b) {
      r += '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="10" fill="none" stroke="' + C.signal + '" stroke-width="2.4" opacity="0">' +
        '<animate attributeName="r" values="20;44" dur="1.6s" begin="' + b + 's" repeatCount="indefinite"/>' +
        '<animate attributeName="opacity" values=".95;0" dur="1.6s" begin="' + b + 's" repeatCount="indefinite"/></circle>';
    });
    return '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="24" fill="' + C.signal + '" opacity=".14"/>' + r;
  }

  /* ---------- one seat ---------- */
  function seat(agent, state, opts) {
    opts = opts || {};
    var id = agent.id, vesper = id === "vesper";
    var w = WORKER[id];
    var R = opts.rot || 0;
    var sh = rot(3, 4, -R);           /* shadows fall down-right on screen whatever the seat's turn */
    var sc = vesper ? 1.3 : 1;
    var pose = {
      working: { chair: [0, -8], cr: 0, body: [0, -18] },
      asleep: { chair: [0, 9], cr: 0, body: [0, 12] },
      waiting: { chair: [-2, 17], cr: -9, body: [-1, 16] },
      offline: { chair: [7, 21], cr: 17, body: null }
    }[state];
    if (vesper) {
      pose = JSON.parse(JSON.stringify(pose));
      if (state === "waiting") { pose.chair = [0, 12]; pose.cr = 0; pose.body = [0, 8]; }
      else { pose.chair[1] += 4; if (pose.body) pose.body[1] += 4; }
    }
    var blink = opts.blink != null ? opts.blink : (parseInt(id, 10) || 3) * .55;

    var local = '<g transform="rotate(' + R + ')">';
    /* the place on the table */
    if (vesper) {
      local += '<rect x="-46" y="-84" width="92" height="46" rx="6" fill="' + C.tableRim + '" opacity=".55"/>' +
        '<g transform="translate(-36 -70) rotate(-8)"><rect x="0" y="0" width="16" height="21" rx="1.5" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="1"/>' +
        '<g fill="#b9ab93"><rect x="3" y="4" width="10" height="1.2"/><rect x="3" y="7.5" width="8" height="1.2"/><rect x="3" y="11" width="10" height="1.2"/></g></g>' +
        '<rect x="-18" y="-53" width="2.4" height="16" rx="1.2" fill="' + C.ink + '" transform="rotate(28 -17 -45)"/>';
    }
    if (state === "working") {
      local += '<path d="M-14 -55 L14 -55 L28 -30 L-28 -30Z" fill="' + C.lamp + '" opacity=".38"><animate attributeName="opacity" values=".38;.30;.4;.38" dur="2.7s" repeatCount="indefinite"/></path>' +
        '<ellipse cx="0" cy="-60" rx="34" ry="24" fill="' + C.lamp + '" opacity=".45"/>';
    }
    local += laptop(state === "working" ? "on" : state === "waiting" ? "cursor" : state === "asleep" ? "dark" : "closed", vesper);
    if (state === "waiting") local += ring([0, -57 - (vesper ? 4 : 0)]);
    local += chairShadow(vesper, pose.chair, pose.cr, sh) + chair(w, vesper, pose.chair, pose.cr, state === "offline");
    if (state === "working") {
      /* arms on the keyboard, typing */
      [[-1, .0], [1, .15]].forEach(function (a) {
        var x = a[0], y0 = pose.body[1];
        local += '<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -2;0 0" dur=".3s" begin="' + a[1] + 's" repeatCount="indefinite"/>' +
          '<ellipse cx="' + 9.5 * x + '" cy="-45.5" rx="6.6" ry="4.4" fill="' + C.cream + '" stroke="' + C.ink + '" stroke-width="1.4"/>' +
          '<path d="M' + (9.5 * x - 2.5) + ' -47.5 v2.4 M' + (9.5 * x + 2.5) + ' -47.5 v2.4" stroke="' + C.creamShade + '" stroke-width="1.2" stroke-linecap="round"/></g>';
      });
    }
    if (state === "asleep") {
      /* arms hang off the sides of the chair */
      var yb = pose.body[1];
      local += arm("M-16 " + (yb + 3) + " L-22 " + (yb + 11), 9) + arm("M16 " + (yb + 3) + " L22 " + (yb + 11), 9);
    }
    local += '</g>';

    /* upright things: placed by the seat's turn, drawn square to the screen */
    var up = "";
    var cardP = rot(vesper ? 34 : 29, vesper ? -50 : -44, R);
    if (w.prop === "mug") up += mug(rot(-30, -46, R), state === "working");
    up += placeCard(w, vesper ? "Vesper" : (state === "offline" ? id : ""), cardP);
    if (pose.body) {
      var bp = rot(pose.body[0], pose.body[1], R);
      var tilt = state === "asleep" ? -12 : state === "waiting" ? 0 : 0;
      up += '<g transform="translate(' + f(bp[0] + 2.5) + ' ' + f(bp[1] + 3.5) + ') scale(' + sc + ')"><path d="' + BODY + '" fill="' + C.shadow + '"/></g>';
      up += '<g transform="translate(' + f(bp[0]) + ' ' + f(bp[1]) + ') scale(' + sc + ') rotate(' + tilt + ')">' +
        creature({ w: w, state: state, vesper: vesper, label: id, blink: blink }) +
        (state === "waiting" ? slip(w) : "") + '</g>';
      if (state === "asleep") {
        var dc = rot(0, -16, R);
        up += '<ellipse cx="' + f(dc[0]) + '" cy="' + f(dc[1]) + '" rx="58" ry="58" fill="#120d0a" opacity=".26"/>';
        up += '<g transform="translate(' + f(bp[0] + 12 * sc) + ' ' + f(bp[1] - 18 * sc) + ')">' + zs(blink * .3) + '</g>';
      }
    } else if (w.prop === "cap") {
      /* 007's cap waits on its empty seat */
      var cp = rot(pose.chair[0], pose.chair[1] + 2, R);
      up += '<g transform="translate(' + f(cp[0]) + ' ' + f(cp[1] + 12) + ')">' + propOnHead("cap", w) + '</g>';
    }
    return '<g class="seat seat-' + id + ' is-' + state + '">' + local + up + '</g>';
  }

  /* a slice of table and floor for a seat drawn alone (character sheet), table towards rot */
  function tableSlice(R, vesper) {
    var Rt = 330;
    var edge = vesper ? -40 : -36;
    var c = rot(0, edge - Rt, R);
    var sh = rot(0, 0, 0);
    return '<circle cx="' + f(c[0] + 4) + '" cy="' + f(c[1] + 6) + '" r="' + Rt + '" fill="' + C.shadow + '"/>' +
      '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + Rt + '" fill="' + C.tableRim + '"/>' +
      '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + (Rt - 4) + '" fill="' + C.table + '"/>' +
      '<circle cx="' + f(c[0]) + '" cy="' + f(c[1]) + '" r="' + (Rt - 26) + '" fill="none" stroke="' + C.tableGrain + '" stroke-width="1.5"/>';
  }

  function bodyAt(id, state) {
    var b = { working: [0, -18], asleep: [0, 12], waiting: [-1, 16], offline: [7, 21] }[state];
    if (id === "vesper") return state === "waiting" ? [0, 8] : [b[0], b[1] + 4];
    return b;
  }

  window.RT = { C: C, WORKER: WORKER, seat: seat, tableSlice: tableSlice, rot: rot, bodyAt: bodyAt };
})();
