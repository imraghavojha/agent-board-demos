/*
 * Headquarters: the drawing kit. All artwork is original, drawn in code for this repository.
 * Isometric (2:1 dimetric): world x runs down-right, y runs down-left, z runs up.
 * One light, from the upper left: top faces lightest, +y (left) faces mid, +x (right) faces darkest.
 * Exposes window.HQART.
 */
(function () {
  var C = {
    ink: "#2a2b30",
    cream: "#f5ecda", creamShade: "#e3d3b4", creamHi: "#fffaf0", cheek: "#ec9f93",
    oak: "#e6d5b5", wood: "#b98c5d", sage: "#a9b9b2", char: "#34373e",
    signal: "#cf3b22", screen: "#22292b", sheet: "#fbf7ee"
  };

  /* Agents: the colours every variation shares, plus each one's own prop. */
  var AG = {
    vesper: { c: C.char, prop: "suit", s: 1.22 },
    "001": { c: "#2f9c95", prop: "headphones" },
    "002": { c: "#d9a92e", prop: "beanie" },
    "003": { c: "#ee8a6f", prop: "glasses" },
    "004": { c: "#62a9d9", prop: "scarf" },
    "005": { c: "#a58bd2", prop: "bow" },
    "006": { c: "#6aa64e", prop: "cap" },
    "007": { c: "#9d9c97", prop: "satchel" }
  };

  function mix(hex, to, f) {
    var a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    var r = (a >> 16) & 255, g = (a >> 8) & 255, bl = a & 255;
    var r2 = (b >> 16) & 255, g2 = (b >> 8) & 255, b2 = b & 255;
    var o = [r + (r2 - r) * f, g + (g2 - g) * f, bl + (b2 - bl) * f].map(function (n) {
      return ("0" + Math.round(n).toString(16)).slice(-2);
    });
    return "#" + o.join("");
  }
  function shade(h, f) { return mix(h, "#1b1c21", f); }
  function tint(h, f) { return mix(h, "#ffffff", f); }

  var uid = 0, AS = 1;
  function P(x, y, z) { return [x - y, (x + y) / 2 - (z || 0)]; }
  function pts(list) { return list.map(function (p) { return +p[0].toFixed(2) + "," + +p[1].toFixed(2); }).join(" "); }
  function poly(list, fill, extra) { return '<polygon points="' + pts(list) + '" fill="' + fill + '"' + (extra || "") + "/>"; }
  /* A box at (x,y,z) with extent w along x, d along y, h up. */
  function box(x, y, z, w, d, h, c, o) {
    o = o || {};
    var top = o.top || tint(c, 0.16), left = o.left || c, right = o.right || shade(c, 0.2);
    return poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top) +
      poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], left) +
      poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], right);
  }
  /* Local drawing planes: draw flat 2D in (u, v) and it lands on a face. */
  function onRight(x, y, z) { var p = P(x, y, z); return 'transform="matrix(1,-0.5,0,1,' + p[0] + "," + p[1] + ')"'; } /* +x face, u along -y */
  function onLeft(x, y, z) { var p = P(x, y, z); return 'transform="matrix(1,0.5,0,1,' + p[0] + "," + p[1] + ')"'; }  /* +y face, u along +x */
  function onTop(x, y, z) { var p = P(x, y, z); return 'transform="matrix(1,0.5,-1,0.5,' + p[0] + "," + p[1] + ')"'; } /* top, u +x, v +y */
  function at(x, y, z, s) { var p = P(x, y, z); return 'transform="translate(' + p[0] + "," + p[1] + ")" + (s && s !== 1 ? " scale(" + s + ")" : "") + '"'; }

  function num(t, x, y, size, fill, extra) {
    return '<text x="' + x + '" y="' + y + '" font-family="\'Barlow Condensed\',sans-serif" font-weight="700" font-size="' +
      size + '" text-anchor="middle" fill="' + (fill || C.ink) + '"' + (extra || "") + ">" + t + "</text>";
  }

  /* A plate: the number, or for Vesper a small tie */
  function plate(id, w, h) {
    var a = AG[id];
    var s = '<rect width="' + w + '" height="' + h + '" rx="' + (h * 0.12) + '" fill="' + (id === "vesper" ? C.sheet : a.c) + '"/>';
    if (id === "vesper") {
      var cx = w / 2, k = h / 8.6;
      s += '<path d="M' + (cx - 1.4 * k) + "," + (1.2 * k) + " h" + (2.8 * k) + " l" + (-0.5 * k) + "," + (1.4 * k) + " l" + (1.2 * k) + "," + (3.6 * k) +
        " l" + (-1.9 * k) + "," + (1.6 * k) + " l" + (-1.9 * k) + "," + (-1.6 * k) + " l" + (1.2 * k) + "," + (-3.6 * k) + 'Z" fill="' + C.char + '"/>';
      return s;
    }
    return s + num(id, w / 2, h * 0.83, h * 0.97);
  }

  /* ---------- The creature ----------
   * One body plan: head and body one soft shape, stubby arms, two nubs of feet, dot eyes, tiny mouth, cheeks.
   * Local units, origin at the feet, up is -y. About 36 tall, 30 wide.
   * pose: "front" (idle), "wave" (front, slip held up), "back" (seated, typing, seen from behind), "bed" (lying, eyes shut)
   */
  var BODY = "M-12,-1C-15,-3-15.6,-14-14.6,-21C-13.6,-31-7,-36,0,-36C7,-36,13.6,-31,14.6,-21C15.6,-14,15,-3,12,-1Q0,1-12,-1Z";
  var OUT = "M-16,-16.2C-16,-9-15,-3-12,-1Q0,1,12,-1C15,-3,16,-9,16,-16.2Q0,-12.4-16,-16.2Z";

  function creature(id, pose, o) {
    o = o || {};
    var a = AG[id], col = a.c, dk = shade(col, 0.22), fx = o.fx || 0;
    var front = pose !== "back", cid = "hqc" + (++uid);
    var s = "";
    /* behind the body */
    if (a.prop === "scarf" && pose === "back") s += scarfTail(-6, -14, true);
    if (pose !== "back" && pose !== "bed") {
      s += '<ellipse cx="-6.5" cy="-0.6" rx="4.8" ry="2.4" fill="' + shade(col, 0.35) + '"/>' +
        '<ellipse cx="6.5" cy="-0.6" rx="4.8" ry="2.4" fill="' + shade(col, 0.35) + '"/>';
    }
    /* arms at the sides (behind the body edge, so they read as stubs) */
    if (pose === "front" || pose === "wave") {
      s += arm(-15.2, -10, 22, dk);
      if (pose === "front") s += arm(15.2, -10, -22, dk);
    }
    if (pose === "back") {
      s += '<g class="hq-tapL">' + arm(-15.4, -11, 34, dk) + "</g>" +
        '<g class="hq-tapR">' + arm(15.4, -11, -34, dk) + "</g>";
    }
    /* the body, its shading, its clothes */
    s += '<clipPath id="' + cid + '"><path d="' + BODY + '"/></clipPath>';
    s += '<path d="' + BODY + '" fill="' + C.cream + '"/>';
    s += '<g clip-path="url(#' + cid + ')">' +
      '<ellipse cx="' + (16 + fx * 0.3) + '" cy="-16" rx="7" ry="26" fill="' + C.creamShade + '"/>';
    if (pose !== "bed") {
      s += '<path d="' + OUT + '" fill="' + col + '"/>' +
        '<ellipse cx="17" cy="-6" rx="6" ry="14" fill="' + dk + '" opacity=".55"/>';
      if (a.prop === "suit") s += suit(pose, fx);
    }
    s += "</g>";
    s += '<ellipse cx="' + (-5.5 + fx * 0.4) + '" cy="-30.5" rx="4.6" ry="2.4" fill="' + C.creamHi + '" opacity=".9"/>';
    /* the number, worn on the chest and on the back */
    if (id !== "vesper" && pose !== "bed") {
      s += num(id, front ? fx * 0.45 : 0, front ? -3.4 : -3.2, front ? 10.5 : 11.5, C.ink, ' letter-spacing="-0.2"');
    }
    /* face */
    if (front) s += face(fx, pose === "bed");
    else s += '<g class="hq-blink" style="transform-origin:0 -24px"><ellipse cx="-8.4" cy="-24.4" rx="1.6" ry="1.9" fill="' + C.ink + '"/></g>' +
      '<ellipse cx="-10.6" cy="-20.2" rx="2.1" ry="1.4" fill="' + C.cheek + '"/>' +
      '<path d="M-12.6,-21.4 q.9,1 2,.5" stroke="' + C.ink + '" stroke-width=".9" fill="none" stroke-linecap="round"/>';
    /* props over the body */
    s += prop(a.prop, pose, fx, col);
    /* the raised arm with its slip */
    if (pose === "wave") {
      s += '<g class="hq-wave" style="transform-origin:13px -13px">' +
        '<path d="M12.5,-13 Q17.5,-18 19,-26" stroke="' + dk + '" stroke-width="6.2" stroke-linecap="round" fill="none"/>' +
        '<g transform="rotate(10 20 -34)">' +
        '<rect x="14" y="-45" width="12.5" height="14" rx="1.2" fill="' + C.signal + '"/>' +
        '<rect x="16.2" y="-42" width="8" height="1.6" rx=".8" fill="' + C.sheet + '"/>' +
        '<rect x="16.2" y="-38.8" width="6" height="1.6" rx=".8" fill="' + C.sheet + '"/>' +
        '<rect x="16.2" y="-35.6" width="7" height="1.6" rx=".8" fill="' + C.sheet + '"/>' +
        "</g>" +
        '<circle cx="19.4" cy="-28" r="2.9" fill="' + C.cream + '"/>' +
        "</g>";
    }
    var sc = a.s || 1;
    var cls = pose === "wave" ? "hq-bounce" : pose === "front" ? "hq-breathe" : pose === "back" ? "hq-sway" : "";
    return '<g data-agent="' + id + '"' + (sc !== 1 ? ' transform="scale(' + sc + ')"' : "") + '><g class="hq-agent ' + cls + '">' + s + "</g></g>";
  }

  function arm(x, y, rot, fill) {
    var hx = x + (x < 0 ? -1.5 : 1.5);
    return '<g transform="rotate(' + rot + " " + x + " " + (y - 3) + ')"><ellipse cx="' + x + '" cy="' + y + '" rx="3.3" ry="5.6" fill="' + fill + '"/>' +
      '<circle cx="' + x + '" cy="' + (y + 5) + '" r="2.5" fill="' + C.cream + '"/></g>';
  }

  function face(fx, shut) {
    var s = '<g class="' + (shut ? "" : "hq-blink") + '" style="transform-origin:0 -24px">';
    if (shut) {
      s += '<path d="M' + (fx - 7.2) + ",-24 q2,1.6 4,0 M" + (fx + 3.2) + ',-24 q2,1.6 4,0" stroke="' + C.ink + '" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    } else {
      s += '<circle cx="' + (fx - 5) + '" cy="-24" r="1.8" fill="' + C.ink + '"/><circle cx="' + (fx + 5) + '" cy="-24" r="1.8" fill="' + C.ink + '"/>';
    }
    s += "</g>";
    s += '<ellipse cx="' + (fx - 8.6) + '" cy="-20.4" rx="2.5" ry="1.4" fill="' + C.cheek + '"/>' +
      '<ellipse cx="' + (fx + 8.6) + '" cy="-20.4" rx="2.5" ry="1.4" fill="' + C.cheek + '"/>';
    s += shut ? '<path d="M' + (fx - 1.2) + ',-19.6 q1.2,.8 2.4,0" stroke="' + C.ink + '" stroke-width="1" fill="none" stroke-linecap="round"/>'
      : '<path d="M' + (fx - 2) + ",-20.6 Q" + fx + ",-18.6 " + (fx + 2) + ',-20.6" stroke="' + C.ink + '" stroke-width="1.1" fill="none" stroke-linecap="round"/>';
    return s;
  }

  function suit(pose, fx) {
    var lap = tint(C.char, 0.14);
    if (pose === "back") {
      return '<path d="M-16,-16 L-8.6,-15.6 L-12.6,-8.6 L-16,-10Z" fill="' + C.sheet + '"/>' +
        '<path d="M-13.4,-15.4 l2.4,.1 l-.5,6.4 l-1.5,1.4 l-.9,-1.6Z" fill="#151619"/>' +
        '<path d="M-8.6,-15.6 L-12.6,-8.6 L-9.4,-6" stroke="' + tint(C.char, 0.25) + '" stroke-width="1.2" fill="none"/>' +
        '<path d="M-9,-15.4 Q0,-13.4 9,-15.4 L8,-13.6 Q0,-11.8 -8,-13.6Z" fill="' + C.sheet + '"/>' +
        '<path d="M0,-12.6 V0" stroke="' + shade(C.char, 0.35) + '" stroke-width=".9"/>';
    }
    var x = fx * 0.45;
    return '<path d="M' + (x - 5.5) + ",-15.2 L" + (x + 5.5) + ",-15.2 L" + x + ',-5.5Z" fill="' + C.sheet + '"/>' +
      '<path d="M' + (x - 5.5) + ",-15.2 L" + (x - 1.4) + ",-6 L" + (x - 6.8) + ',-9.5Z" fill="' + lap + '"/>' +
      '<path d="M' + (x + 5.5) + ",-15.2 L" + (x + 1.4) + ",-6 L" + (x + 6.8) + ',-9.5Z" fill="' + lap + '"/>' +
      '<path d="M' + (x - 1.4) + ',-14.6 h2.8 l-.5,1.8 l1.1,6.4 l-1.6,2 l-1.6,-2 l1.1,-6.4Z" fill="#151619"/>' +
      '<rect x="' + (x + 7.4) + '" y="-10.4" width="3.6" height="1.6" fill="' + C.sheet + '"/>' +
      '<circle cx="' + x + '" cy="-3.4" r=".75" fill="' + shade(C.char, 0.5) + '"/>';
  }

  function scarfTail(x, y, back) {
    var sc = "#2f5f8c";
    return '<g><rect x="' + x + '" y="' + y + '" width="5.2" height="12" rx="1" fill="' + sc + '" transform="rotate(' + (back ? 8 : -10) + " " + x + " " + y + ')"/>' +
      '<rect x="' + x + '" y="' + (y + 4) + '" width="5.2" height="1.6" fill="' + C.sheet + '" transform="rotate(' + (back ? 8 : -10) + " " + x + " " + y + ')"/>' +
      '<rect x="' + x + '" y="' + (y + 7.6) + '" width="5.2" height="1.6" fill="' + C.sheet + '" transform="rotate(' + (back ? 8 : -10) + " " + x + " " + y + ')"/></g>';
  }

  function prop(kind, pose, fx, col) {
    var I = C.ink, back = pose === "back", s = "";
    switch (kind) {
      case "headphones":
        s += '<path d="M-14.6,-22 C-15.5,-40 15.5,-40 14.6,-22" stroke="' + I + '" stroke-width="2.4" fill="none"/>' +
          '<rect x="-18.2" y="-27.5" width="6" height="10" rx="2.6" fill="' + I + '"/>' +
          '<rect x="12.2" y="-27.5" width="6" height="10" rx="2.6" fill="' + I + '"/>' +
          '<rect x="-17" y="-26" width="2" height="7" rx="1" fill="' + tint(col, 0.2) + '"/>' +
          '<rect x="15" y="-26" width="2" height="7" rx="1" fill="' + tint(col, 0.2) + '"/>';
        break;
      case "beanie":
        var bc = shade(col, 0.3);
        s += '<path d="M-14.2,-25.5 C-13.8,-34 -7.4,-38.2 0,-38.2 C7.4,-38.2 13.8,-34 14.2,-25.5 Q0,-28.6 -14.2,-25.5Z" fill="' + bc + '"/>' +
          '<path d="M-14.6,-26.8 Q0,-30.2 14.6,-26.8 L14.8,-23.2 Q0,-26.4 -14.8,-23.2Z" fill="' + shade(col, 0.45) + '"/>' +
          '<path d="M-7,-29 V-35 M-2.4,-29.6 V-37.6 M2.4,-29.6 V-37.6 M7,-29 V-35" stroke="' + shade(col, 0.45) + '" stroke-width=".8"/>' +
          '<circle cx="1" cy="-39.6" r="3.4" fill="' + C.sheet + '"/>';
        break;
      case "glasses":
        if (pose === "bed") break;
        if (!back) {
          s += '<circle cx="' + (fx - 5.4) + '" cy="-24" r="4.3" fill="' + C.sheet + '" fill-opacity=".35" stroke="' + I + '" stroke-width="1.3"/>' +
            '<circle cx="' + (fx + 5.4) + '" cy="-24" r="4.3" fill="' + C.sheet + '" fill-opacity=".35" stroke="' + I + '" stroke-width="1.3"/>' +
            '<path d="M' + (fx - 1.2) + ',-24.6 q1.2,-1 2.4,0" stroke="' + I + '" stroke-width="1.1" fill="none"/>';
        } else {
          s += '<path d="M-5,-24.6 Q4,-21.4 14.4,-24" stroke="' + I + '" stroke-width="1" fill="none"/>' +
            '<circle cx="-8.6" cy="-24.4" r="3.6" fill="' + C.sheet + '" fill-opacity=".3" stroke="' + I + '" stroke-width="1.3"/>';
        }
        break;
      case "scarf":
        s += '<path d="M-15.6,-18.4 Q0,-12.4 15.6,-18.4 L16,-13.6 Q0,-7.8 -16,-13.6Z" fill="#2f5f8c"/>' +
          '<path d="M-6,-12.6 l.4,4.6 M0,-11.2 v4.4 M6,-12.6 l-.4,4.6" stroke="' + C.sheet + '" stroke-width="0" />';
        if (!back) s += scarfTail(fx * 0.4 - 15, -14.5, false);
        break;
      case "bow":
        var w = shade(col, 0.35);
        s += '<g transform="translate(' + (back ? -7 : 7) + ',-34) rotate(' + (back ? -18 : 18) + ')">' +
          '<path d="M0,0 L-7,-4.4 L-7,4.4Z M0,0 L7,-4.4 L7,4.4Z" fill="' + w + '" stroke="' + w + '" stroke-width="1.6" stroke-linejoin="round"/>' +
          '<circle r="2.2" fill="' + shade(col, 0.5) + '"/></g>';
        break;
      case "cap":
        var cc = shade(col, 0.28);
        s += '<path d="M-13.8,-27 C-13.4,-35 -7.2,-38.4 0,-38.4 C7.2,-38.4 13.4,-35 13.8,-27 Q0,-30 -13.8,-27Z" fill="' + cc + '"/>' +
          '<circle cx="0" cy="-38.2" r="1.4" fill="' + shade(col, 0.5) + '"/>';
        if (!back) s += '<path d="M' + (fx - 11) + ",-27.6 Q" + (fx + 2) + ",-31 " + (fx + 15) + ",-27.6 Q" + (fx + 2) + ",-23.6 " + (fx - 11) + ',-27.6Z" fill="' + shade(col, 0.42) + '"/>';
        else s += '<path d="M-4,-29.2 Q0,-33.4 4,-29.2Z" fill="' + C.cream + '"/>' +
          '<path d="M-7,-28.6 Q-15,-30.8 -21.5,-27.6 Q-15.5,-24.8 -7,-26.4Z" fill="' + shade(col, 0.42) + '"/>';
        break;
      case "satchel":
        if (!back) s += '<path d="M-12,-16.5 L10,-3" stroke="' + shade(col, 0.45) + '" stroke-width="2.2"/>' +
          '<rect x="7" y="-7" width="9" height="7" rx="1.4" fill="' + shade(col, 0.45) + '"/>';
        break;
    }
    return s;
  }

  /* z marks drifting up from a sleeper */
  function zs(x, y) {
    var s = "";
    [0, 1, 2].forEach(function (i) {
      var sz = 3.6 + i * 0.8;
      s += '<path class="hq-z" style="animation-delay:' + (-i * 1.2) + 's" transform="translate(' + (x + i * 5) + "," + (y - i * 7) + ')" d="M0,0 h' + sz + " l-" + sz + "," + sz + " h" + sz + '" stroke="' + C.ink + '" stroke-width="1.3" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
    });
    return s;
  }

  /* a small clock face, hands at hh:mm */
  function clockFace(cx, cy, r, hh, mm, o) {
    o = o || {};
    var ha = ((hh % 12) + mm / 60) * 30 - 90, ma = mm * 6 - 90, rad = Math.PI / 180;
    var s = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + C.sheet + '" stroke="' + (o.rim || C.ink) + '" stroke-width="' + (r * 0.18) + '"/>';
    for (var i = 0; i < 12; i += 3) {
      var a = i * 30 * rad;
      s += '<circle cx="' + (cx + Math.cos(a) * r * 0.72).toFixed(2) + '" cy="' + (cy + Math.sin(a) * r * 0.72).toFixed(2) + '" r="' + (r * 0.07) + '" fill="' + C.ink + '"/>';
    }
    s += '<path d="M' + cx + "," + cy + " L" + (cx + Math.cos(ha * rad) * r * 0.48).toFixed(2) + "," + (cy + Math.sin(ha * rad) * r * 0.48).toFixed(2) +
      " M" + cx + "," + cy + " L" + (cx + Math.cos(ma * rad) * r * 0.74).toFixed(2) + "," + (cy + Math.sin(ma * rad) * r * 0.74).toFixed(2) +
      '" stroke="' + C.ink + '" stroke-width="' + (r * 0.13) + '" stroke-linecap="round"/>';
    return s;
  }

  /* ---------- Scenes, in world units (1 unit = 1 px at room size) ---------- */
  function floor(x0, y0, x1, y1, c, step) {
    var s = poly([P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], c);
    var line = shade(c, 0.06);
    for (var x = x0 + step; x < x1; x += step) s += '<path d="M' + P(x, y0) + "L" + P(x, y1) + '" stroke="' + line + '" stroke-width=".6"/>';
    for (var y = y0 + step; y < y1; y += step) s += '<path d="M' + P(x0, y) + "L" + P(x1, y) + '" stroke="' + line + '" stroke-width=".6"/>';
    return s;
  }

  /* The work desk. Desk runs along y; the screen faces +x, toward the seat and toward us. */
  function desk(id, o) {
    o = o || {};
    var a = AG[id], wood = C.wood, s = "";
    var empty = !!o.empty, away = !!o.away, dark = empty || away;
    s += box(1, 1, 0, 2, 2, 16, shade(wood, 0.15));
    s += box(15, 1, 0, 2, 2, 16, shade(wood, 0.15));
    s += box(1, 23, 0, 16, 11, 16, wood);                         /* drawer pedestal */
    /* number plate on the pedestal front, in the agent's colour */
    s += '<g ' + onRight(17, 32.6, 13) + ">" + plate(id, 8.2, 6.4) + "</g>";
    s += '<path d="M' + P(17, 34, 4.5) + "L" + P(17, 23, 4.5) + '" stroke="' + shade(wood, 0.35) + '" stroke-width=".7"/>';
    s += box(0, 0, 16, 18, 34, 2, wood, { top: tint(wood, 0.3) });  /* top */
    /* keyboard */
    s += box(9, 10, 18, 5, 13, 0.9, C.sheet, { top: C.sheet, right: C.creamShade });
    /* monitor */
    s += box(2.6, 15.8, 18, 2, 2.4, 3, C.char);
    s += box(1.6, 8, 21, 3, 18, 13, C.char, { top: tint(C.char, 0.2) });
    if (empty) return wrappedRest(id, o, s);
    var sid = "hqs" + (++uid);
    s += '<g ' + onRight(4.6, 25, 33) + ">" +
      '<clipPath id="' + sid + '"><rect x="1" y="1" width="16" height="11" rx=".6"/></clipPath>' +
      '<rect x="1" y="1" width="16" height="11" rx=".6" fill="' + C.screen + '"/>';
    if (!dark) {
      var lines = "", ws = [9, 12, 6, 11, 8, 13, 5, 10, 7, 12, 9, 4];
      for (var k = 0; k < 2; k++) for (var i = 0; i < ws.length; i++) {
        var y = 2.3 + (k * ws.length + i) * 1.9;
        lines += '<rect x="' + (2.4 + (i % 3 === 1 ? 1.6 : 0)) + '" y="' + y.toFixed(1) + '" width="' + (ws[i] * (i % 3 === 1 ? 0.8 : 1)) + '" height="1" rx=".5" fill="' + (i === 5 ? a.c : C.sheet) + '" opacity="' + (i === 5 ? 1 : 0.75) + '"/>';
      }
      s += '<g clip-path="url(#' + sid + ')"><g class="hq-scroll">' + lines + "</g>" +
        '<rect class="hq-caret" x="2.4" y="9.8" width="2.2" height="1.2" fill="' + C.sheet + '"/></g>';
    } else {  /* dimmed, not dark: its work is still on the screen */
      var dl = "", dw = [9, 12, 6, 11, 8];
      for (var j = 0; j < dw.length; j++) dl += '<rect x="2.4" y="' + (2.4 + j * 1.9).toFixed(1) + '" width="' + dw[j] + '" height="1" rx=".5" fill="' + (j === 3 ? a.c : C.sheet) + '" opacity=".35"/>';
      s += '<rect x="1" y="1" width="16" height="11" rx=".6" fill="#3f5552"/>' + dl;
    }
    s += "</g>";
    if (away) {  /* a lived-in desk: a standby light, a mug, a sheet of notes */
      var lp = P(4.7, 9.5, 22);
      s += '<circle class="hq-standby" cx="' + lp[0] + '" cy="' + lp[1] + '" r="1" fill="' + a.c + '"/>';
      if (!o.file) s += box(11, 27, 18, 3.4, 3.4, 4, a.c);
      s += '<g ' + onTop(6, 1.5, 18.05) + '><rect width="9" height="6" fill="' + C.sheet + '" transform="rotate(-8)"/></g>';
    }
    if (o.file) s += file(5.5, 25, 18);
    /* the seat */
    var sx = o.chairX || 27, sy = 17;
    if (away) { sx = 32; sy = 21; }
    s += box(sx - 0.8, sy - 0.8, 0, 1.6, 1.6, 7, shade(C.char, 0.1));
    s += box(sx - 5, sy - 5, 7, 10, 10, 2.4, C.char, { top: tint(C.char, 0.22) });
    if (dark) {
      s += box(sx + 3, sy - 5, 9.4, 2, 10, 9, C.char, { top: tint(C.char, 0.22) }); /* chair back */
      /* its jacket, hung on the chair back */
      var jc = shade(a.c, 0.08);
      s += box(sx + 2.6, sy - 5.6, 9.8, 2.9, 11.2, 8.8, jc, { top: tint(jc, 0.15) });
      s += box(sx + 2.8, sy - 6.9, 3.4, 2.5, 1.8, 9.6, shade(jc, 0.12));
      s += box(sx + 2.8, sy + 5.1, 3.4, 2.5, 1.8, 9.6, shade(jc, 0.12));
      s += box(sx + 2.4, sy - 3, 17.6, 3.3, 6, 1.2, shade(jc, 0.25));
    } else {
      s += "<g " + at(sx, sy, 9.4, AS) + ">" + (o.hit ? '<g data-hit="' + o.hit + '">' : "<g>") + creature(id, "back") + "</g></g>";
    }
    return s;
  }

  /* A folder of work waiting on a desk */
  function file(x, y, z) {
    return box(x, y, z, 8, 9, 1.8, "#c9a27a", { top: "#d8b88f" }) +
      '<g ' + onTop(x + 1, y + 1.2, z + 1.85) + '><rect width="6" height="6.6" fill="' + C.sheet + '"/><path d="M1,1.6 h4 M1,3.2 h3.4 M1,4.8 h4" stroke="' + C.ink + '" stroke-width=".5"/></g>' +
      box(x + 7.4, y + 2, z, 1, 3.4, 2.6, C.signal);
  }
  /* A desk set up for an agent that has never connected: everything still wrapped. */
  function wrappedRest(id, o, s) {
    var CR = "#ece3cf", KR = "#c9a27a";
    /* the dust sheet over the monitor, falling onto the desk */
    s += box(1.1, 7.2, 20.6, 4.2, 19.6, 13.8, CR, { top: "#f6efe0", left: tint(CR, 0.2), right: "#d9ceb6" });
    s += box(0.6, 6.4, 18, 6, 21.2, 3, CR, { top: "#f6efe0", left: tint(CR, 0.2), right: "#d9ceb6" });
    s += '<g ' + onRight(5.3, 26.8, 34.4) + '><path d="M4,0 C5,6 3,11 4,16 M9,0 C10,5 8,10 10,16 M14,0 C13,6 15,11 14,16" stroke="#c4b79c" stroke-width=".8" fill="none"/></g>';
    /* the chair, still in its packing: cardboard corners and plastic wrap */
    var sx = 23, sy = 15;
    s += box(sx - 0.8, sy - 0.8, 0, 1.6, 1.6, 7, shade(C.char, 0.1));
    s += box(sx - 5, sy - 5, 7, 10, 10, 2.4, C.char, { top: tint(C.char, 0.22) });
    s += box(sx + 3, sy - 5, 9.4, 2, 10, 9, C.char, { top: tint(C.char, 0.22) });
    s += '<g opacity=".5">' + box(sx - 6, sy - 6, 0, 12, 12, 19.4, "#ffffff", { top: "#ffffff", left: "#f4f6f6", right: "#e2e8e8" }) + "</g>";
    s += box(sx - 6.2, sy - 6.2, 13, 12.4, 12.4, 2.2, KR, { top: tint(KR, 0.2) });
    s += box(sx - 6.2, sy - 6.2, 3, 12.4, 12.4, 2.2, KR, { top: tint(KR, 0.2) });
    /* an unopened box with its number on it */
    var bx = 22, by = 21;
    s += box(bx, by, 0, 16, 16, 16, KR, { top: tint(KR, 0.22) });
    s += '<g ' + onTop(bx, by, 16.05) + '><rect x="7" width="2.6" height="16" fill="#e9dcc0"/></g>';
    s += '<g ' + onRight(bx + 16, by + 14, 13) + '><rect width="12" height="8.4" rx=".8" fill="' + C.sheet + '"/>' + num(id, 6, 7.2, 8.6, C.ink) + "</g>";
    s += '<g ' + onLeft(bx + 2, by + 16, 12) + '><path d="M3,6 V1 M1.4,2.6 L3,1 L4.6,2.6 M8,6 V1 M6.4,2.6 L8,1 L9.6,2.6" stroke="' + shade(KR, 0.45) + '" stroke-width=".9" fill="none"/></g>';
    return s;
  }

  /* A bed. Length along x, head at the wall (low x), foot toward us. */
  function bed(id, o) {
    o = o || {};
    var a = AG[id], wood = C.wood, empty = !!o.empty, s = "";
    var L = 46, W = 26;
    s += box(-3, 0, 0, 3, W, 24, wood);                                   /* headboard */
    if (o.wake) {
      var p = P(-1.5, W - 6, 24);
      s += '<g transform="translate(' + p[0] + "," + p[1] + ')">' +
        '<path d="M-4.2,0 l-1.4,2.4 M4.2,0 l1.4,2.4" stroke="' + C.ink + '" stroke-width="1.2" stroke-linecap="round" transform="translate(0,-2)"/>' +
        '<circle cx="-4.4" cy="-10.6" r="2.2" fill="' + C.ink + '"/><circle cx="4.4" cy="-10.6" r="2.2" fill="' + C.ink + '"/>' +
        clockFace(0, -6.2, 5.8, o.wake[0], o.wake[1]) + "</g>";
    }
    if (a.prop === "glasses" && !empty) {
      s += '<g ' + onTop(-2.6, 3, 24) + '><circle cx="0" cy="0" r="1.9" fill="none" stroke="' + C.ink + '" stroke-width=".8"/><circle cx="0" cy="4.2" r="1.9" fill="none" stroke="' + C.ink + '" stroke-width=".8"/></g>';
    }
    s += box(0, 0, 3, L, W, 6, shade(wood, 0.1));                          /* frame */
    s += box(0, 0, 9, L, W, 3, C.sheet, { top: C.sheet, left: tint(C.creamShade, 0.3), right: C.creamShade }); /* mattress */
    s += box(2, 3, 12, 11, W - 6, 3.2, C.sheet, { top: "#ffffff", left: C.sheet, right: C.creamShade }); /* pillow */
    var bc = empty ? a.c : a.c;
    if (!empty) {
      /* the sleeper: lying back, head on the pillow, top of the head toward the wall */
      s += "<g " + at(8.5, W / 2, 15.5, 0.86 * AS) + '><g transform="rotate(-58)">' + creature(id, "bed") + "</g></g>";
    }
    /* blanket, folded back under the chin; it rises and falls */
    s += '<g class="' + (empty ? "" : "hq-breathe-b") + '" style="transform-origin:' + P(L, W / 2, 12).join("px ") + 'px">';
    s += box(empty ? 15 : 14, -0.6, 9, L - (empty ? 15 : 14) + 0.6, W + 1.2, 4.6, bc, { top: tint(bc, 0.12) });
    if (!empty) {
      /* the body's hump under the blanket */
      s += '<g ' + onTop(30, W / 2, 13.6) + '><ellipse cx="0" cy="0" rx="13" ry="9.5" fill="' + tint(bc, 0.2) + '"/><ellipse cx="-2" cy="-2" rx="8" ry="5.4" fill="' + tint(bc, 0.3) + '"/></g>';
    }
    s += box(empty ? 15 : 14, -0.6, 13.6, 3.2, W + 1.2, 0.8, C.sheet, { top: "#ffffff" });  /* sheet fold */
    s += "</g>";
    /* footboard with the number */
    s += box(L, 0, 0, 2.6, W, 16, wood);
    s += '<g ' + onRight(L + 2.6, W / 2 + 6.5, 13) + ">" + plate(id, 13, 8.6) + "</g>";
    if (!empty) {
      var hp = P(8, W / 2, 30);
      s += zs(hp[0] + 6, hp[1] - 2);
    }
    return s;
  }

  /* The front counter: the agent behind it faces out, toward us, and waves a slip. */
  function counter(id, o) {
    o = o || {};
    var s = "";
    s += box(-2, 6, 0, 16, 28, 7, shade(C.oak, 0.12));                               /* the step behind the counter */
    s += "<g " + at(7, 20, 7, AS) + ">" + creature(id, "wave", { fx: 3 }) + "</g>";
    s += box(18, 0, 0, 10, 42, 10, C.wood, { top: tint(C.wood, 0.3) });
    s += box(28, 0, 0, 1, 42, 3, shade(C.wood, 0.35));
    /* a bell on the counter */
    var b = P(23, 6, 10);
    s += '<g transform="translate(' + b[0] + "," + b[1] + ')"><ellipse cx="0" cy="0" rx="5" ry="2.2" fill="' + shade(C.char, 0.1) + '"/>' +
      '<path d="M-3.6,-.6 Q-3.6,-5.6 0,-5.8 Q3.6,-5.6 3.6,-.6Z" fill="#c9a24a"/><circle cx="0" cy="-6.4" r="1" fill="#c9a24a"/></g>';
    return s;
  }

  /* Standing, for the identity row */
  function standing(id) {
    return floor(-14, -14, 14, 14, C.oak, 14) + "<g " + at(0, 0, 0) + ">" + creature(id, "front") + "</g>";
  }

  function setAgentScale(k) { AS = k; }
  window.__hqFile = file;
  function plateAt(id, w, h) { return plate(id, w, h); }

  window.HQART = {
    C: C, AG: AG, P: P, box: box, poly: poly, floor: floor, onTop: onTop, onLeft: onLeft, onRight: onRight, at: at,
    creature: creature, desk: desk, bed: bed, counter: counter, standing: standing, clockFace: clockFace,
    shade: shade, tint: tint, setAgentScale: setAgentScale, plate: plateAt, num: num, zs: zs
  };
})();

