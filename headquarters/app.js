/* Headquarters: the board as a cutaway building. Content from ../shared/data.js (window.BOARD), art from art.js. */
(function () {
  "use strict";
  var B = window.BOARD, H = window.HQART, C = H.C, P = H.P;
  var NS = "http://www.w3.org/2000/svg";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- state ---------- */
  /* w04: "pending" until he confirms, then "on"; "off" if he discards it. t: what his answers did to each task. */
  var S = { agent: {}, now: {}, since: {}, resolved: {}, w04: "pending", t: {}, walk: null };
  B.agents.forEach(function (a) { S.agent[a.id] = a.state; });
  var undoStack = [];
  var KEYS = ["agent", "now", "since", "resolved", "w04", "t"];
  function snap() { var o = {}; KEYS.forEach(function (k) { o[k] = S[k]; }); return JSON.stringify(o); }
  function restore(j) { var o = JSON.parse(j); KEYS.forEach(function (k) { S[k] = o[k]; }); }
  /* a task as it stands now: the data, with whatever his answers changed */
  function task(id) {
    var b = B.task(id), o = S.t[id];
    if (!b || !o) return b;
    var m = {}, k;
    for (k in b) m[k] = b[k];
    for (k in o) m[k] = o[k];
    return m;
  }
  function tasks(pred) { return B.tasks.map(function (t) { return task(t.id); }).filter(pred); }
  function isFailed(t) { return ["retrying", "gave_up", "refused"].indexOf(t.state) >= 0; }
  function nextFor(id) { return tasks(function (t) { return t.state === "next" && t.nextAgent === id; }); }
  function needs() { return B.needsMe.filter(function (n) { return !S.resolved[n.id]; }); }
  function needFor(agentId) {
    var name = agentId === "vesper" ? "Vesper" : agentId;
    return needs().filter(function (n) { return n.from === name; })[0] || null;
  }
  function name(id) { return id === "vesper" ? "Vesper" : id; }
  var WORKERS = ["001", "002", "003", "004", "005", "006", "007"];

  /* ---------- layouts: the same parts, arranged for a wide or a tall screen ---------- */
  var FLOOR = { work: "#e6d5b5", dispatch: "#ddcba9", office: "#c9ad86", bunk: "#d9d6c3", counter: "#ecdfc5", deck: "#9aa39f" };
  var WALL = "#cfd8d3";

  function wide() {
    return {
      kind: "wide", agentScale: 1.15, wallH: 64, instScale: 1.4,
      storeys: [{ z: 0, X: 370, Y: 380,
        floors: [["work", 0, 0, 250, 200, 25], ["dispatch", 250, 0, 370, 200, 25], ["office", 0, 200, 140, 380, 0], ["bunk", 140, 200, 290, 380, 25], ["counter", 290, 200, 370, 380, 20]],
        parts: [[0, 198, 140, 202, 26], [138, 200, 142, 340, 26], [138, 372, 142, 380, 26], [140, 198, 222, 202, 8], [250, 198, 290, 202, 8], [315, 198, 370, 202, 8],
          [248, 0, 252, 80, 8], [248, 128, 252, 200, 8], [288, 202, 292, 280, 8], [288, 322, 292, 380, 8]],
        doorway: [140, 340, 372],
        desks: { "001": [18, 24], "002": [78, 24], "003": [138, 24], "004": [192, 24], "005": [18, 116], "006": [78, 116], "007": [138, 116] },
        beds: { "001": [160, 214], "002": [160, 250], "003": [160, 286], "004": [160, 322], "005": [234, 214], "006": [234, 250] },
        vesperDesk: [34, 250], rug: [20, 222, 100, 128], window: [300, 54, 64, 30], shelf: [0, 312, 40, 42],
        plants: [[124, 220], [14, 184], [272, 362]],
        vesperWait: [158, 362],
        counter: [334, 222, 130], waitSpots: [[316, 300], [316, 272], [316, 328]], pile: [334.5, 230], post: [358, 366],
        parcels: [272, 140], parcelStep: 16, archive: [262, 2], crate: [344, 16], door: [314, 42], clock: [96, 56],
        tower: [230, -60, 140, 54, 80], instruments: [[252, -32], [286, -32], [320, -32], [354, -32]]
      }]
    };
  }
  function tall() {
    return {
      kind: "tall", agentScale: 1.4, wallH: 56, instScale: 1.3,
      storeys: [
        { z: 590, X: 168, Y: 46, roof: true, instruments: [[22, 24], [62, 24], [102, 24], [142, 24]] },
        { z: 404, X: 214, Y: 112, floors: [["work", 0, 0, 214, 112, 26]],
          desks: { "001": [6, 6], "002": [56, 6], "003": [106, 6], "004": [156, 6], "005": [6, 70], "006": [56, 70], "007": [106, 70] },
          parcels: [151, 97], parcelStep: 25 },
        { z: 196, X: 170, Y: 140, floors: [["bunk", 0, 0, 170, 140, 28]],
          beds: { "001": [12, 8], "002": [12, 40], "003": [12, 72], "004": [12, 104], "005": [100, 8], "006": [100, 40] },
          plants: [[156, 126]], clock: [18, 50] },
        { z: 0, X: 180, Y: 140, floors: [["office", 0, 0, 80, 140, 0], ["counter", 80, 0, 180, 140, 30]],
          parts: [[78, 0, 82, 98, 24], [78, 132, 82, 140, 24]], doorway: [80, 98, 132],
          vesperDesk: [12, 34], rug: [6, 20, 66, 104], window: [96, 46, 34, 24],
          plants: [[64, 12]], vesperWait: [95, 118],
          counter: [150, 36, 84], waitSpots: [[132, 88], [132, 62], [132, 110]], pile: [150.5, 42], post: [172, 132],
          archive: [88, 2], crate: [160, 10], door: [134, 42] }
      ]
    };
  }

  /* ---------- building the scene ---------- */
  var L = null, items, base, seats, spots;
  function f(n) { return +(+n).toFixed(2); }
  function add(key, x, y, z, svg) { items.push({ k: key, s: H.place(x, y, z, svg) }); }
  function tiles(x0, y0, x1, y1, c, step, z) {
    var s = H.floorPatch(x0, y0, x1, y1, c), line = H.shade(c, 0.07);
    if (step) {
      for (var x = x0 + step; x < x1 - 0.1; x += step) s += '<path d="M' + P(x, y0, 0.06) + "L" + P(x, y1, 0.06) + '" stroke="' + line + '" stroke-width=".7"/>';
      for (var y = y0 + step; y < y1 - 0.1; y += step) s += '<path d="M' + P(x0, y, 0.06) + "L" + P(x1, y, 0.06) + '" stroke="' + line + '" stroke-width=".7"/>';
    }
    return H.place(0, 0, z, s);
  }
  function agentLabel(id) {
    var st = S.agent[id], a = B.agent(id);
    var words = { working: "working", asleep: "asleep", waiting: "waiting for you", offline: "not connected" }[st];
    var nx = nextFor(id);
    return name(id) + ", " + words + (st === "asleep" && a.nextWake ? ", wakes at " + B.clock(a.nextWake) : "") + (nx.length ? ", with a file waiting on its desk" : "");
  }

  function build() {
    items = []; base = []; seats = {}; spots = {};
    H.setAgentScale(L.agentScale);
    var K = L.agentScale, WH = L.wallH;
    var waiting = ["vesper"].concat(WORKERS).filter(function (id) { return S.agent[id] === "waiting" && !(S.walk && S.walk.id === id); });
    var atCounter = waiting.filter(function (id) { return id !== "vesper"; });

    L.storeys.forEach(function (st) {
      var z = st.z;
      if (st.roof) { roof(st); return; }
      /* tower behind the right wall (wide layout only) */
      if (st.tower) {
        var t = st.tower, tz = t[4];
        base.push(H.place(0, 0, z, H.box(t[0], t[1], 0, t[2], t[3], tz, "#b8c4bf", { top: FLOOR.deck, left: "#b8c4bf", right: "#9eaba6" })));
        st.instruments.forEach(function (p, i) { base.push(H.place(p[0], p[1], z + tz, instrument(i))); });
        base.push(H.place(t[0], t[1], z + tz, H.railing(t[2], t[3])));
      }
      base.push(H.place(0, 0, z, H.slab(0, 0, st.X, st.Y, "#e9dcc2", 12, 0)));
      (st.floors || []).forEach(function (fl) { base.push(tiles(fl[1], fl[2], fl[3], fl[4], FLOOR[fl[0]], fl[5], z)); });
      base.push(H.place(0, 0, z, H.wallLeft(0, st.Y, WH, WALL)));
      base.push(H.place(0, 0, z, H.wallRight(0, st.X, WH, WALL)));
      if (st.window) base.push(H.place(0, 0, z, H.onWallLeft(st.window[0], st.window[1], H.windowPane(st.window[2], st.window[3]))));
      if (st.clock) base.push(H.place(0, 0, z, H.onWallRight(st.clock[0], st.clock[1], '<g transform="translate(16,16) scale(1.45)">' + H.wallClock(14, 32) + "</g>")));
      if (st.door) base.push(H.place(0, 0, z, '<a href="../index.html" class="hq-door" aria-label="All demos">' + H.onWallRight(st.door[0], st.door[1], H.door(24, st.door[1], true)) + "</a>"));
      if (st.rug) base.push(H.place(st.rug[0], st.rug[1], z, H.rug(st.rug[2], st.rug[3], "#6f7f78")));

      /* partitions, cut into short pieces so they sort with the furniture */
      (st.parts || []).forEach(function (p) {
        var alongY = (p[3] - p[1]) > (p[2] - p[0]), len = alongY ? p[3] - p[1] : p[2] - p[0], n = Math.max(1, Math.round(len / 18));
        for (var i = 0; i < n; i++) {
          var a = alongY ? [p[0], p[1] + len * i / n, p[2], p[1] + len * (i + 1) / n] : [p[0] + len * i / n, p[1], p[0] + len * (i + 1) / n, p[3]];
          add((a[0] + a[2]) / 2 + (a[1] + a[3]) / 2, 0, 0, z, H.part(a[0], a[1], a[2], a[3], p[4], WALL));
        }
      });
      if (st.doorway) {
        var d = st.doorway;
        add(d[0] + d[1], 0, 0, z, H.box(d[0] - 2, d[1] - 2, 0, 4, 4, 46, C.char));
        var pw = d[2] - d[1] - 4;
        add(d[0] + d[2], 0, 0, z, H.box(d[0] - 2, d[2] - 2, 0, 4, 4, 46, C.char) + H.box(d[0] - 2, d[1] - 2, 46, 4, d[2] - d[1] + 4, 4, C.char) +
          "<g " + H.onRight(d[0] + 2, d[2] - 2, 49) + '><rect width="' + pw + '" height="9" rx="1.5" fill="#c9a24a"/><text x="' + pw / 2 + '" y="7" text-anchor="middle" font-family="\'Barlow Condensed\',sans-serif" font-weight="700" font-size="7.4" fill="#2a2b30">Vesper</text></g>');
      }

      /* the work floor */
      Object.keys(st.desks || {}).forEach(function (id) {
        var p = st.desks[id], s = S.agent[id], at = s === "working" && !(S.walk && S.walk.id === id);
        var o = { hit: "agent:" + id, file: nextFor(id).length > 0 };
        if (S.agent[id] === "offline") o.empty = true; else if (!at) o.away = true;
        var svg = H.desk(id, o);
        if (!at) svg = H.hit("agent:" + id, svg);
        add(p[0] + p[1] + 39, p[0], p[1], z, svg);
        seats[id] = [p[0] + 27, p[1] + 17, z + 9.4, K];
      });
      /* the bunk room */
      Object.keys(st.beds || {}).forEach(function (id) {
        var p = st.beds[id], a = B.agent(id), asleep = S.agent[id] === "asleep", w = a.nextWake;
        var svg = H.bed(id, { empty: !asleep, wake: asleep && w ? [+w.slice(11, 13), +w.slice(14, 16)] : null });
        if (asleep) svg = H.hit("agent:" + id, svg);
        add(p[0] + p[1] + 37, p[0], p[1], z, svg);
      });
      /* Vesper's office */
      if (st.vesperDesk) {
        var vd = st.vesperDesk, vw = S.agent.vesper === "working" && !(S.walk && S.walk.id === "vesper");
        add(vd[0] + vd[1] + 50, vd[0], vd[1], z, H.vesperDesk({ working: vw, hit: "agent:vesper", k: K, file: nextFor("vesper").length > 0 }));
        seats.vesper = [vd[0] + 33, vd[1] + 24, z + 11, K];
        spots.vesper = [st.vesperWait[0], st.vesperWait[1], z];
        if (waiting.indexOf("vesper") >= 0) add(st.vesperWait[0] + st.vesperWait[1], st.vesperWait[0], st.vesperWait[1], z, H.waiter("vesper", K, "agent:vesper"));
      }
      if (st.shelf) add(st.shelf[1] + 24, 0, st.shelf[1], z, H.bookshelf(st.shelf[2], st.shelf[3]));
      (st.plants || []).forEach(function (p) { add(p[0] + p[1], p[0], p[1], z, H.plant()); });

      /* the front counter */
      if (st.counter) {
        var c = st.counter, n = needs().length;
        st.waitSpots.forEach(function (sp, i) { spots["spot" + i] = [sp[0], sp[1], z + 8]; });
        atCounter.forEach(function (id, i) {
          var sp = st.waitSpots[i % st.waitSpots.length];
          spots[id] = [sp[0], sp[1], z + 8];
          add(sp[0] + sp[1], sp[0], sp[1], z, H.waiter(id, K, "agent:" + id, 8));
        });
        add(c[0] + 6 + c[1] + c[2] / 2, c[0], c[1], z, H.counterBody(c[2], atCounter.length > 0) +
          H.place(st.pile[0] - c[0], st.pile[1] - c[1], 15, H.hit("needs", H.pile(n), n ? "hq-pile" : "")));
        add(st.post[0] + st.post[1], st.post[0], st.post[1], z, H.hit("compose", H.postbox()));
      }
      if (st.parcels) {
        var q = tasks(function (t) { return t.state === "queued"; }).map(function (t) { return t.id; });
        q.forEach(function (id, i) {
          var x = st.parcels[0] + i * st.parcelStep, y = st.parcels[1] - i * st.parcelStep;
          add(x + y + 12, x, y, z, H.parcelRow([id], 0));
        });
      }
      if (st.archive) {
        var cols = tasks(function (t) { return t.state === "done"; }).map(function (t) { return t.agent ? H.AG[t.agent].c : C.creamShade; });
        add(st.archive[0] + st.archive[1] + 20, st.archive[0], st.archive[1], z, H.hit("done", H.archive(cols)));
      }
      if (st.crate) add(st.crate[0] + st.crate[1] + 16, st.crate[0], st.crate[1], z, H.hit("failed", H.failedCrate(tasks(isFailed).length)));
    });

    items.sort(function (a, b) { return a.k - b.k; });
    return base.join("") + items.map(function (i) { return i.s; }).join("");
  }
  function instrument(i) {
    var w = B.watches[i];
    var svg = w.id === "W-04" && S.w04 === "off" ? H.box(-6, -6, 0, 12, 12, 3, "#8a8d90", { top: "#a2a5a7" }) : w.id === "W-04" && S.w04 === "pending" ? H.covered() : w.health === "late" ? H.beacon(10, 0) : i === 0 || w.id === "W-04" ? H.dish("ok") : H.scope("ok");
    return H.hit("watch:" + w.id, '<g transform="scale(' + (L.instScale || 1) + ')">' + svg + "</g>");
  }
  function roof(st) {
    var z = st.z;
    base.push(H.place(0, 0, z, H.box(0, 0, -8, st.X, st.Y, 8, "#b8c4bf", { top: FLOOR.deck, left: "#a9b6b1", right: "#94a29d" })));
    base.push(H.place(0, 0, z, H.box(-3, 0, 0, 3, st.Y, 10, C.char) + H.box(0, -3, 0, st.X, 3, 10, C.char)));
    st.instruments.forEach(function (p, i) { base.push(H.place(p[0], p[1], z, instrument(i))); });
    base.push(H.place(0, 0, z, H.railing(st.X, st.Y)));
  }

  /* ---------- render ---------- */
  var stage = document.getElementById("stage"), svgEl = document.getElementById("scene"), hits = document.getElementById("hits");
  function render() {
    var want = window.innerWidth < 720 ? "tall" : "wide";
    if (!L || L.kind !== want) L = want === "tall" ? tall() : wide();
    document.body.dataset.layout = L.kind;
    svgEl.innerHTML = '<g id="world">' + build() + "</g>";
    var bb = svgEl.querySelector("#world").getBBox(), pad = 8;
    svgEl.setAttribute("viewBox", [f(bb.x - pad), f(bb.y - pad), f(bb.width + pad * 2), f(bb.height + pad * 2)].join(" "));
    if (L.kind === "tall") svgEl.style.aspectRatio = (bb.width + pad * 2) + " / " + (bb.height + pad * 2);
    else svgEl.style.aspectRatio = "";
    placeHits();
  }
  function hitLabel(id) {
    var p = id.split(":");
    if (p[0] === "agent") return agentLabel(p[1]);
    if (p[0] === "watch") {
      var w = B.watch(p[1]);
      var st = w.health === "late" ? "late: its 10:00 run has sat unclaimed for 4 h 32 min" : w.id === "W-04" && S.w04 === "pending" ? "not started, under a cover" : w.id === "W-04" && S.w04 === "off" ? "discarded" : "running";
      return "Watch " + w.id + ", " + w.name + ", " + st;
    }
    if (p[0] === "task") { var t = task(p[1]); return "Parcel " + t.id + ", " + t.title + ", waiting for a worker"; }
    if (id === "needs") { var n = needs().length; return n ? n + (n === 1 ? " thing needs you" : " things need you") : "Nothing needs you"; }
    if (id === "compose") return "Give work";
    if (id === "done") return "Finished work";
    if (id === "failed") { var nf = tasks(isFailed).length; return nf ? "Failed work, " + nf + " tasks" : "Failed work, empty"; }
    if (id === "done") return "Finished work";
    return id;
  }
  function placeHits() {
    var sr = stage.getBoundingClientRect();
    var groups = {};
    Array.prototype.forEach.call(svgEl.querySelectorAll("[data-hit]"), function (g) {
      var id = g.getAttribute("data-hit"), r = g.getBoundingClientRect();
      (groups[id] = groups[id] || []).push(r);
    });
    var keep = {};
    var list = [];
    Object.keys(groups).forEach(function (id) {
      groups[id].forEach(function (r, i) {
        var minS = 44, w = Math.max(r.width, minS), h = Math.max(r.height, minS);
        list.push({ id: id, key: id + "#" + i, x: r.left - sr.left + (r.width - w) / 2, y: r.top - sr.top + (r.height - h) / 2, w: w, h: h });
      });
    });
    list.sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
    var existing = {};
    Array.prototype.forEach.call(hits.children, function (b) { existing[b.dataset.key] = b; });
    list.forEach(function (o) {
      var b = existing[o.key];
      if (!b) {
        b = document.createElement("button");
        b.type = "button"; b.className = "hit"; b.dataset.key = o.key; b.dataset.hit = o.id;
        b.addEventListener("click", function () { go(routeFor(o.id), b); });
        b.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse" && /^(agent|watch):/.test(o.id)) preview(o.id, b); });
        b.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") unpreview(); });
      }
      b.setAttribute("aria-label", hitLabel(o.id));
      b.style.cssText = "left:" + f(o.x) + "px;top:" + f(o.y) + "px;width:" + f(o.w) + "px;height:" + f(o.h) + "px";
      hits.appendChild(b);
      keep[o.key] = 1;
    });
    Object.keys(existing).forEach(function (k) { if (!keep[k]) existing[k].remove(); });
  }
  function routeFor(id) {
    var p = id.split(":");
    if (p[0] === "agent") return "#agent=" + p[1];
    if (p[0] === "watch") return "#watch=" + p[1];
    if (p[0] === "task") return "#task=" + p[1];
    if (id === "compose") return "#give";
    return "#" + id;
  }

  /* ---------- the walk back to work ---------- */
  function walk(id, done) {
    var from = spots[id], to = seats[id];
    if (!from || !to || reduce.matches) { done(); return; }
    S.walk = { id: id };
    render();
    var g = document.createElementNS(NS, "g");
    g.innerHTML = '<g class="hq-walker"><g transform="scale(' + L.agentScale + ')">' + H.creature(id, "front") + "</g></g>";
    svgEl.querySelector("#world").appendChild(g);
    var t0 = performance.now(), T = 1300;
    (function step(t) {
      var k = Math.min(1, (t - t0) / T), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      var x = from[0] + (to[0] - from[0]) * e, y = from[1] + (to[1] - from[1]) * e, z = from[2] + (to[2] - from[2]) * e;
      var p = P(x, y, z), hop = Math.abs(Math.sin(k * Math.PI * 6)) * 3;
      g.setAttribute("transform", "translate(" + f(p[0]) + "," + f(p[1] - hop) + ")");
      if (k < 1) requestAnimationFrame(step); else { S.walk = null; done(); }
    })(t0);
  }

  /* ---------- answering: every answer moves its task somewhere he can see, and one Undo puts it all back ---------- */
  var toastEl = document.getElementById("toast"), notice = null, noticeTimer = null;
  function doUndo() {
    if (undoStack.length) { restore(undoStack.pop()); render(); }
    notice = null; hideToast(); refreshCard();
  }
  function undoBar() {
    var d = document.createElement("div"); d.className = "undo"; d.setAttribute("role", "status");
    var sp = document.createElement("span"); sp.textContent = notice; d.appendChild(sp);
    var u = document.createElement("button"); u.type = "button"; u.textContent = "Undo"; u.addEventListener("click", doUndo); d.appendChild(u);
    return d;
  }
  var noticeRoute = null;
  function announce(msg) {
    notice = msg; noticeRoute = current && !card.hidden && !previewing ? current : null;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { notice = null; hideToast(); var b = cardBody.querySelector(".undo"); if (b) b.remove(); }, 9000);
    if (current && !card.hidden && !previewing) { hideToast(); refreshCard(); }
    else { toastEl.innerHTML = ""; toastEl.appendChild(undoBar()); toastEl.hidden = false; }
  }
  function hideToast() { toastEl.hidden = true; }
  var nowIso = B.now;
  function ev(who, what, text) { return { at: nowIso, who: who, what: what, text: text || "" }; }
  function setTask(id, o) {
    var prev = S.t[id] || {}, m = {}, k;
    for (k in prev) m[k] = prev[k];
    for (k in o) if (k !== "add") m[k] = o[k];
    m.add = (prev.add || []).concat(o.add || []);
    S.t[id] = m;
  }
  function lanternResult(headcount) {
    var r = JSON.parse(JSON.stringify(B.task("T-0414").result));
    r.fields = r.fields.filter(function (f) { return f.label !== "Headcount"; });
    if (headcount) r.fields.push({ label: "Headcount", value: headcount });
    return r;
  }
  function answer(nid, opt) {
    var n = B.needsMe.filter(function (x) { return x.id === nid; })[0];
    if (nid === "N-2" && opt === "Show me the draft") { showDraft(); return; }
    if (nid === "N-5" && opt === "Edit") { go("#compose=edit"); return; }
    undoStack.push(snap());
    S.resolved[nid] = opt;
    var who = null, msg = n.title.replace(/\?$/, "") + ": " + opt + ".";
    if (nid === "N-1") {
      who = "004";
      S.now["004"] = opt === "Research both" ? "Researching both companies called Orrin, as you asked." : "Researching " + opt + ", as you chose.";
      setTask("T-0415", { state: "working", progress: S.now["004"], add: [ev("You", "Answered", opt + "."), ev("004", "Back at work", S.now["004"])] });
    }
    if (nid === "N-2") {
      who = "vesper";
      S.now.vesper = "Putting " + opt + " into the reply to Ines Marchetti and sending it from your account.";
      setTask("T-0412", { state: "working", progress: S.now.vesper, add: [ev("You", "Chose", opt + "."), ev("vesper", "Sending", "Fills in the time and sends the reply from your account.")] });
    }
    if (nid === "N-3") {
      if (opt === "Give it to Vesper") { setTask("T-0409", { state: "next", nextAgent: "vesper", progress: "On Vesper's desk. It can sign in as you.", add: [ev("You", "Gave it to Vesper"), ev("vesper", "Next", "On Vesper's desk; it starts when it checks in.")] }); msg = "Fennel Gym is on Vesper's desk."; }
      if (opt === "Try again") { setTask("T-0409", { state: "queued", progress: "Back on the shelf for any worker.", add: [ev("You", "Try again"), ev("Board", "Queued", "Waiting for a worker again.")] }); msg = "Fennel Gym is back on the shelf."; }
      if (opt === "Drop it") { setTask("T-0409", { state: "dropped", progress: "Dropped. Off the board.", add: [ev("You", "Dropped", "Off the board.")] }); msg = "Fennel Gym dropped."; }
    }
    if (nid === "N-4") {
      if (opt === "Send it back to 003") { setTask("T-0414", { state: "next", nextAgent: "003", progress: "Back with 003 to fix the headcount.", add: [ev("You", "Sent it back to 003"), ev("003", "Next", "On 003's desk, after Tidewater Labs.")] }); msg = "Lantern Systems is on 003's desk."; }
      else {
        var hc = opt === "Send it as 50" ? "50" : null;
        setTask("T-0414", { state: "done", finished: nowIso, error: null, result: lanternResult(hc), progress: "Delivered to the research notebook.",
          add: [ev("You", opt), ev("Notebook", "Accepted", hc ? "Headcount sent as 50." : "Sent without a headcount.")] });
        msg = "Lantern Systems delivered.";
      }
    }
    if (nid === "N-5") {
      if (opt === "Confirm") { S.w04 = "on"; setTask("T-0423", { state: "done", finished: nowIso, progress: "Confirmed. Watch W-04 starts at 18:00.", add: [ev("You", "Confirmed"), ev("Board", "Watch W-04 started", "First check at 18:00, then every 6 hours.")] }); msg = "Watch W-04 started. First check at 18:00."; }
      if (opt === "Discard") { S.w04 = "off"; setTask("T-0423", { state: "dropped", progress: "Discarded. Nothing will run.", add: [ev("You", "Discarded", "Nothing will run.")] }); msg = "Pinecrest watch discarded."; }
    }
    if (who) {
      S.since[who] = nowIso;
      S.agent[who] = "working";
      walk(who, function () { render(); refreshCard(); });
    } else render();
    announce(msg);
  }
  function confirmWatch() {
    if (!S.resolved["N-5"]) { answer("N-5", "Confirm"); return; }
    if (S.w04 === "on") { announce("Watch W-04 is already running."); return; }
    undoStack.push(snap()); S.w04 = "on"; render(); announce("Watch W-04 started. First check at 18:00.");
  }

  /* ---------- cards ---------- */
  var card = document.getElementById("card"), cardBody = document.getElementById("card-body");
  var current = null, opener = null, previewing = false, draftOpen = false, composeState = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d; }
  function btn(label, fn, cls) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = label; if (cls) b.className = cls;
    b.addEventListener("click", fn); return b;
  }
  function answerButtons(n) {
    var row = document.createElement("div"); row.className = "acts";
    n.options.forEach(function (o, i) { row.appendChild(btn(o, function () { answer(n.id, o); }, i === 0 ? "primary" : "")); });
    return row;
  }
  function nextLine(id) {
    var nx = nextFor(id);
    if (!nx.length) return null;
    var row = document.createElement("div"); row.className = "next";
    row.appendChild(el('<span class="muted small">Next on its desk</span>').firstChild);
    nx.forEach(function (t) { row.appendChild(btn(t.title, function () { go("#task=" + t.id); }, "row")); });
    return row;
  }

  function agentCard(id) {
    var a = B.agent(id);
    if (!a) return notFound("There is no agent called " + id + " on the board.");
    var st = S.agent[id], frag = document.createDocumentFragment();
    var dot = { working: "Working", asleep: "Asleep", waiting: "Waiting for you", offline: "Not connected" }[st];
    frag.appendChild(el('<p class="kicker' + (st === "waiting" ? " hot" : "") + '">' + dot + "</p><h2>" + esc(name(id)) + "</h2>"));
    var now = S.now[id] || a.now, since;
    if (st === "working") since = "Since " + B.clock(S.since[id] || a.since) + ", " + (S.since[id] ? "just now" : B.ago(a.since)) + ".";
    else if (st === "waiting") since = "Waiting since " + B.clock(a.since) + ", " + B.ago(a.since) + ".";
    else if (st === "asleep") since = "Wakes " + B.until(a.nextWake) + ". Last checked in " + B.ago(a.lastCheckIn) + ".";
    else since = "Its desk is set up and still wrapped.";
    frag.appendChild(el("<p>" + esc(now) + '</p><p class="muted">' + esc(since) + "</p>"));
    var nl = nextLine(id); if (nl) frag.appendChild(nl);
    var n = st === "waiting" ? needFor(id) : null;
    if (n) frag.appendChild(answerButtons(n));
    else if (st === "working" && a.taskId) {
      var row = document.createElement("div"); row.className = "acts";
      row.appendChild(btn("Open " + a.taskId, function () { go("#task=" + a.taskId); }, "primary")); frag.appendChild(row);
    }
    return frag;
  }
  function watchCard(id) {
    var w = B.watch(id.toUpperCase());
    if (!w) return notFound("There is no watch " + id + " on the board.");
    var frag = document.createDocumentFragment(), late = w.health === "late", w4 = w.id === "W-04" ? S.w04 : null;
    var kick = late ? "Late" : w4 === "pending" ? "Not started" : w4 === "off" ? "Discarded" : "Running";
    frag.appendChild(el('<p class="kicker' + (late ? " hot" : "") + '">' + kick + " · " + w.id + "</p><h2>" + esc(w.name) + "</h2>"));
    frag.appendChild(el("<p>" + esc(w.then) + "</p>"));
    if (late) frag.appendChild(el('<p class="warn">' + esc(w.warning) + "</p>"));
    else if (w4 === "pending") frag.appendChild(el('<p class="muted">Every ' + esc(w.every) + ". Waiting for you to confirm.</p>"));
    else if (w4 === "on") frag.appendChild(el('<p class="muted">Every ' + esc(w.every) + ". First check at 18:00.</p>"));
    else if (w4 === "off") frag.appendChild(el('<p class="muted">You discarded it. It will not run.</p>'));
    else frag.appendChild(el('<p class="muted">Every ' + esc(w.every) + ". Last ran " + B.ago(w.lastRun) + ": " + esc(w.lastFound) + "</p>"));
    if (w4 === "pending") { var row = document.createElement("div"); row.className = "acts"; row.appendChild(btn("Confirm", confirmWatch, "primary")); frag.appendChild(row); }
    return frag;
  }
  function needsCard() {
    var frag = document.createDocumentFragment(), list = needs();
    if (draftOpen) return draftView();
    frag.appendChild(el('<p class="kicker hot">Needs you</p><h2>' + (list.length ? list.length + " to answer" : "Nothing left") + "</h2>"));
    if (!list.length) { frag.appendChild(el('<p class="muted">The pile is empty.</p>')); return frag; }
    var ul = document.createElement("ul"); ul.className = "needs";
    list.forEach(function (n) {
      var li = document.createElement("li");
      li.appendChild(el('<p class="q">' + esc(n.title) + '</p><p class="muted small">' + esc(n.from) + ", " + B.ago(n.since) + "</p>"));
      li.appendChild(answerButtons(n));
      ul.appendChild(li);
    });
    frag.appendChild(ul);
    return frag;
  }
  function showDraft() { draftOpen = true; refreshCard(); }
  function draftView() {
    var d = B.task("T-0412").draft, frag = document.createDocumentFragment();
    frag.appendChild(el('<p class="kicker">Vesper\'s draft · not sent</p><h2>' + esc(d.subject) + '</h2><p class="muted small">To ' + esc(d.to) + "</p>"));
    var body = d.paragraphs.map(function (p) { return "<p>" + esc(p).replace("[time]", '<span class="blank" aria-label="time still to choose">&nbsp;</span>') + "</p>"; }).join("");
    frag.appendChild(el('<div class="letter">' + body + "</div>"));
    var row = document.createElement("div"); row.className = "acts";
    if (!S.resolved["N-2"]) {
      row.appendChild(btn("Tuesday 10:00", function () { draftOpen = false; answer("N-2", "Tuesday 10:00"); }, "primary"));
      row.appendChild(btn("Thursday 15:30", function () { draftOpen = false; answer("N-2", "Thursday 15:30"); }));
    }
    row.appendChild(btn("Back", function () { draftOpen = false; refreshCard(); }, "ghost"));
    frag.appendChild(row);
    return frag;
  }
  function listCard(kind) {
    var frag = document.createDocumentFragment();
    var done = kind === "done";
    var ts = tasks(done ? function (t) { return t.state === "done"; } : isFailed);
    frag.appendChild(el('<p class="kicker">' + (done ? "Finished today" : "Went wrong") + "</p><h2>" + (ts.length ? ts.length + (done ? " done" : " failed") : "Nothing failed") + "</h2>"));
    if (!ts.length) frag.appendChild(el('<p class="muted">The crate is empty.</p>'));
    var ul = document.createElement("ul"); ul.className = "rows";
    ts.forEach(function (t) {
      var li = document.createElement("li");
      var word = { done: "by " + (t.agent ? name(t.agent) : "the board") + ", " + B.clock(t.finished), retrying: "trying again at " + B.clock(t.retryAt), gave_up: "gave up", refused: "refused" }[t.state];
      li.appendChild(btn("", function () { go("#task=" + t.id); }, "row"));
      li.firstChild.innerHTML = "<span>" + esc(t.title) + '</span><span class="muted small">' + esc(word) + "</span>";
      ul.appendChild(li);
    });
    frag.appendChild(ul);
    return frag;
  }
  /* A task's story: only the times the data has for it, then what his answers did (at 14:32). */
  function timelineFor(t) {
    var o = B.task(t.id);
    var d = B.detail.taskId === o.id ? B.detail : B.detailFailed.taskId === o.id ? B.detailFailed : null;
    var tl;
    if (d) tl = d.timeline.map(function (s) { return { at: s.at, who: s.who, what: s.what, text: s.text.replace("Moved to Needs me.", "Moved to the counter, to wait for you.") }; });
    else {
      tl = [{ at: o.created, who: o.from, what: "Created", text: "" }];
      if (o.state === "working") {
        tl.push({ at: null, who: o.agent, what: "Picked up", text: "Attempt " + o.attempt + "." }, { at: null, who: o.agent, what: "Now", text: o.progress });
        if (o.leaseUntil) tl.push({ at: o.leaseUntil, who: "Board", what: "Lease ends", text: "Another worker may take it after this." });
      }
      if (o.state === "waiting") { var n = B.needsMe.filter(function (x) { return x.taskId === o.id; })[0]; tl.push({ at: n.since, who: name(o.agent), what: "Asked you", text: n.title }); }
      if (o.state === "queued") tl.push({ at: o.created, who: "Board", what: "Queued", text: o.progress });
      if (o.state === "retrying") tl.push({ at: null, who: o.lastAgent, what: "Failed", text: o.error }, { at: o.retryAt, who: "Board", what: "Next try", text: "Attempt 3 of 3." });
      if (o.state === "refused") tl.push({ at: o.finished, who: o.agent, what: "Result", text: "Written and sent." }, { at: o.finished, who: "Notebook", what: "Refused", text: o.error });
      if (o.state === "done") tl.push({ at: o.finished, who: name(o.agent), what: "Delivered", text: o.progress });
      if (o.state === "confirm") tl.push({ at: o.created, who: "Board", what: "Read it", text: "Waiting for you to confirm." });
    }
    return tl.concat(t.add || []);
  }
  function taskCard(id) {
    var t = task(id.toUpperCase());
    if (!t) return notFound(id + " is not on the board.");
    var frag = document.createDocumentFragment();
    var stWord = { queued: "Waiting for a worker", working: "Working · " + name(t.agent), waiting: "Waiting for you", done: "Done" + (t.agent ? " · " + name(t.agent) : ""),
      retrying: "Failed, trying again", gave_up: "Gave up", refused: "Refused", confirm: "Waiting for you to confirm", next: "Next for " + name(t.nextAgent || ""), dropped: "Dropped" }[t.state];
    var hot = ["waiting", "gave_up", "refused", "confirm"].indexOf(t.state) >= 0;
    frag.appendChild(el('<p class="kicker' + (hot ? " hot" : "") + '">' + esc(t.id) + " · " + esc(stWord) + "</p><h2>" + esc(t.title) + "</h2>"));
    var ol = document.createElement("ol"); ol.className = "tl";
    timelineFor(t).forEach(function (s) {
      var bad = /Failed|Gave up|Refused|Dropped|Discarded/.test(s.what);
      ol.appendChild(el('<li class="' + (bad ? "bad" : "") + '"><span class="t">' + (s.at ? B.clock(s.at) : "") + '</span><span class="w"><b>' + esc(s.what) + "</b> " + esc(s.who ? name(s.who) : "") + (s.text ? '<br><span class="muted">' + esc(s.text) + "</span>" : "") + "</span></li>").firstChild);
    });
    frag.appendChild(ol);
    if (t.error && ["gave_up", "refused"].indexOf(t.state) >= 0) frag.appendChild(el('<p class="warn">' + esc(t.error) + "</p>"));
    var r = t.result;
    if (r && r.kind === "company") {
      var rows = r.fields.map(function (fl) { return "<tr" + (fl.problem ? ' class="bad"' : "") + "><th>" + esc(fl.label) + "</th><td>" + esc(fl.value) + "</td></tr>"; }).join("");
      var facts = r.facts.map(function (fc) { return "<li><b>" + esc(fc.claim) + "</b><q>" + esc(fc.quote) + '</q><span class="muted small">' + esc(fc.source) + "</span></li>"; }).join("");
      frag.appendChild(el('<h3>Result</h3><table class="fields">' + rows + '</table><ul class="facts">' + facts + "</ul>"));
    } else if (r && r.kind === "report") {
      frag.appendChild(el("<h3>" + esc(r.title) + "</h3>" + r.paragraphs.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") +
        (r.sources.length ? '<p class="muted small">' + r.sources.map(esc).join(" · ") + "</p>" : "")));
    }
    var n = B.needsMe.filter(function (x) { return x.taskId === t.id && !S.resolved[x.id]; })[0];
    if (n) frag.appendChild(answerButtons(n));
    return frag;
  }
  function composeCard(mode) {
    var c = B.compose, frag = document.createDocumentFragment();
    if (!composeState) composeState = { text: mode === "new" ? "" : c.typed, read: mode === true };
    if (!composeState.read) {
      frag.appendChild(el('<p class="kicker">Give work</p><h2>What needs doing?</h2>'));
      var form = document.createElement("form"); form.className = "compose";
      form.innerHTML = '<label class="sr" for="cmp">One sentence</label><textarea id="cmp" rows="3" placeholder="' + esc(c.placeholder) + '"></textarea>';
      form.querySelector("textarea").value = composeState.text;
      var row = document.createElement("div"); row.className = "acts";
      var sub = document.createElement("button"); sub.type = "submit"; sub.className = "primary"; sub.textContent = "Read it"; row.appendChild(sub);
      form.appendChild(row);
      form.addEventListener("submit", function (e) {
        e.preventDefault(); var v = form.querySelector("textarea").value.trim();
        if (!v) { form.querySelector("textarea").focus(); return; }
        composeState = { text: v, read: true }; refreshCard();
      });
      frag.appendChild(form);
      return frag;
    }
    var u = c.understood;
    if (composeState.text !== c.typed) frag.appendChild(el('<p class="mock">This mock-up always shows the same reading.</p>'));
    frag.appendChild(el('<p class="kicker">The board read it as</p><h2>' + esc(u.type) + ": " + esc(u.name) + "</h2>"));
    frag.appendChild(el('<table class="fields"><tr><th>Where</th><td>' + esc(u.watches) + "</td></tr><tr><th>How often</th><td>Every 6 hours, from 18:00</td></tr>" +
      "<tr><th>Who</th><td>Any worker, not Vesper</td></tr></table>"));
    frag.appendChild(el('<p class="warn soft">' + esc(u.unsure) + "</p>"));
    var more = el('<details class="more"><summary>More</summary><table class="fields"><tr><th>Looking for</th><td>' + esc(u.lookingFor) + "</td></tr><tr><th>Steps</th><td>" + esc(u.instructions) +
      "</td></tr><tr><th>Records</th><td>" + esc(u.resultFields.join(", ")) + "</td></tr><tr><th>Who</th><td>" + esc(u.whoCanTakeIt) + "</td></tr><tr><th>Then</th><td>" + esc(u.delivery) + "</td></tr></table></details>").firstChild;
    frag.appendChild(more);
    var row = document.createElement("div"); row.className = "acts";
    row.appendChild(btn("Confirm", function () { composeState = null; closeCard(); confirmWatch(); }, "primary"));
    row.appendChild(btn("Edit", function () { composeState.read = false; refreshCard(); }));
    row.appendChild(btn("Cancel", function () { composeState = null; closeCard(); }, "ghost"));
    frag.appendChild(row);
    return frag;
  }
  function notFound(msg) {
    var frag = document.createDocumentFragment();
    frag.appendChild(el('<p class="kicker">Not found</p><h2>Not on the board</h2><p>' + esc(msg) + "</p>"));
    return frag;
  }

  function contentFor(route) {
    var m;
    if ((m = /^#agent=(.+)$/.exec(route))) { var aid = decodeURIComponent(m[1]).toLowerCase(); return { body: agentCard(aid), anchor: "agent:" + aid }; }
    if ((m = /^#watch=(.+)$/.exec(route))) { var wid = decodeURIComponent(m[1]).toUpperCase(); return { body: watchCard(wid), anchor: "watch:" + wid }; }
    if ((m = /^#task=(.+)$/.exec(route))) return { body: taskCard(decodeURIComponent(m[1])), wide: true };
    if (route === "#needs") return { body: needsCard(), anchor: "needs" };
    if (route === "#compose") return { body: composeCard(true), anchor: "compose" };
    if (route === "#compose=edit") return { body: composeCard("edit"), anchor: "compose" };
    if (route === "#give") return { body: composeCard("new"), anchor: "compose" };
    if (route === "#done" || route === "#failed") return { body: listCard(route.slice(1)), anchor: route.slice(1) };
    return null;
  }
  function showCard(route, isPreview) {
    var c = contentFor(route);
    if (!c) { closeCardUI(); return; }
    previewing = !!isPreview;
    current = route;
    cardBody.innerHTML = "";
    cardBody.appendChild(c.body);
    if (notice && !previewing && route === noticeRoute) { cardBody.insertBefore(undoBar(), cardBody.firstChild); hideToast(); }
    card.classList.toggle("wide", !!c.wide);
    card.classList.toggle("mid", /^#(compose|give)/.test(route));
    var h2 = cardBody.querySelector("h2"); if (h2) h2.id = "card-title";
    card.classList.toggle("preview", previewing);
    card.hidden = false;
    positionCard(c.anchor);
    if (!previewing) {
      var first = /^#(compose=edit|give)$/.test(route) ? (cardBody.querySelector("textarea") || card) : card;
      if (fromKeys && !/^#(compose=edit|give)$/.test(route)) first = cardBody.querySelector("button.primary, button, textarea") || card;
      first.focus({ preventScroll: true });
    }
  }
  function refreshCard() { if (current && !card.hidden) showCard(current, previewing); }
  function positionCard(anchor) {
    var phone = L && L.kind === "tall";
    card.classList.toggle("sheet", phone);
    if (phone || !anchor || card.classList.contains("wide")) { card.style.left = card.style.top = ""; return; }
    var b = hits.querySelector('[data-hit="' + anchor + '"]');
    if (!b) { card.style.left = card.style.top = ""; return; }
    var r = b.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, m = 12;
    var x = r.right + m; if (x + cw > vw - m) x = r.left - m - cw; if (x < m) x = Math.max(m, Math.min(vw - cw - m, r.left + r.width / 2 - cw / 2));
    var y = r.top + r.height / 2 - ch / 2; y = Math.max(m, Math.min(vh - ch - m, y));
    card.style.left = Math.round(x) + "px"; card.style.top = Math.round(y) + "px";
  }
  /* a card that grows (its "More" opened) must stay inside the window */
  function keepCardInView() {
    if (card.hidden || card.classList.contains("sheet") || !card.style.top) return;
    var r = card.getBoundingClientRect(), vh = window.innerHeight, m = 12;
    if (r.bottom > vh - m) card.style.top = Math.max(m, Math.round(vh - r.height - m)) + "px";
  }
  card.addEventListener("toggle", keepCardInView, true);
  function closeCardUI() {
    card.hidden = true; current = null; previewing = false; draftOpen = false; composeState = null;
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }

  var fromKeys = false;
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " " || e.key === "Tab") fromKeys = true; }, true);
  document.addEventListener("pointerdown", function () { fromKeys = false; }, true);

  /* hover preview */
  var unTimer = null;
  function preview(id, b) {
    clearTimeout(unTimer);
    if (current && !previewing) return;
    showCard(routeFor(id), true);
  }
  function unpreview() {
    clearTimeout(unTimer);
    unTimer = setTimeout(function () { if (previewing && !card.matches(":hover")) closeCardUI(); }, 220);
  }
  card.addEventListener("pointerleave", function () { if (previewing) unpreview(); });
  card.addEventListener("pointerenter", function () { clearTimeout(unTimer); });
  card.addEventListener("click", function () { if (previewing && current) { var r = current; previewing = false; history.pushState({ hq: 1 }, "", r); card.classList.remove("preview"); } }, true);

  /* ---------- routing: every opened thing is a history entry; Back closes it ---------- */
  function go(route, from) {
    if (from) opener = from;
    draftOpen = false; composeState = null;
    if (location.hash === route) { showCard(route); return; }
    history.pushState({ hq: 1 }, "", route);
    route_();
  }
  function closeCard() {
    if (history.state && history.state.hq) history.back();
    else { history.replaceState(null, "", location.pathname + location.search); closeCardUI(); }
  }
  function route_() {
    var h = location.hash;
    if (!h || h === "#") { closeCardUI(); return; }
    draftOpen = false; composeState = null;
    showCard(h);
  }
  window.addEventListener("popstate", route_);
  window.addEventListener("hashchange", route_);
  card.querySelector(".close").addEventListener("click", closeCard);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !card.hidden) closeCard(); });
  document.addEventListener("pointerdown", function (e) {
    if (card.hidden || previewing) return;
    if (card.contains(e.target) || (e.target.closest && e.target.closest(".hit, #toast"))) return;
    closeCard();
  });

  var rt = null;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { render(); if (current) positionCard(contentFor(current) && contentFor(current).anchor); }, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { render(); if (current) refreshCard(); });
  render();
  route_();
})();
