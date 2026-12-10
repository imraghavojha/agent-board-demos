/*
 * Side office: the room's furniture and the two compositions (laptop: one wide room on two levels;
 * phone: a tall section through the floors). Original artwork, drawn in code for this repository.
 * SCENE.wide(S) and SCENE.tall(S) return { w, h, svg, spots }, and SCENE.dock(S) the phone's bottom strip.
 * A spot is { id, kind, x, y, w, h } in scene units; the page lays real buttons over them.
 */
(function () {
  var A = window.ART, C = A.C, INK = 'stroke="' + C.ink + '"';

  function g(x, y, k, inner, extra) {
    return '<g transform="translate(' + x + ',' + y + ')' + (k && k !== 1 ? ' scale(' + k + ')' : '') + '"' + (extra || "") + '>' + inner + '</g>';
  }
  function rect(x, y, w, h, fill, more) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" ' + (more || "") + '/>';
  }

  /* Wall, wainscot and floor behind one level of desks; oy is the top of the bays, k their scale. */
  function level(x, w, oy, k, floorTo) {
    var s = "";
    s += rect(x, oy + 94 * k, w, 36 * k, C.wallDk);
    s += rect(x, oy + 92 * k, w, 3 * k, C.skirting) + rect(x, oy + 127 * k, w, 5 * k, C.skirting);
    s += rect(x, oy + 132 * k, w, floorTo - (oy + 132 * k), C.floor);
    for (var yy = oy + 146 * k; yy < floorTo; yy += 14 * k) s += '<path d="M' + x + ',' + yy + ' L' + (x + w) + ',' + yy + '" stroke="' + C.floorLine + '" stroke-width="1" opacity=".55"/>';
    return s;
  }
  function platform(x, w, y, h) {
    return rect(x, y, w, h, C.woodDk) + '<path d="M' + x + ',' + y + ' L' + (x + w) + ',' + y + '" ' + INK + ' stroke-width="2.5"/>' +
      '<path d="M' + x + ',' + (y + h) + ' L' + (x + w) + ',' + (y + h) + '" stroke="' + C.skirting + '" stroke-width="3"/>' +
      rect(x, y + h, w, 10, C.ink, 'opacity=".22"');
  }

  /* ---------- Wall instruments ---------- */
  /* One watch: a signal box (90 x 150) with a bell on top, a lamp and a small dial. */
  var PICTO = {
    "W-01": '<rect x="34" y="117" width="18" height="12" rx="1" fill="#fff" stroke="#1a1c1b" stroke-width="1.4"/><rect x="38" y="113" width="18" height="12" rx="1" fill="#fff" stroke="#1a1c1b" stroke-width="1.4"/><rect x="42" y="109" width="18" height="12" rx="1" fill="#fff" stroke="#1a1c1b" stroke-width="1.4"/><path d="M45,114 l12,0 M45,117 l8,0" stroke="#1a1c1b" stroke-width="1.2"/>',
    "W-02": '<path d="M33,119 L43,109 L58,109 L58,129 L43,129Z" fill="#f4c542" stroke="#1a1c1b" stroke-width="1.6" stroke-linejoin="round"/><circle cx="41" cy="119" r="2.4" fill="#fff" stroke="#1a1c1b" stroke-width="1.2"/><path d="M47,115 l7,0 M47,119 l7,0 M47,123 l5,0" stroke="#1a1c1b" stroke-width="1.4"/>',
    "W-03": '<path d="M37,108 L51,108 L57,114 L57,131 L37,131Z" fill="#fff" stroke="#1a1c1b" stroke-width="1.6" stroke-linejoin="round"/><path d="M51,108 L51,114 L57,114" fill="#d9cfb8" stroke="#1a1c1b" stroke-width="1.4"/><path d="M41,118 l12,0 M41,122 l12,0 M41,126 l8,0" stroke="#1a1c1b" stroke-width="1.3"/>',
    "W-04": '<path d="M34,124 L45,113 L56,124 M37,121 L37,133 L53,133 L53,121" fill="#f6eedb" stroke="#1a1c1b" stroke-width="2" stroke-linejoin="round"/><rect x="42.5" y="125" width="5" height="8" fill="#1a1c1b"/>'
  };
  function signalBox(w) {
    var h = w.health, s = "";
    if (h === "gone") return rect(36, 0, 18, 10, C.brassDk, INK + ' stroke-width="1.6"') + '<circle cx="45" cy="16" r="3" fill="' + C.ink + '"/>';
    s += rect(40, 0, 10, 16, C.brassDk, INK + ' stroke-width="1.6"');
    var bell = '<path d="M30,34 Q30,14 45,14 Q60,14 60,34 L63,38 L27,38Z" fill="' + C.brass + '" ' + INK + ' stroke-width="2"/>' +
      '<circle cx="45" cy="41" r="3.5" fill="' + C.brassDk + '" ' + INK + ' stroke-width="1.5"/>' +
      '<path d="M37,20 Q40,17 44,17" stroke="#fff3c4" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>';
    s += h === "late" ? '<g class="ring"><g transform="rotate(-12 45 16)">' + bell + '</g></g>' : bell;
    if (h === "late") s += '<path class="alarm" d="M20,18 l-9,-6 M18,32 l-11,0 M70,18 l9,-6 M72,32 l11,0 M45,4 l0,-2" stroke="' + C.red + '" stroke-width="3.4" stroke-linecap="round"/>';
    s += '<rect x="10" y="44" width="70" height="100" rx="6" fill="' + C.wood + '" ' + INK + ' stroke-width="2.4"/>';
    s += '<rect x="16" y="50" width="58" height="88" rx="3" fill="' + C.woodDk + '" opacity=".5"/>';
    var lampFill = h === "ok" ? C.green : h === "late" ? C.red : C.screenOff;
    if (h === "ok") s += '<circle cx="45" cy="80" r="25" fill="' + C.green + '" opacity=".25"/>';
    if (h === "late") s += '<circle class="alarm" cx="45" cy="80" r="28" fill="' + C.red + '" opacity=".45"/>';
    s += '<circle cx="45" cy="80" r="19" fill="' + C.brass + '" ' + INK + ' stroke-width="2.2"/>';
    s += '<circle cx="45" cy="80" r="14" fill="' + lampFill + '" ' + INK + ' stroke-width="1.8"/>';
    if (h !== "paused") s += '<circle cx="40" cy="75" r="4" fill="#fff" opacity=".7"/>';
    s += '<rect x="28" y="104" width="34" height="31" rx="3" fill="' + C.cream + '" ' + INK + ' stroke-width="1.8"/>';
    s += PICTO[w.id] && h !== "paused" ? PICTO[w.id] : "";
    if (h === "paused") {
      s += '<path d="M24,40 C22,10 68,10 66,40 C78,60 82,110 84,150 L74,146 L66,152 L56,146 L46,152 L36,146 L26,152 L16,146 L6,150 C8,110 12,60 24,40Z" fill="' + C.paper + '" ' + INK + ' stroke-width="2.2" stroke-linejoin="round"/>';
      s += '<path d="M30,40 C26,80 24,110 22,146 M62,42 C66,80 68,110 70,146" fill="none" ' + INK + ' stroke-width="1.2" opacity=".35"/>';
      s += '<g transform="translate(-1,-26) scale(1.05)">' + PICTO["W-04"] + '</g>';
    }
    return s;
  }

  function clock(r) {
    var s = '<circle cx="0" cy="0" r="' + (r + 6) + '" fill="' + C.wood + '" ' + INK + ' stroke-width="2.5"/>' +
      '<circle cx="0" cy="0" r="' + r + '" fill="' + C.cream + '" ' + INK + ' stroke-width="2"/>';
    for (var i = 0; i < 12; i++) {
      var a = i * 30 * Math.PI / 180, l = i % 3 === 0 ? 0.78 : 0.86;
      s += '<path d="M' + (Math.sin(a) * r * l) + ',' + (-Math.cos(a) * r * l) + ' L' + (Math.sin(a) * r * 0.93) + ',' + (-Math.cos(a) * r * 0.93) + '" ' + INK + ' stroke-width="' + (i % 3 === 0 ? 3.2 : 1.8) + '" stroke-linecap="round"/>';
    }
    var ha = (2 + 32 / 60) * 30, ma = 32 * 6;
    var hand = function (deg, len, w) { var a = deg * Math.PI / 180; return '<path d="M0,0 L' + (Math.sin(a) * len) + ',' + (-Math.cos(a) * len) + '" ' + INK + ' stroke-width="' + w + '" stroke-linecap="round"/>'; };
    s += hand(ha, r * 0.5, 5) + hand(ma, r * 0.76, 3.2) + '<circle cx="0" cy="0" r="4" fill="' + C.red + '" ' + INK + ' stroke-width="1.5"/>';
    return s;
  }

  /* What needs him: a wire tray on a tall stand, a pile of red slips and a flag with the count. (180 x 320, floor at 320) */
  function inTray(n) {
    var s = "";
    s += '<path d="M60,190 L44,318 M120,190 L136,318 M52,260 L128,260" ' + INK + ' stroke-width="4" stroke-linecap="round"/>';
    s += '<ellipse cx="90" cy="318" rx="56" ry="4" fill="' + C.ink + '" opacity=".25"/>';
    // pole and flag
    s += '<path d="M150,190 L150,36" ' + INK + ' stroke-width="4" stroke-linecap="round"/><circle cx="150" cy="34" r="5" fill="' + C.brass + '" ' + INK + ' stroke-width="1.8"/>';
    if (n > 0) {
      s += '<g class="flag"><path d="M152,42 L152,104 L72,104 L84,73 L72,42Z" fill="' + C.cream + '" ' + INK + ' stroke-width="2.6" stroke-linejoin="round"/>' +
        '<circle cx="117" cy="73" r="25" fill="' + C.red + '" ' + INK + ' stroke-width="2.4"/>' +
        '<text x="117" y="88" text-anchor="middle" class="count" font-size="42" fill="' + C.cream + '">' + n + '</text></g>';
    }
    // the slips
    for (var i = 0; i < n; i++) {
      var y = 176 - i * 11, dx = [0, 6, -4, 5, -2, 3, -5][i % 7], rot = [-3, 4, -6, 2, -2, 5, -4][i % 7];
      s += '<g transform="translate(' + (90 + dx) + ',' + y + ') rotate(' + rot + ')"><rect x="-44" y="-7" width="88" height="14" rx="2" fill="' + C.red + '" ' + INK + ' stroke-width="2.2"/>' +
        '<path d="M-34,0 L18,0" stroke="' + C.cream + '" stroke-width="2.2" stroke-linecap="round"/></g>';
    }
    // the wire tray, drawn over the pile
    s += '<path d="M28,166 L36,192 L144,192 L152,166" fill="none" ' + INK + ' stroke-width="3.5" stroke-linejoin="round"/>';
    s += '<path d="M31,176 L149,176 M33,184 L147,184" ' + INK + ' stroke-width="1.6"/>';
    for (var j = 0; j < 9; j++) s += '<path d="M' + (40 + j * 12.5) + ',166 L' + (42 + j * 12.2) + ',192" ' + INK + ' stroke-width="1.5"/>';
    return s;
  }

  /* Where he gives work: a brass-framed hatch, lit inside, a bell on the sill and a pneumatic tube rising out of it. (210 x 200) */
  function hatch(tubeUp) {
    var s = "";
    s += '<path d="M150,10 L150,' + (-tubeUp) + '" stroke="' + C.ink + '" stroke-width="20"/><path d="M150,10 L150,' + (-tubeUp) + '" stroke="' + C.brass + '" stroke-width="14"/>';
    for (var y = -20; y > -tubeUp; y -= 60) s += rect(140, y - 4, 20, 8, C.brassDk, INK + ' stroke-width="1.6"');
    s += '<path d="M146,' + (-tubeUp + 4) + ' L146,6" stroke="#fff3c4" stroke-width="2.5" opacity=".6"/>';
    s += '<rect x="0" y="10" width="200" height="150" rx="8" fill="' + C.brass + '" ' + INK + ' stroke-width="3"/>';
    s += '<rect x="14" y="24" width="172" height="122" rx="4" fill="' + C.lamp + '" ' + INK + ' stroke-width="2.4"/>';
    s += '<rect x="14" y="24" width="172" height="122" rx="4" fill="#fff6d2" opacity=".55"/>';
    // the shutter, rolled up, and a capsule waiting inside
    s += '<rect x="14" y="24" width="172" height="26" fill="' + C.woodDk + '" ' + INK + ' stroke-width="2"/>';
    for (var k = 0; k < 3; k++) s += '<path d="M14,' + (31 + k * 7) + ' L186,' + (31 + k * 7) + '" ' + INK + ' stroke-width="1.2" opacity=".6"/>';
    s += '<g transform="translate(70,100) rotate(-12)"><rect x="-30" y="-12" width="60" height="24" rx="12" fill="' + C.cream + '" ' + INK + ' stroke-width="2.2"/>' +
      '<rect x="-30" y="-12" width="16" height="24" rx="8" fill="' + C.brass + '" ' + INK + ' stroke-width="2"/><path d="M-6,-3 L20,-3 M-6,4 L12,4" ' + INK + ' stroke-width="1.6" opacity=".5"/></g>';
    // the sill and the bell
    s += '<rect x="-12" y="152" width="224" height="16" rx="3" fill="' + C.woodTop + '" ' + INK + ' stroke-width="2.4"/>';
    s += '<path d="M10,168 L30,196 M190,168 L170,196" ' + INK + ' stroke-width="4" stroke-linecap="round"/>';
    s += '<ellipse cx="158" cy="150" rx="22" ry="5" fill="' + C.woodDk + '" ' + INK + ' stroke-width="2"/>';
    s += '<g class="wobble"><path d="M140,148 Q140,124 158,124 Q176,124 176,148Z" fill="' + C.brass + '" ' + INK + ' stroke-width="2.2"/>';
    s += '<path d="M158,124 L158,117" ' + INK + ' stroke-width="3" stroke-linecap="round"/><circle cx="158" cy="115" r="3.6" fill="' + C.brass + '" ' + INK + ' stroke-width="1.8"/>';
    s += '<path d="M147,140 Q148,131 155,129" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></g>';
    s += '<path class="shine" d="M182,112 l7,-5 M186,126 l9,0 M134,112 l-7,-5" stroke="' + C.lamp + '" stroke-width="3" stroke-linecap="round"/>';
    return s;
  }

  /* Tasks waiting for a worker: a pigeonhole rack; returns {svg, cells} with each parcel's box. (cols x rows cubbies of cw x ch, on legs to floorH) */
  function pigeonholes(cols, rows, cw, ch, legs, parcels) {
    var W = cols * cw + 12, H = rows * ch + 12, s = "", cells = [];
    s += '<path d="M10,' + H + ' L10,' + (H + legs) + ' M' + (W - 10) + ',' + H + ' L' + (W - 10) + ',' + (H + legs) + '" ' + INK + ' stroke-width="5" stroke-linecap="round"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="3" fill="' + C.wood + '" ' + INK + ' stroke-width="2.4"/>';
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var x = 6 + c * cw, y = 6 + r * ch;
      s += '<rect x="' + (x + 3) + '" y="' + (y + 3) + '" width="' + (cw - 6) + '" height="' + (ch - 6) + '" fill="' + C.woodDk + '" ' + INK + ' stroke-width="1.8"/>';
      s += rect(x + 3, y + 3, cw - 6, 6, C.ink, 'opacity=".25"');
    }
    parcels.forEach(function (p, i) {
      var c = i % cols, r = Math.floor(i / cols), x = 6 + c * cw + 8, y = 6 + r * ch + ch * 0.32, pw = cw - 16, ph = ch * 0.62;
      s += '<rect x="' + x + '" y="' + y + '" width="' + pw + '" height="' + ph + '" rx="2" fill="' + C.parcel + '" ' + INK + ' stroke-width="2"/>';
      var rib = p["for"] === "vesper" ? C.suit : p["for"] && p["for"] !== "workers" ? (A.WORKERS[p["for"]] || {}).col || C.cream : C.cream;
      s += '<path d="M' + (x + pw * 0.38) + ',' + y + ' L' + (x + pw * 0.38) + ',' + (y + ph) + ' M' + x + ',' + (y + ph * 0.5) + ' L' + (x + pw) + ',' + (y + ph * 0.5) + '" stroke="' + rib + '" stroke-width="' + (rib === C.cream ? 2.4 : 3.6) + '"/>';
      s += '<path d="M' + (x + pw * 0.38) + ',' + (y + ph * 0.5) + ' l-7,-7 m7,7 l7,-7" stroke="' + C.cream + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
      s += rect(x + pw * 0.62, y + ph * 0.66, pw * 0.28, ph * 0.22, C.paper, INK + ' stroke-width="1.2"');
      cells.push({ x: 6 + c * cw, y: 6 + r * ch, w: cw, h: ch });
    });
    return { svg: s, cells: cells, w: W, h: H + legs };
  }

  /* Finished and failed work: a filing cabinet with papers in the top drawers and red-tagged folders in the bottom one. (110 x 180) */
  function cabinet() {
    var s = '<rect x="0" y="0" width="110" height="180" rx="4" fill="' + C.metal + '" ' + INK + ' stroke-width="2.6"/>';
    for (var i = 0; i < 3; i++) {
      var y = 8 + i * 57;
      s += '<rect x="8" y="' + y + '" width="94" height="50" rx="3" fill="' + C.desk + '" ' + INK + ' stroke-width="2"/>';
      s += '<rect x="40" y="' + (y + 30) + '" width="30" height="7" rx="3.5" fill="' + C.metalDk + '" ' + INK + ' stroke-width="1.6"/>';
      s += '<rect x="44" y="' + (y + 10) + '" width="22" height="12" fill="' + C.paper + '" ' + INK + ' stroke-width="1.4"/>';
    }
    // papers sticking out of the top drawer (done), red tags out of the bottom one (failed)
    s += '<path d="M18,8 L22,-6 L40,-4 L38,8Z M44,8 L50,-8 L66,-5 L62,8Z" fill="' + C.paper + '" ' + INK + ' stroke-width="1.8"/>';
    s += '<path d="M16,122 l2,-8 l14,1 l-1,7Z M76,122 l3,-9 l14,2 l-2,7Z" fill="' + C.red + '" ' + INK + ' stroke-width="1.8"/>';
    return s;
  }

  /* The way out, to all the demos: a door standing ajar with light behind it. (170 x 300, floor at 300) */
  function door() {
    var s = '<rect x="0" y="0" width="170" height="300" fill="' + C.ink + '"/>';
    s += '<rect x="10" y="10" width="150" height="290" fill="#fff6d2"/>';
    s += '<rect x="10" y="10" width="150" height="290" fill="' + C.lamp + '" opacity=".45"/>';
    s += '<path d="M10,300 L-26,320 L160,320 L160,300Z" fill="' + C.lamp + '" opacity=".35"/>';
    s += '<path d="M10,10 L118,24 L118,302 L10,300Z" fill="' + C.cream + '" ' + INK + ' stroke-width="2.6" stroke-linejoin="round"/>';
    s += '<path d="M30,48 L98,56 L98,128 L30,124Z" fill="' + C.glass + '" ' + INK + ' stroke-width="2"/>';
    s += '<path d="M30,160 L98,164 L98,270 L30,268Z" fill="none" ' + INK + ' stroke-width="1.6" opacity=".5"/>';
    s += '<circle cx="104" cy="170" r="5.5" fill="' + C.brass + '" ' + INK + ' stroke-width="1.8"/>';
    s += '<path d="M0,0 L170,0 L170,300 M0,0 L0,300" fill="none" stroke="' + C.wood + '" stroke-width="10"/>';
    s += '<path d="M-5,-5 L175,-5 L175,300 M-5,-5 L-5,300 M5,5 L165,5 L165,300 M5,5 L5,300" fill="none" ' + INK + ' stroke-width="2"/>';
    return s;
  }

  function plant() {
    return '<path d="M30,60 C10,40 6,20 12,8 C22,22 28,40 30,60 M30,60 C34,30 44,14 56,8 C56,28 46,46 30,60 M30,60 C20,46 0,44 -4,36 C10,30 24,40 30,60" fill="' + C.banker + '" ' + INK + ' stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M14,58 L46,58 L42,92 L18,92Z" fill="' + C.redDk + '" ' + INK + ' stroke-width="2.2"/>';
  }

  /* Vesper's corner office: a lighter room behind glass, a window with a blind, and the door standing open. */
  function office(x, y, w, h, doorSide) {
    var s = rect(x, y, w, h, C.wallLt);
    var wx = x + 30, ww = Math.min(130, w * 0.42);
    s += '<rect x="' + wx + '" y="' + (y + 30) + '" width="' + ww + '" height="' + (h * 0.36) + '" fill="' + C.glass + '" ' + INK + ' stroke-width="2.4"/>';
    for (var i = 0; i < 7; i++) s += '<path d="M' + wx + ',' + (y + 36 + i * 8) + ' L' + (wx + ww) + ',' + (y + 36 + i * 8) + '" stroke="' + C.cream + '" stroke-width="4"/>';
    s += '<path d="M' + (wx + ww - 8) + ',' + (y + 30) + ' L' + (wx + ww - 8) + ',' + (y + 30 + h * 0.36) + '" ' + INK + ' stroke-width="1.2"/>';
    s += '<rect x="' + (wx - 6) + '" y="' + (y + 30 + h * 0.36) + '" width="' + (ww + 12) + '" height="6" fill="' + C.woodTop + '" ' + INK + ' stroke-width="1.8"/>';
    // the glass front: frame and a glint
    s += rect(x, y, w, h, C.glass, 'opacity=".07"');
    s += '<path d="M' + (x + w * 0.62) + ',' + (y + 14) + ' l-40,60 M' + (x + w * 0.62 + 16) + ',' + (y + 14) + ' l-22,33" stroke="#fff" stroke-width="3" opacity=".25" stroke-linecap="round"/>';
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="none" stroke="' + C.wood + '" stroke-width="9"/>';
    s += '<rect x="' + (x - 4.5) + '" y="' + (y - 4.5) + '" width="' + (w + 9) + '" height="' + (h + 9) + '" fill="none" ' + INK + ' stroke-width="2"/>';
    s += '<path d="M' + (x - 4.5) + ',' + (y + 22) + ' L' + (x + w + 4.5) + ',' + (y + 22) + '" stroke="' + C.wood + '" stroke-width="6"/>';
    if (doorSide === "none") return s + rect(x + w - 2, y + 26, 4, h - 26, C.glass, 'opacity=".5"');
    // the door, swung open toward us
    var dx = doorSide === "left" ? x : x + w, dir = doorSide === "left" ? -1 : 1, dy = y + 26, dh = h - 26;
    s += '<path d="M' + dx + ',' + dy + ' L' + (dx + dir * 30) + ',' + (dy + 10) + ' L' + (dx + dir * 30) + ',' + (dy + dh + 6) + ' L' + dx + ',' + (dy + dh) + 'Z" fill="' + C.woodTop + '" ' + INK + ' stroke-width="2.2" stroke-linejoin="round"/>';
    s += '<path d="M' + (dx + dir * 6) + ',' + (dy + 20) + ' L' + (dx + dir * 24) + ',' + (dy + 26) + ' L' + (dx + dir * 24) + ',' + (dy + dh * 0.5) + ' L' + (dx + dir * 6) + ',' + (dy + dh * 0.5 - 4) + 'Z" fill="' + C.glass + '" ' + INK + ' stroke-width="1.6"/>';
    s += '<circle cx="' + (dx + dir * 25) + '" cy="' + (dy + dh * 0.58) + '" r="3" fill="' + C.brass + '" ' + INK + ' stroke-width="1.4"/>';
    return s;
  }

  function agentState(S, id) { return S.agents[id].state; }

  /* ---------- Laptop: one wide room on two levels ---------- */
  function wide(S) {
    var W = 1440, H = 900, K = 1.25, BW = 150 * K, s = "", spots = [];
    var oyB = 280, oyF = 670, floorB = oyB + 170 * K, floorF = 900;
    s += rect(0, 0, W, H, C.wall);
    for (var x = 60; x < W; x += 120) s += '<path d="M' + x + ',14 L' + x + ',' + (oyB + 92 * K) + '" stroke="' + C.wallLt + '" stroke-width="2" opacity=".35"/>';
    s += rect(0, 0, W, 14, C.skirting);
    // the give-work tube runs up the back wall
    var hx = 860, hy = 548;
    s += level(0, W, oyF, K, floorF);
    // back level on a raised platform
    s += level(0, W, oyB, K, floorB);
    s += platform(0, W, floorB, 18);
    // wall instruments
    S.watches.forEach(function (w, i) {
      var x = 440 + i * 112, y = 52;
      s += g(x, y, 1, signalBox(w));
      spots.push({ id: w.id, kind: "watch", x: x + 4, y: y, w: 82, h: 156 });
    });
    s += g(1100, 136, 1, clock(56));
    // the tube, from the hatch to the ceiling, behind the back desks
    s += g(hx, hy, 1, '<path d="M150,0 L150,' + (-hy + 14) + '" stroke="' + C.ink + '" stroke-width="20"/><path d="M150,0 L150,' + (-hy + 14) + '" stroke="' + C.brass + '" stroke-width="14"/>' +
      [70, 190, 310, 430].map(function (d) { return rect(140, -d, 20, 8, C.brassDk, INK + ' stroke-width="1.6"'); }).join(""));
    // Vesper's office
    s += office(26, 30, 380, floorB - 30, "right");
    s += g(44, floorB - 92, 0.9, plant());
    s += g(150, oyB, K, A.bay("vesper", agentState(S, "vesper"), false));
    spots.push({ id: "vesper", kind: "agent", x: 160, y: oyB - 30, w: 240, h: 250 });
    // back row of desks
    ["001", "002", "003", "004"].forEach(function (id, i) {
      var x = 418 + i * BW;
      s += g(x, oyB, K, A.bay(id, agentState(S, id), false));
      spots.push({ id: id, kind: "agent", x: x + 4, y: oyB - 30, w: BW - 8, h: 245 });
    });
    // pigeonholes with the parcels
    var queued = S.tasks.filter(function (t) { return t.state === "queued"; });
    var ph = pigeonholes(3, 2, 70, 62, 48, queued);
    var px = 1188, py = floorB - ph.h;
    s += g(px, py, 1, ph.svg);
    queued.forEach(function (t, i) { var c = ph.cells[i]; spots.push({ id: t.id, kind: "task", x: px + c.x, y: py + c.y, w: c.w, h: c.h }); });
    // front row: in-tray, three desks, the hatch, the cabinet, the door
    var n = S.needs.length;
    s += g(16, floorF - 16 - 318 * 1.2, 1.2, inTray(n));
    spots.push({ id: "needs", kind: "needs", x: 24, y: floorF - 360, w: 200, h: 350 });
    ["005", "006", "007"].forEach(function (id, i) {
      var x = 250 + i * BW;
      s += g(x, oyF, K, A.bay(id, agentState(S, id), false));
      spots.push({ id: id, kind: "agent", x: x + 4, y: oyF - 30, w: BW - 8, h: 245 });
    });
    s += g(hx, hy, 1, hatch(0));
    spots.push({ id: "compose", kind: "compose", x: hx - 12, y: hy + 6, w: 226, h: 196 });
    s += g(1094, floorF - 44 - 180, 1, cabinet());
    spots.push({ id: "cabinet", kind: "cabinet", x: 1092, y: floorF - 236, w: 114, h: 192 });
    s += g(1244, floorF - 44 - 300, 1, door());
    spots.push({ id: "door", kind: "door", x: 1238, y: floorF - 350, w: 182, h: 306 });
    return { w: W, h: H, svg: s, spots: spots };
  }

  /* ---------- Phone: a tall section through the floors; all eight agents sit above the bottom strip ---------- */
  function tall(S) {
    /* 390 wide and 676 tall: exactly the screen above the 168-unit bottom strip, so nothing scrolls or hides. */
    var W = 390, H = 676, K = 0.78, KV = 0.74, BW = 150 * K, top = 100, FH = (H - top) / 3, s = "", spots = [];
    s += rect(0, 0, W, H, C.wall) + rect(0, 0, W, 8, C.skirting);
    // the wall strip: the clock, the four watches and the pigeonholes
    s += g(42, 52, 1, clock(30));
    S.watches.forEach(function (w, i) {
      var x = 84 + i * 50, y = 10;
      s += g(x, y, 0.52, signalBox(w));
      spots.push({ id: w.id, kind: "watch", x: x, y: y, w: 47, h: 80 });
    });
    var queued = S.tasks.filter(function (t) { return t.state === "queued"; });
    var ph = pigeonholes(2, 2, 46, 42, 0, queued), px = 286, py = 6;
    s += g(px, py, 1, ph.svg);
    queued.forEach(function (t, i) { var c = ph.cells[i]; spots.push({ id: t.id, kind: "task", x: px + c.x, y: py + c.y, w: c.w, h: c.h }); });
    function oyOf(f) { return top + (f + 1) * FH - 6 - 170 * K; }
    for (var f = 0; f < 3; f++) { var oy = oyOf(f); s += level(0, W, oy, K, oy + 170 * K) + platform(0, W, oy + 170 * K, 6); }
    // floor 0: Vesper's compact office, 001, 002
    var oy0 = oyOf(0), yF0 = oy0 + 152 * K, oyV = yF0 - 152 * KV;
    s += office(3, oy0 - 20, 148, 170 * K + 20, "none");
    s += g(2, oyV, KV, A.bay("vesper", agentState(S, "vesper"), false));
    spots.push({ id: "vesper", kind: "agent", x: 4, y: oyV - 24, w: 146, h: 150 });
    var rows = [[["001", 155], ["002", 272]], [["003", 0], ["004", BW], ["005", 2 * BW]], [["006", 0], ["007", BW]]];
    rows.forEach(function (row, r) {
      var oy = oyOf(r);
      row.forEach(function (it) {
        s += g(it[1], oy, K, A.bay(it[0], agentState(S, it[0]), false));
        spots.push({ id: it[0], kind: "agent", x: it[1] + 3, y: oy - 26, w: BW - 6, h: Math.min(158, H - 40 - (oy - 26)) });
      });
    });
    // floor 2, right: the door out and the cabinet
    var oy2 = oyOf(2), yF2 = oy2 + 152 * K;
    s += g(246, yF2 - 300 * 0.4, 0.4, door());
    spots.push({ id: "door", kind: "door", x: 240, y: yF2 - 124, w: 76, h: Math.min(124, H - 40 - (yF2 - 124)) });
    s += g(326, yF2 - 180 * 0.5, 0.5, cabinet());
    spots.push({ id: "cabinet", kind: "cabinet", x: 322, y: yF2 - 96, w: 64, h: Math.min(96, H - 40 - (yF2 - 96)) });
    return { w: W, h: H, svg: s, spots: spots };
  }

  /* ---------- Phone: the strip at the bottom, nearest the thumb ---------- */
  function dock(S) {
    var W = 390, H = 168, s = "", spots = [];
    s += rect(0, 0, W, H, C.wall) + rect(0, 0, W, 3, C.skirting);
    s += rect(0, 128, W, 40, C.floor) + rect(0, 124, W, 5, C.skirting);
    s += g(10, -14, 0.66, inTray(S.needs.length));
    spots.push({ id: "needs", kind: "needs", x: 10, y: 4, w: 150, h: 160 });
    s += g(196, 24, 0.86, hatch(30));
    spots.push({ id: "compose", kind: "compose", x: 184, y: 8, w: 200, h: 156 });
    return { w: W, h: H, svg: s, spots: spots };
  }

  window.SCENE = { wide: wide, tall: tall, dock: dock };
})();