/* ---------- The building's pieces. Each returns SVG in its own local world units; place with HQART.place. ---------- */
(function () {
  var H = window.HQART, C = H.C, P = H.P, box = H.box, poly = H.poly, tint = H.tint, shade = H.shade;
  var CUT = "#3b3e45", KRAFT = "#c9a27a", PLANT = "#4f7a5f", BRASS = "#c9a24a";
  function f(n) { return +n.toFixed(2); }
  function place(x, y, z, inner, attrs) {
    var p = P(x, y, z);
    return '<g transform="translate(' + f(p[0]) + "," + f(p[1]) + ')"' + (attrs || "") + ">" + inner + "</g>";
  }
  function hit(id, inner, cls) { return '<g data-hit="' + id + '"' + (cls ? ' class="' + cls + '"' : "") + ">" + inner + "</g>"; }

  /* a floor slab: top at z=0, the cut edge below it */
  function slab(x0, y0, x1, y1, c, th, step) {
    var s = box(x0, y0, -th, x1 - x0, y1 - y0, th, shade(c, 0.28), { top: c, left: shade(c, 0.32), right: shade(c, 0.42) });
    var line = shade(c, 0.07);
    if (step) {
      for (var x = x0 + step; x < x1 - 0.1; x += step) s += '<path d="M' + P(x, y0) + "L" + P(x, y1) + '" stroke="' + line + '" stroke-width=".7"/>';
      for (var y = y0 + step; y < y1 - 0.1; y += step) s += '<path d="M' + P(x0, y) + "L" + P(x1, y) + '" stroke="' + line + '" stroke-width=".7"/>';
    }
    return s;
  }
  function floorPatch(x0, y0, x1, y1, c) { return poly([P(x0, y0, 0.05), P(x1, y0, 0.05), P(x1, y1, 0.05), P(x0, y1, 0.05)], c); }
  /* back walls: the left one stands on x=0 (we see its +x face), the right one on y=0 (we see its +y face) */
  function wallLeft(y0, y1, h, c) { return box(-6, y0, 0, 6, y1 - y0, h, c, { top: CUT, left: shade(c, 0.12), right: shade(c, 0.1) }); }
  function wallRight(x0, x1, h, c) { return box(x0, -6, 0, x1 - x0, 6, h, c, { top: CUT, left: c, right: shade(c, 0.2) }); }
  /* a low cut partition */
  function part(x0, y0, x1, y1, h, c) { return box(x0, y0, 0, x1 - x0, y1 - y0, h, c, { top: CUT, left: shade(c, 0.05), right: shade(c, 0.18) }); }

  /* drawn flat on a wall face */
  function onWallLeft(y, z, inner) { return "<g " + H.onRight(0, y, z) + ">" + inner + "</g>"; }    /* u runs toward -y */
  function onWallRight(x, z, inner) { return "<g " + H.onLeft(x, 0, z) + ">" + inner + "</g>"; }    /* u runs toward +x */

  function wallClock(hh, mm) {
    return '<circle cx="0" cy="0" r="10.5" fill="' + C.char + '"/>' + H.clockFace(0, 0, 9, hh, mm, { rim: C.sheet });
  }
  function windowPane(w, h) {
    return '<rect x="-2" y="-2" width="' + (w + 4) + '" height="' + (h + 4) + '" fill="' + C.sheet + '"/>' +
      '<rect width="' + w + '" height="' + h + '" fill="#dfe8e6"/>' +
      '<path d="M0,' + (h * 0.72) + " L" + (w * 0.18) + "," + (h * 0.6) + " L" + (w * 0.3) + "," + (h * 0.66) + " L" + (w * 0.5) + "," + (h * 0.5) + " L" + (w * 0.74) + "," + (h * 0.62) + " L" + w + "," + (h * 0.55) + " V" + h + " H0Z" + '" fill="#b7c9c3"/>' +
      '<path d="M' + w / 2 + ",0 V" + h + " M0," + h / 2 + " H" + w + '" stroke="' + C.sheet + '" stroke-width="2"/>' +
      '<rect x="-4" y="' + h + '" width="' + (w + 8) + '" height="3" fill="' + shade(C.sheet, 0.12) + '"/>';
  }
  function door(w, h, words) {
    return '<rect x="-2" y="-2" width="' + (w + 4) + '" height="' + (h + 2) + '" fill="' + C.char + '"/>' +
      '<rect width="' + w + '" height="' + h + '" fill="' + C.wood + '"/>' +
      '<rect x="3" y="3" width="' + (w - 6) + '" height="' + (h * 0.4) + '" fill="#dfe8e6"/>' +
      '<rect x="3" y="' + (h * 0.5) + '" width="' + (w - 6) + '" height="' + (h * 0.44) + '" fill="none" stroke="' + shade(C.wood, 0.2) + '" stroke-width="1"/>' +
      '<circle cx="' + (w - 4) + '" cy="' + (h * 0.48) + '" r="1.4" fill="' + BRASS + '"/>' +
      (words ? '<text x="' + w / 2 + '" y="' + (h * 0.18) + '" text-anchor="middle" font-family="\'Barlow Condensed\',sans-serif" font-weight="700" font-size="5.6" fill="' + C.ink + '">' +
        '<tspan x="' + w / 2 + '" dy="0">All </tspan><tspan x="' + w / 2 + '" dy="6">demos</tspan></text>' : "");
  }

  function rug(w, d, c) {
    return "<g " + H.onTop(0, 0, 0.1) + '><rect width="' + w + '" height="' + d + '" rx="2" fill="' + c + '"/>' +
      '<rect x="3" y="3" width="' + (w - 6) + '" height="' + (d - 6) + '" rx="1" fill="none" stroke="' + tint(c, 0.35) + '" stroke-width="1.4"/>' +
      "</g>";
  }
  function plant(k) {
    k = k || 1;
    var s = box(-4, -4, 0, 8, 8, 9, "#b9785a");
    var p = P(0, 0, 9), lv = "";
    [[-7, -10, -30], [6, -12, 30], [-2, -17, -8], [-9, -4, -55], [9, -6, 55], [3, -21, 12]].forEach(function (l) {
      lv += '<ellipse cx="' + l[0] + '" cy="' + l[1] + '" rx="3.6" ry="8" fill="' + (l[2] > 0 ? shade(PLANT, 0.15) : PLANT) + '" transform="rotate(' + l[2] + " " + l[0] + " " + l[1] + ')"/>';
    });
    return s + '<g transform="translate(' + p[0] + "," + p[1] + ") scale(" + k + ')">' + lv + "</g>";
  }
  function bookshelf(len, h) {
    var s = box(0, 0, 0, 9, len, h, C.wood);
    var books = "", cols = [C.char, "#7f8f88", C.creamShade, "#9b6b4e", "#5d6a72"];
    for (var r = 0; r < 3; r++) {
      var x = 2;
      for (var i = 0; x < len - 4; i++) {
        var w = 2.2 + ((i * 7 + r * 3) % 4) * 0.7, bh = h / 3 - 4 - ((i + r) % 3);
        books += '<rect x="' + f(x) + '" y="' + f(r * h / 3 + (h / 3 - bh) - 1) + '" width="' + f(w) + '" height="' + f(bh) + '" fill="' + cols[(i + r * 2) % cols.length] + '"/>';
        x += w + 0.6;
      }
    }
    return s + "<g " + H.onRight(9, len, h) + '><rect width="' + len + '" height="' + h + '" fill="' + shade(C.wood, 0.45) + '"/>' + books +
      '<path d="M0,' + h / 3 + " H" + len + " M0," + (2 * h / 3) + " H" + len + '" stroke="' + C.wood + '" stroke-width="1.6"/></g>';
  }

  /* Vesper's desk: bigger, two pedestals, a lamp, papers. Runs along y; Vesper sits at +x. */
  function vesperDesk(o) {
    o = o || {};
    var wd = C.wood, dk = shade(wd, 0.25), s = "";
    s += box(1, 1, 0, 20, 12, 18, dk);
    s += box(1, 35, 0, 20, 12, 18, dk);
    s += "<g " + H.onRight(21, 45.5, 15) + ">" + H.plate("vesper", 10, 8.6) + "</g>";
    s += box(0, 0, 18, 22, 48, 2.4, wd, { top: tint(wd, 0.3) });
    s += box(10, 12, 20.4, 6, 15, 1, C.sheet, { top: C.sheet, right: C.creamShade });          /* keyboard */
    s += box(2.6, 19, 20.4, 2, 2.4, 3, C.char);
    s += box(1.4, 9, 23.4, 3, 22, 15, C.char, { top: tint(C.char, 0.2) });
    var lines = "", ws = [11, 14, 7, 12, 9, 15, 6, 12];
    for (var k = 0; k < 2; k++) for (var i = 0; i < ws.length; i++) lines += '<rect x="2.6" y="' + f(2.4 + (k * ws.length + i) * 2.1) + '" width="' + ws[i] + '" height="1.1" rx=".5" fill="' + C.sheet + '" opacity=".75"/>';
    s += "<g " + H.onRight(4.4, 30, 37) + '><clipPath id="hqvs"><rect x="1" y="1" width="20" height="13" rx=".6"/></clipPath><rect x="1" y="1" width="20" height="13" rx=".6" fill="' + C.screen + '"/>' +
      (o.working ? '<g clip-path="url(#hqvs)"><g class="hq-scroll2">' + lines + "</g></g>" : "") + "</g>";
    /* lamp and papers */
    s += box(4, 39, 20.4, 5, 5, 1, C.char);
    var lp = P(6.5, 41.5, 21.4), lh = P(9, 41, 36);
    s += '<path d="M' + lp + " L" + P(6.5, 41.5, 34) + " L" + lh + '" stroke="' + C.char + '" stroke-width="1.6" fill="none"/>' +
      '<path d="M' + (lh[0] - 4) + "," + (lh[1] + 1) + " L" + (lh[0] + 3) + "," + (lh[1] - 3) + " L" + (lh[0] + 5) + "," + (lh[1] + 3) + 'Z" fill="' + C.char + '"/>';
    s += "<g " + H.onTop(13, 30, 20.45) + '><rect width="8" height="11" fill="' + C.sheet + '" transform="rotate(10)"/><rect x="2" y="1" width="8" height="11" fill="#fffdf6" transform="rotate(-4)"/></g>';
    if (o.file) s += H.file(11, 2, 20.4);
    /* the chair: high back, leather */
    var sx = o.working ? 33 : 38, sy = o.working ? 24 : 30;
    s += box(sx - 1, sy - 1, 0, 2, 2, 8, shade(C.char, 0.1));
    s += box(sx - 6.5, sy - 6.5, 8, 13, 13, 3, "#5a3a32", { top: "#6e4a40" });
    if (o.working) {
      s += place(sx, sy, 11, '<g transform="scale(' + (o.k || 1) + ')">' + (o.hit ? '<g data-hit="' + o.hit + '">' : "<g>") + H.creature("vesper", "back") + "</g></g>");
    } else {
      s += box(sx + 4.5, sy - 6.5, 11, 2.5, 13, 16, "#5a3a32", { top: "#6e4a40" });
    }
    return s;
  }

  /* An agent waiting for him: standing, facing out, waving its slip, a pulsing ring at its feet. */
  function waiter(id, k, hitId, step) {
    var ring = "<g " + H.onTop(0, 0, (step || 0) + 0.2) + '><g class="hq-ringwrap"><circle class="hq-ring" r="15" fill="none" stroke="' + C.signal + '" stroke-width="2.6"/>' +
      '<circle r="12.5" fill="' + C.signal + '" fill-opacity=".2"/></g></g>';
    var s = "";
    if (step) s += box(-12, -12, 0, 24, 24, step, shade(C.oak, 0.14), { top: shade(C.oak, 0.06) });
    s += ring;
    s += place(0, 0, step || 0, '<g transform="scale(' + k + ')">' + hit(hitId, H.creature(id, "wave", { fx: 2 })) + "</g>");
    return s;
  }

  /* The front counter, running along y. */
  function counterBody(len, ringing) {
    var s = box(0, 0, 0, 12, len, 15, C.wood, { top: tint(C.wood, 0.32) });
    s += box(12, 0, 0, 1.2, len, 3, shade(C.wood, 0.4));
    s += "<g " + H.onRight(12, len, 13) + '><path d="M3,0 V13 M' + (len - 3) + ',0 V13" stroke="' + shade(C.wood, 0.25) + '" stroke-width="1"/></g>';
    var b = P(6, 28, 15);
    s += '<g transform="translate(' + f(b[0]) + "," + f(b[1]) + ')"><g class="' + (ringing ? "hq-bell" : "") + '"><ellipse rx="5.4" ry="2.4" fill="' + shade(C.char, 0.1) + '"/>' +
      '<path d="M-4,-.6 Q-4,-6.2 0,-6.4 Q4,-6.2 4,-.6Z" fill="' + BRASS + '"/><circle cy="-7.1" r="1.1" fill="' + BRASS + '"/></g>' +
      (ringing ? '<path class="hq-bellwaves" d="M-7,-9 q-2,3 0,6 M7,-9 q2,3 0,6 M-9.6,-11 q-3,5 0,10 M9.6,-11 q3,5 0,10" stroke="' + C.ink + '" stroke-width="1" fill="none" stroke-linecap="round"/>' : "") + "</g>";
    return s;
  }
  /* The pile of what needs him, with its count. */
  function pile(n) {
    var s = box(-1, -1, 0, 14, 16, 2, C.char, { top: tint(C.char, 0.2) });
    for (var i = 0; i < n; i++) {
      var dx = [0, 0.8, -0.4, 0.5, -0.6][i % 5], dy = [0, -0.6, 0.7, 0.2, -0.4][i % 5];
      s += box(1 + dx, 1 + dy, 2 + i * 1.6, 11, 13, 1.6, C.sheet, { top: i === n - 1 ? C.signal : C.sheet, left: tint(C.creamShade, 0.2), right: C.creamShade });
    }
    if (n > 0) {
      var t = P(6, 7, 2 + n * 1.6), top = P(6, 7, 2 + n * 1.6 + 16);
      s += '<path d="M' + t + " L" + top + '" stroke="' + C.char + '" stroke-width="1.4"/>';
      s += '<g transform="translate(' + f(top[0]) + "," + f(top[1] - 7) + ')"><g class="hq-badge"><circle r="10" fill="' + C.signal + '" stroke="' + C.sheet + '" stroke-width="1.8"/>' +
        H.num(String(n), 0, 5.4, 15.5, C.sheet) + "</g></g>";
    }
    return s;
  }
  /* The slot where he gives work: a post box on a stand. */
  function postbox() {
    var s = box(-1.5, -1.5, 0, 3, 3, 16, C.char);
    s += box(-6, -7, 16, 12, 14, 15, C.char, { top: tint(C.char, 0.22) });
    s += "<g " + H.onRight(6, 7, 31) + '><rect x="2.5" y="4" width="9" height="2.6" rx="1" fill="#15161a"/>' +
      '<rect x="3.5" y="9" width="7" height="2" rx="1" fill="' + BRASS + '"/></g>';
    var sp = P(6, 1, 28);
    s += '<g class="hq-slip" transform="translate(' + f(sp[0]) + "," + f(sp[1]) + ') rotate(-36)"><rect x="-1" y="-12" width="9" height="12" fill="' + C.sheet + '"/>' +
      '<path d="M1,-9.6 h5 M1,-7 h4 M1,-4.4 h5" stroke="' + C.ink + '" stroke-width=".8"/></g>';
    return s;
  }

  /* Shelf of parcels waiting for a worker (along y). */
  function parcelRow(ids, step) {
    var s = "";
    ids.forEach(function (id, i) {
      var x = i * step, y = -i * step;
      var p = box(x - 1, y - 1, 0, 12, 16, 2.4, shade(C.wood, 0.25), { top: shade(C.wood, 0.05) }) +
        box(x, y, 2.4, 10, 14, 10, KRAFT, { top: tint(KRAFT, 0.25) }) +
        "<g " + H.onTop(x, y, 12.45) + '><path d="M5,0 V14 M0,7 H10" stroke="' + shade(KRAFT, 0.35) + '" stroke-width="1"/></g>' +
        "<g " + H.onRight(x + 10, y + 11, 10.4) + '><rect width="6" height="4" fill="' + C.sheet + '"/></g>';
      s += hit("task:" + id, p, "hq-parcel");
    });
    return s;
  }
  function parcelShelf(ids) {
    var s = box(0, 0, 0, 13, 44, 2, shade(C.wood, 0.2));
    s += box(0, 0, 2, 13, 2, 26, shade(C.wood, 0.2));
    s += box(0, 42, 2, 13, 2, 26, shade(C.wood, 0.2));
    s += box(0, 2, 14, 13, 40, 1.6, C.wood);
    s += box(0, 0, 28, 13, 44, 1.8, C.wood, { top: tint(C.wood, 0.3) });
    ids.forEach(function (id, i) {
      var y = 5 + i * 19, z = 2;
      var p = box(1.5, y, z, 10, 14, 10, KRAFT, { top: tint(KRAFT, 0.25) }) +
        "<g " + H.onTop(1.5, y, z + 10.05) + '><path d="M5,0 V14 M0,7 H10" stroke="' + shade(KRAFT, 0.35) + '" stroke-width="1"/></g>' +
        "<g " + H.onRight(11.5, y + 11, z + 8) + '><rect width="6" height="4" fill="' + C.sheet + '"/></g>';
      s += hit("task:" + id, p, "hq-parcel");
    });
    return s;
  }
  /* Archive: a tall shelf of finished files against the right wall (along x). */
  function archive(cols) {
    var s = box(0, 0, 0, 44, 10, 46, C.wood, { top: tint(C.wood, 0.3) });
    var face = '<rect width="44" height="46" fill="' + shade(C.wood, 0.45) + '"/>';
    var old = ["#a7a198", "#8f948f", "#b5ab98", "#9a9f9a"];
    for (var r = 0; r < 3; r++) {
      var x = 3;
      for (var i = 0; i < 9; i++) {
        if (r === 0 && i >= cols.length) break;
        var c = r === 0 ? cols[i] : old[(i + r) % old.length], w = 3.4;
        face += '<rect x="' + f(x) + '" y="' + (r * 15.3 + 2.5) + '" width="' + w + '" height="12" fill="' + c + '"/>' +
          '<rect x="' + f(x + 0.8) + '" y="' + (r * 15.3 + 9) + '" width="1.8" height="2" fill="' + C.sheet + '" opacity=".8"/>';
        x += w + 0.9;
      }
    }
    face += '<path d="M0,15.3 H44 M0,30.6 H44" stroke="' + C.wood + '" stroke-width="1.6"/>';
    return s + "<g " + H.onLeft(0, 10, 46) + ">" + face + "</g>";
  }
  /* A crate of failed work: folders bent and stuffed in. */
  function failedCrate(n) {
    var s = box(0, 0, 0, 16, 18, 9, "#8d8a83", { top: "#6f6c66" });
    [[4, 5, -12], [8, 10, 8], [11, 5, -3]].slice(0, n).forEach(function (q) {
      var p = P(q[0], q[1], 9);
      s += '<g transform="translate(' + f(p[0]) + "," + f(p[1]) + ") rotate(" + q[2] + ')"><path d="M-4,1 V-9 l1.6,-1.4 l1.6,1.2 l1.6,-1.4 l1.6,1.2 l1.6,-1.2 V1Z" fill="' + C.creamShade + '"/>' +
        '<path d="M-4,1 V-9 l1.6,-1.4 l1.6,1.2 l1.6,-1.4 l1.6,1.2 l1.6,-1.2 V1Z" fill="none" stroke="' + shade(C.creamShade, 0.25) + '" stroke-width=".7"/>' +
        '<rect x="-4" y="-3.6" width="8" height="1.6" fill="' + shade(C.creamShade, 0.2) + '"/></g>';
    });
    s += box(0, 16.5, 0, 16, 1.5, 9, "#8d8a83", { top: "#6f6c66" });
    return s;
  }

  /* ---------- The lookout's four instruments ---------- */
  function base(c) { return box(-6, -6, 0, 12, 12, 3, c || C.char, { top: tint(c || C.char, 0.2) }); }
  function lamp(z, state) {
    var p = P(5, 5, z);
    var col = state === "late" ? C.signal : state === "off" ? "#8a8d90" : "#f0d27a";
    return '<g transform="translate(' + f(p[0]) + "," + f(p[1]) + ')"><g' + (state === "late" ? ' class="hq-flash"' : "") + ">" +
      (state === "off" ? "" : '<circle r="5.4" fill="' + col + '" opacity=".28"/>') + '<circle r="2.4" fill="' + col + '" stroke="' + C.ink + '" stroke-width=".7"/></g></g>';
  }
  function dish(state) {
    var s = base();
    s += box(-1, -1, 3, 2, 2, 14, "#8a8d90");
    var p = P(0, 0, 18);
    s += '<g transform="translate(' + f(p[0]) + "," + f(p[1]) + ')"><g class="hq-spin">' +
      '<ellipse rx="10" ry="6.4" fill="' + C.sheet + '" stroke="' + C.char + '" stroke-width="1.2" transform="rotate(-22)"/>' +
      '<ellipse rx="6" ry="3.6" fill="' + C.creamShade + '" transform="rotate(-22)"/>' +
      '<path d="M0,0 L6,-7" stroke="' + C.char + '" stroke-width="1.2"/><circle cx="6" cy="-7" r="1.4" fill="' + C.char + '"/></g></g>';
    return s + lamp(3.2, state);
  }
  function scope(state) {
    var s = base();
    var p = P(0, 0, 3);
    s += '<g transform="translate(' + f(p[0]) + "," + f(p[1]) + ')"><path d="M0,-12 L-5,0 M0,-12 L5,0 M0,-12 L0,1" stroke="' + C.char + '" stroke-width="1.3"/>' +
      '<g transform="translate(0,-13) rotate(-28)"><rect x="-10" y="-3" width="22" height="6" rx="2" fill="' + C.sheet + '" stroke="' + C.char + '" stroke-width="1.2"/>' +
      '<rect x="10" y="-4" width="4" height="8" rx="1" fill="' + C.char + '"/><rect x="-12" y="-1.8" width="3" height="3.6" fill="' + C.char + '"/></g></g>';
    return s + lamp(3.2, state);
  }
  function beacon(stuckH, stuckM) {
    var s = base();
    s += box(-1, -1, 3, 2, 2, 24, "#8a8d90");
    var top = P(0, 0, 27);
    s += '<g transform="translate(' + f(top[0]) + "," + f(top[1]) + ')"><g class="hq-flash"><circle r="11" fill="' + C.signal + '" opacity=".22"/></g>' +
      '<rect x="-4" y="-6" width="8" height="7" rx="2" fill="' + C.signal + '"/><rect x="-5" y="0" width="10" height="2" fill="' + C.char + '"/>' +
      '<path d="M-3,-6 Q0,-10 3,-6" fill="' + C.char + '"/></g>';
    /* the alarm flag, raised high and waving */
    var fp = P(-4, 4, 3), ft = P(-4, 4, 40);
    s += '<path d="M' + fp + " L" + ft + '" stroke="' + C.char + '" stroke-width="1.3"/>' +
      '<g transform="translate(' + f(ft[0]) + "," + f(ft[1]) + ')"><path class="hq-flag" d="M0,0 L-14,3.5 L0,8Z" fill="' + C.signal + '"/></g>';
    /* a clock on the base, stopped at the run nobody took */
    s += "<g " + H.onRight(6, 3, 3) + '><g transform="translate(-1,-5)">' + H.clockFace(0, 0, 4.6, stuckH, stuckM, { rim: C.signal }) + "</g></g>";
    return s + lamp(3.2, "late");
  }
  function covered() {
    var s = base("#8a8d90");
    var p = P(0, 0, 3);
    s += '<g transform="translate(' + f(p[0]) + "," + f(p[1]) + ')"><path d="M-11,1 C-11,-10 -7,-23 0,-24 C7,-23 11,-10 11,1 Q5,3 0,1 Q-5,3 -11,1Z" fill="' + C.creamShade + '"/>' +
      '<path d="M-6,0 C-5,-8 -3,-16 0,-22 M5,0 C4,-8 3,-15 1,-21 M-9,-2 C-8,-7 -7,-10 -6,-12" stroke="' + shade(C.creamShade, 0.18) + '" stroke-width="1" fill="none"/>' +
      '<path d="M-9,-8 Q0,-5 9,-8" stroke="' + shade(C.creamShade, 0.4) + '" stroke-width="1.1" fill="none"/></g>';
    return s + lamp(3.2, "off");
  }
  function railing(w, d) {
    var s = "", c = C.char;
    for (var x = 0; x <= w; x += w / 4) s += box(x - 0.6, d - 0.6, 0, 1.2, 1.2, 9, c);
    for (var y = 0; y < d; y += d / 2) s += box(w - 0.6, y - 0.6, 0, 1.2, 1.2, 9, c);
    s += box(0, d - 0.6, 9, w, 1.2, 1, c) + box(w - 0.6, 0, 9, 1.2, d, 1, c);
    return s;
  }

  var X = { place: place, hit: hit, slab: slab, floorPatch: floorPatch, wallLeft: wallLeft, wallRight: wallRight, part: part,
    onWallLeft: onWallLeft, onWallRight: onWallRight, wallClock: wallClock, windowPane: windowPane, door: door, rug: rug, plant: plant,
    bookshelf: bookshelf, vesperDesk: vesperDesk, waiter: waiter, counterBody: counterBody, pile: pile, postbox: postbox,
    parcelShelf: parcelShelf, parcelRow: parcelRow, archive: archive, failedCrate: failedCrate, dish: dish, scope: scope, beacon: beacon, covered: covered,
    railing: railing, CUT: CUT };
  for (var k in X) H[k] = X[k];
  H.file = window.__hqFile;
})();
