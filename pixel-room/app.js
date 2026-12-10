/* Pixel room: the agent board as a little room seen from above. Content from ../shared/data.js only. */
(function () {
  "use strict";
  var B = window.BOARD, P = PX.PAL;

  /* ======================= Layouts (art pixels) ======================= */
  // Laptop: a wide room. Phone: the same parts re-laid as a tall room.
  var LAYOUTS = {
    wide: {
      w: 288, h: 176, wallH: 36,
      door: { x: 2, y: 2 },
      shelf: { x: 27, y: 5, w: 46 },
      clock: { cx: 85, cy: 16, r: 10 },
      board: { x: 98, y: 2, w: 100, h: 32 },
      dials: { "W-01": [111, 12, 8], "W-02": [135, 12, 8], "W-03": [159, 12, 8], "W-04": [183, 12, 8] },
      cabinet: { x: 252, y: 126 },
      picture: { x: 250, y: 5 },
      vesper: { x: 212, y: 24 },
      desks: { "001": [2, 32], "002": [52, 32], "003": [102, 32], "004": [152, 32], "005": [2, 88], "006": [52, 88], "007": [102, 88] },
      spots: { vesper: [235, 92], "004": [165, 101], "001": [15, 140], "002": [65, 140], "003": [115, 140], "005": [15, 140], "006": [65, 140], "007": [115, 140] },
      counter: { x: 136, y: 158, w: 106, h: 18 },
      tray: { x: 150, y: 128 },
      bell: { x: 212, y: 145 },
      plants: [[4, 150], [100, 148], [202, 18]]
    },
    tall: {
      // everything that tells him what is happening fits the first phone screen; shelf and cabinet sit just below
      w: 130, h: 284, wallH: 34, narrow: true,
      door: { x: 2, y: 0 },
      shelf: { x: 4, y: 232, w: 46, floor: true },
      clock: { cx: 36, cy: 15, r: 9 },
      board: { x: 50, y: 1, w: 78, h: 30 },
      dials: { "W-01": [60, 11, 7], "W-02": [79, 11, 7], "W-03": [98, 11, 7], "W-04": [117, 11, 7] },
      cabinet: { x: 96, y: 236 },
      picture: null,
      vesper: { x: 2, y: 30 }, rugH: 18, rugW: 70,
      desks: { "001": [3, 86], "002": [46, 86], "003": [89, 86], "004": [3, 132], "005": [46, 132], "006": [89, 132], "007": [3, 178] },
      spots: { vesper: [78, 48], "004": [106, 50], "001": [78, 48], "002": [106, 50], "003": [106, 50], "005": [106, 50], "006": [106, 50], "007": [106, 50] },
      counter: { x: 46, y: 211, w: 84, h: 16 },
      tray: { x: 52, y: 182 },
      bell: { x: 104, y: 199 },
      plants: [[62, 240]]
    }
  };
  var IDS = ["vesper", "001", "002", "003", "004", "005", "006", "007"];

  /* ======================= State ======================= */
  var S = {
    agent: {}, needs: B.needsMe.map(function (n) { return n.id; }),
    watch: {}, parcels: B.tasks.filter(function (t) { return t.state === "queued"; }).map(function (t) { return t.id; }),
    task: {}, next: {}, owner: {}
  };
  B.agents.forEach(function (a) { S.agent[a.id] = { state: a.state, now: a.now, since: a.since }; });
  B.watches.forEach(function (w) { S.watch[w.id] = w.health; });
  B.tasks.forEach(function (t) { S.task[t.id] = t.state; });
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function needFor(agentId) {
    var name = agentId === "vesper" ? "Vesper" : agentId;
    for (var i = 0; i < B.needsMe.length; i++) {
      var n = B.needsMe[i];
      if (n.from === name && S.needs.indexOf(n.id) >= 0) return n;
    }
    return null;
  }
  function need(id) { for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].id === id) return B.needsMe[i]; return null; }
  function nameOf(id) { return id === "vesper" ? "Vesper" : id; }

  /* ======================= Stage, canvas and hit targets ======================= */
  var stage = document.getElementById("stage");
  var cv = document.getElementById("room");
  var ctx = cv.getContext("2d");
  var hits = document.getElementById("hits");
  var L, scale = 4, layoutName = "";

  function chooseLayout() {
    var W = window.innerWidth, H = window.innerHeight;
    var name = W < 700 ? "tall" : "wide";
    var lay = LAYOUTS[name];
    var s;
    if (name === "tall") s = Math.max(2, Math.min(4, Math.floor(W / lay.w)));
    else s = Math.max(2, Math.min(6, Math.floor(Math.min(W / lay.w, H / lay.h))));
    var changed = name !== layoutName || s !== scale;
    L = lay; layoutName = name; scale = s;
    if (changed) {
      cv.width = L.w; cv.height = L.h;
      stage.style.width = L.w * s + "px"; stage.style.height = L.h * s + "px";
      stage.style.setProperty("--s", s + "px");
      document.body.dataset.layout = name;
      buildHits();
      draw(currentT());
    }
  }

  function place(el, x, y, w, h) {
    if (x < 1) { w += x - 1; x = 1; }              // keep every target (and its outline) inside the room
    if (x + w > L.w - 1) w = L.w - 1 - x;
    el.style.left = x * scale + "px"; el.style.top = y * scale + "px";
    el.style.width = w * scale + "px"; el.style.height = h * scale + "px";
  }

  var hitEls = {};
  function hitButton(key, label, onClick, tag) {
    var el = document.createElement(tag || "button");
    el.className = "hit";
    if (!tag) el.type = "button";
    el.dataset.key = key;
    el.setAttribute("aria-label", label);
    el.addEventListener("click", function (e) { if (onClick) { e.preventDefault(); onClick(el); } });
    hits.appendChild(el);
    hitEls[key] = el;
    return el;
  }

  function stateWords(id) {
    var a = S.agent[id];
    return { working: "working", asleep: "asleep", waiting: "waiting for you", offline: "not connected" }[a.state];
  }

  function buildHits() {
    hits.innerHTML = ""; hitEls = {};
    // Agents first: the order a keyboard reaches them in. Waiting ones come first of all.
    var order = IDS.slice().sort(function (a, b) {
      return (S.agent[a].state === "waiting" ? 0 : 1) - (S.agent[b].state === "waiting" ? 0 : 1);
    });
    order.forEach(function (id) {
      var el = hitButton("agent:" + id, "", function () { openFromRoom("agent=" + id, el); });
      hookPeek(el, function () { return "agent=" + id; });
    });
    var tr = hitButton("needs", "", function (el) { openFromRoom("needs", el); });
    hookPeek(tr, function () { return "needs"; });
    hitButton("bell", "Give work: the service bell. Type a job for the board.", function (el) { openFromRoom("give", el); });
    B.watches.forEach(function (w) {
      var el = hitButton("watch:" + w.id, "", function () { openFromRoom("watch=" + w.id, el); });
      hookPeek(el, function () { return "watch=" + w.id; });
    });
    for (var i = 0; i < 3; i++) (function (i) {
      var el = hitButton("parcel:" + i, "", function () { if (S.parcels[i]) openFromRoom("task=" + S.parcels[i], el); });
      hookPeek(el, function () { return S.parcels[i] ? "task=" + S.parcels[i] : null; });
    })(i);
    hitButton("files:done", "", function (el) { openFromRoom("files=done", el); });
    hitButton("files:trouble", "", function (el) { openFromRoom("files=trouble", el); });
    hitButton("clock", "Clock: Wednesday 9 December, 14:32", function (el) { openFromRoom("clock", el); });
    var door = hitButton("door", "All demos", null, "a");
    door.href = "../index.html";
    // names on the desk fronts
    IDS.forEach(function (id) {
      var n = document.createElement("span");
      n.className = "name"; n.textContent = nameOf(id); n.setAttribute("aria-hidden", "true");
      n.dataset.key = "name:" + id;
      hits.appendChild(n); hitEls["name:" + id] = n;
    });
    layoutHits();
  }

  function agentBox(id) {          // the art rectangle an agent's target covers
    var a = S.agent[id];
    if (a.state === "waiting") {
      var sp = L.spots[id], w = id === "vesper" ? 26 : 22, h = id === "vesper" ? 28 : 23;
      return [sp[0] - 3, sp[1] - 16, w + 7, h + 17];
    }
    if (id === "vesper") return [L.vesper.x, L.vesper.y, 72, 52];
    var d = L.desks[id];
    return [d[0] + (L.narrow ? 0 : 1), d[1] + 6, L.narrow ? 40 : 46, 42];
  }

  function layoutHits() {
    IDS.forEach(function (id) {
      var el = hitEls["agent:" + id], a = S.agent[id], b = agentBox(id);
      place(el, b[0], b[1], b[2], b[3]);
      el.setAttribute("aria-label", nameOf(id) + ", " + stateWords(id) + ". " + a.now + (S.next[id] ? " Next: " + B.task(S.next[id]).title + "." : ""));
      el.classList.toggle("is-waiting", a.state === "waiting");
      var n = hitEls["name:" + id];
      if (id === "vesper") place(n, L.vesper.x + 22, L.vesper.y + 39, 28, 8);
      else if (L.narrow) place(n, L.desks[id][0] + 1, L.desks[id][1] + 37, 24, 9);
      else place(n, L.desks[id][0] + 2, L.desks[id][1] + 37, 29, 9);
    });
    var t = L.tray, n = S.needs.length;
    place(hitEls.needs, t.x - 2, t.y - 4, 48, 34);
    hitEls.needs.setAttribute("aria-label", n ? "Needs you: " + n + (n === 1 ? " item" : " items") + " in the tray" : "Needs you: the tray is empty");
    place(hitEls.bell, L.bell.x - 3, L.bell.y - 3, 26, 19);
    B.watches.forEach(function (w) {
      var d = L.dials[w.id], el = hitEls["watch:" + w.id];
      place(el, d[0] - d[2] - 3, d[1] - d[2] - 3, 2 * d[2] + 7, 2 * d[2] + 14);
      el.setAttribute("aria-label", "Watch " + w.id + ", " + w.name + ": " + watchWords(w.id));
    });
    for (var i = 0; i < 3; i++) {
      var el = hitEls["parcel:" + i], id = S.parcels[i];
      if (id) {
        el.hidden = false;
        place(el, L.shelf.x + 1 + i * 14, L.shelf.y, 14, 13);
        el.setAttribute("aria-label", "Parcel on the shelf: " + id + ", " + B.task(id).title + ", waiting for a worker");
      } else el.hidden = true;
    }
    var cb = L.cabinet;
    place(hitEls["files:done"], cb.x + 1, cb.y - 5, 26, 24);
    place(hitEls["files:trouble"], cb.x + 1, cb.y + 20, 26, 20);
    hitEls["files:done"].setAttribute("aria-label", "Cabinet, top drawer: " + filesOf("done").length + " finished tasks");
    hitEls["files:trouble"].setAttribute("aria-label", "Cabinet, bottom drawer: " + filesOf("trouble").length + " tasks that failed or were refused");
    var ck = L.clock;
    place(hitEls.clock, ck.cx - ck.r - 2, ck.cy - ck.r - 2, 2 * ck.r + 5, 2 * ck.r + 5);
    place(hitEls.door, L.door.x, L.door.y, 22, 36);
  }

  function watchWords(id) {
    var h = S.watch[id], w = B.watch(id);
    if (h === "late") return "overdue, its 10:00 run unclaimed for " + B.dur(Date.parse(B.now) - Date.parse(w.waitingSince));
    if (h === "paused") return "not started, waiting for you to confirm";
    if (h === "discarded") return "discarded";
    return "running every " + w.every;
  }

  /* ======================= Drawing ======================= */
  var frame = 0, reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  function currentT() { return reduce.matches ? -1 : frame; }

  function draw(t) {
    var c = ctx, l = L;
    PX.floor(c, l.w, l.h);
    PX.wall(c, 0, 0, l.w, l.wallH);
    if (l.picture) PX.picture(c, l.picture.x, l.picture.y);
    PX.door(c, l.door.x, l.door.y);
    // the shelf of parcels waiting for a worker
    var sh = l.shelf, np = Math.min(3, S.parcels.length);
    if (sh.floor) {                                  // on the phone it is a low bench on the floor
      PX.rect(c, sh.x + 2, sh.y + 16, 2, 6, P.ink); PX.rect(c, sh.x + sh.w - 4, sh.y + 16, 2, 6, P.ink);
    }
    PX.shelf(c, sh.x, sh.y, sh.w, np, t);
    PX.clock(c, l.clock.cx, l.clock.cy, l.clock.r, 14, 32);
    PX.dialBoard(c, l.board.x, l.board.y, l.board.w, l.board.h);
    B.watches.forEach(function (w, i) {
      var d = l.dials[w.id], h = S.watch[w.id];
      PX.dial(c, d[0], d[1], d[2], h === "discarded" ? "paused" : h, t, i);
    });
    PX.cabinet(c, l.cabinet.x, l.cabinet.y, filesOf("done").length, filesOf("trouble").length);
    // desks, back to front
    var V = S.agent.vesper.state;
    c.save(); c.translate(l.vesper.x, l.vesper.y);
    PX.drawVesperDesk(c, V, t, { noFloor: true, noStand: true, dim: true, slip: !!S.next.vesper, rugH: l.rugH, rugW: l.rugW });
    c.restore();
    Object.keys(l.desks).sort(function (a, b) { return l.desks[a][1] - l.desks[b][1]; }).forEach(function (id) {
      var d = l.desks[id];
      c.save(); c.translate(d[0], d[1]);
      PX.drawWorkerDesk(c, id, S.agent[id].state, t, { noFloor: true, noStand: true, dim: true, narrow: !!l.narrow, slip: !!S.next[id] });
      c.restore();
    });
    l.plants.forEach(function (p) { PX.plant(c, p[0], p[1], t); });
    // the front: counter, the tray of what needs him, the bell
    PX.counter(c, l.counter.x, l.counter.y, l.counter.w, l.counter.h);
    PX.tray(c, l.tray.x, l.tray.y, S.needs.length, t);
    PX.bell(c, l.bell.x, l.bell.y, t);
    // the waiting ones, out on the floor, drawn last so nothing covers them
    IDS.forEach(function (id) {
      if (S.agent[id].state === "waiting") PX.drawWaiter(c, id, L.spots[id][0], L.spots[id][1], t);
    });
  }

  var last = 0, looping = false;
  function loop(ts) {
    if (reduce.matches) { looping = false; draw(-1); return; }
    if (ts - last > 150) { last = ts; frame++; draw(frame); }
    requestAnimationFrame(loop);
  }
  function startLoop() { if (!looping && !reduce.matches) { looping = true; requestAnimationFrame(loop); } }

  function refresh() { layoutHits(); draw(currentT()); }

  /* ======================= Cards ======================= */
  var card = document.getElementById("card");
  var cardBody = document.getElementById("card-body");
  var pinned = false, opener = null, peekTimer = null, peeking = false, notice = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(text, fn, cls) {
    var b = el("button", "pbtn" + (cls ? " " + cls : ""), text);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function title(text, sub) {
    var h = el("h2", "card-title" + (text.length > 22 ? " long" : ""), text); h.id = "card-title"; h.tabIndex = -1;
    cardBody.appendChild(h);
    if (sub) cardBody.appendChild(el("p", "card-sub", sub));
  }
  function para(text, cls) { cardBody.appendChild(el("p", cls || "card-text", text)); }
  function actions(list) {
    var row = el("div", "card-actions");
    list.forEach(function (b) { row.appendChild(b); });
    cardBody.appendChild(row);
    return row;
  }

  function sinceWords(id) {
    var a = S.agent[id], ag = B.agent(id);
    if (a.state === "asleep") return "Asleep, wakes " + B.clock(ag.nextWake) + ", " + B.until(ag.nextWake);
    if (a.state === "offline") return "Not connected, never checked in";
    var word = a.state === "waiting" ? "Waiting for you" : "Working";
    return word + " since " + B.clock(a.since) + ", " + B.ago(a.since);
  }

  /* -- each kind of card -- */
  function cardAgent(id) {
    var a = S.agent[id], ag = B.agent(id);
    if (!ag) return cardMissing("There is no agent called " + id + " on the board.");
    title(nameOf(id), sinceWords(id));
    para(a.now);
    if (S.next[id]) cardBody.appendChild(el("p", "card-next", "Next: " + B.task(S.next[id]).title + " (" + S.next[id] + "), after this."));
    var n = a.state === "waiting" ? needFor(id) : null;
    if (n) {
      cardBody.appendChild(el("p", "card-q", n.title));
      actions(answerButtons(n));
    } else if (ag.taskId && a.state !== "offline") {
      actions([btn("Open " + ag.taskId, function () { openLink("task=" + ag.taskId); })]);
    }
  }

  function answerButtons(n) {
    return n.options.map(function (opt) {
      if (opt === "Show me the draft") return btn(opt, function () { showDraft(n); }, "ghost");
      if (n.id === "N-5" && opt === "Edit") return btn(opt, function () { openLink("compose"); }, "ghost");
      return btn(opt, function () { answer(n.id, opt); });
    });
  }

  function showDraft(n) {
    var d = B.task("T-0412").draft;
    var box = el("div", "draft");
    box.appendChild(el("p", "draft-head", "To " + d.to + " · " + d.subject));
    d.paragraphs.forEach(function (p) {
      var pe = el("p");
      var parts = p.split("[time]");
      pe.appendChild(document.createTextNode(parts[0]));
      if (parts.length > 1) { pe.appendChild(el("span", "blank", "    ")); pe.appendChild(document.createTextNode(parts[1])); }
      box.appendChild(pe);
    });
    box.appendChild(el("p", "draft-note", d.note));
    var holder = document.getElementById("draft-" + n.id) || cardBody;
    var old = holder.querySelector(".draft-wrap"); if (old) old.remove();
    var wrap = el("div", "draft-wrap");
    wrap.appendChild(box);
    var row = el("div", "card-actions");
    n.options.filter(function (o) { return o !== "Show me the draft"; }).forEach(function (o) { row.appendChild(btn(o, function () { answer(n.id, o); })); });
    wrap.appendChild(row);
    holder.appendChild(wrap);
    reposition();
    row.firstChild.focus();
  }

  function cardNeeds() {
    var n = S.needs.length;
    title(n ? "Needs you: " + n : "Nothing needs you");
    if (!n) { para("The tray is empty."); return; }
    var list = el("ul", "needs");
    S.needs.forEach(function (id) {
      var it = need(id), li = el("li", "need");
      li.id = "draft-" + id;
      li.appendChild(el("p", "need-q", it.title));
      var row = el("div", "card-actions");
      answerButtons(it).forEach(function (b) { row.appendChild(b); });
      li.appendChild(row);
      list.appendChild(li);
    });
    cardBody.appendChild(list);
  }

  function cardWatch(id) {
    var w = B.watch(id);
    if (!w) return cardMissing("There is no watch " + id + " on the board.");
    var h = S.watch[id];
    title(w.name, id + " · every " + w.every);
    if (h === "late") {
      para("Overdue. The 10:00 run has sat unclaimed for " + B.dur(Date.parse(B.now) - Date.parse(w.waitingSince)) + "; the 12:00 and 14:00 runs wait behind it.", "card-text warn");
    } else if (h === "paused") {
      para("Not started. Waiting for you to confirm.");
      if (S.needs.indexOf("N-5") >= 0) actions([btn("Confirm", function () { answer("N-5", "Confirm"); })]);
    } else if (h === "discarded") {
      para("Discarded. It will not run.");
    } else if (id === "W-04") {
      para("Started. First run at 18:00.");
    } else {
      para("Last ran " + B.clock(w.lastRun) + ", " + B.ago(w.lastRun) + ". " + w.lastFound);
      cardBody.appendChild(el("p", "card-sub", "Next run " + B.clock(w.nextRun) + " " + B.day(w.nextRun)));
    }
  }

  function filesOf(which) {
    return B.tasks.filter(function (t) {
      var s = S.task[t.id];
      return which === "done" ? s === "done" : (s === "retrying" || s === "gave_up" || s === "refused");
    });
  }
  var STATE_WORD = { started: "Watch started", queued: "Waiting for a worker", working: "Working", waiting: "Waiting for you", done: "Done",
    retrying: "Failed, trying again", gave_up: "Gave up", refused: "Refused", confirm: "Waiting for you to confirm", dropped: "Dropped" };

  function cardFiles(which) {
    var list = filesOf(which);
    title(which === "done" ? "Finished today" : "Failed or refused");
    var ul = el("ul", "rows");
    list.forEach(function (t) {
      var li = el("li");
      var b = btn("", function () { openLink("task=" + t.id); }, "row");
      b.appendChild(el("span", "row-title", t.title));
      b.appendChild(el("span", "row-meta", STATE_WORD[S.task[t.id]] + (t.finished ? " " + B.clock(t.finished) : "")));
      li.appendChild(b); ul.appendChild(li);
    });
    if (!list.length) para("Empty.");
    cardBody.appendChild(ul);
  }

  /* A task's story: a column of dots, each a time and two or three words; the full sentence opens on tap. */
  var SHORT = {
    "T-0416": ["Posting found", "Queued", "001 picked up", "Found the site", "Headcount quoted", "Checked the blog", "Result ready", "Delivered"],
    "T-0409": ["You asked", "002 tries", "Login wall", "003 tries", "Old copy only", "005 tries", "PDF behind login", "Gave up"]
  };
  function cardTask(id) {
    var t = B.task(id);
    if (!t) return cardMissing(id + " is not on the board.");
    var st = S.task[id], who = S.owner[id] || t.agent || t.lastAgent;
    title(t.title, id + " · " + STATE_WORD[st] + (who ? " · " + nameOf(who) : ""));
    var det = B.detail.taskId === id ? B.detail : B.detailFailed.taskId === id ? B.detailFailed : null;
    var steps;
    if (det) {
      steps = det.timeline.map(function (s, i) {
        return { at: s.at, short: SHORT[id][i], text: s.text, bad: s.what === "Failed" || s.what === "Gave up" };
      });
      if (st !== t.state) steps.push(afterAnswer(id, st));
    } else steps = synthSteps(t, st);
    var ol = el("ol", "timeline");
    steps.forEach(function (s, i) {
      var li = el("li", s.bad ? "bad" : (i === steps.length - 1 ? "last" : ""));
      var head = s.text ? el("button", "tl-step") : el("div", "tl-step");
      if (s.text) { head.type = "button"; head.setAttribute("aria-expanded", "false"); }
      head.appendChild(el("span", "tl-time", s.at ? B.clock(s.at) : ""));
      head.appendChild(el("span", "tl-short", s.short));
      li.appendChild(head);
      if (s.text) {
        var more = el("p", "tl-more", s.text); more.hidden = true;
        head.addEventListener("click", function () {
          more.hidden = !more.hidden; head.setAttribute("aria-expanded", String(!more.hidden)); reposition();
        });
        li.appendChild(more);
      }
      ol.appendChild(li);
    });
    cardBody.appendChild(ol);
    if (!det && t.error && (st === "retrying" || st === "refused")) para(t.error, "card-text warn");
    if (t.result) resultBlock(t.result);
    var n = B.needsMe.filter(function (x) { return x.taskId === id && S.needs.indexOf(x.id) >= 0; })[0];
    if (n) {
      cardBody.appendChild(el("p", "card-q", n.title));
      cardBody.lastChild.id = "draft-" + n.id;
      actions(answerButtons(n));
    }
  }

  function afterAnswer(id, st) {                   // the one step an answer adds to a story
    if (st === "queued" && S.owner[id]) return { short: (S.owner[id] === B.task(id).agent ? "Back to " : "Given to ") + nameOf(S.owner[id]) };
    if (st === "queued") return { short: "Back on the shelf" };
    if (st === "dropped") return { short: "Dropped" };
    if (st === "done") return { short: "Sent again" };
    if (st === "started") return { short: "Watch running" };
    return { short: STATE_WORD[st] };
  }

  // Tasks without a story in the data: only the times the task itself has, never borrowed ones.
  function synthSteps(t, st) {
    var from = /^You/.test(t.from) ? "You asked" : "From " + t.from.split(",")[0].replace("Watch ", "");
    var s = [{ at: t.created, short: from }];
    var last = function (o) { s.push(o); };
    if (t.state === "refused") last({ at: t.finished, short: "Delivered" });
    if (t.state === "refused" && st !== "refused") last({ short: "Refused", bad: true });
    if (st !== t.state) { last(afterAnswer(t.id, st)); return s; }
    switch (st) {
      case "queued": last({ short: "On the shelf", text: t.progress }); break;
      case "working":
        last({ short: nameOf(t.agent) + " working", text: t.progress });
        if (t.leaseUntil) last({ at: t.leaseUntil, short: "Lease ends" });
        break;
      case "waiting": last({ short: nameOf(t.agent) + " asks you", text: t.progress }); break;
      case "done":
        if (t.agent) last({ short: "By " + nameOf(t.agent) });
        last({ at: t.finished, short: "Done", text: t.progress });
        break;
      case "retrying":
        last({ short: "Attempt " + t.attempt + " failed", bad: true, text: t.error });
        last({ at: t.retryAt, short: "Tries again" });
        break;
      case "refused": last({ short: "Refused", bad: true }); break;
      case "confirm": last({ short: "Waiting for you", text: t.progress }); break;
    }
    return s;
  }

  function resultBlock(r) {
    var box = el("div", "result");
    if (r.kind === "company") {
      var dl = el("dl");
      r.fields.forEach(function (f) {
        dl.appendChild(el("dt", null, f.label)); dl.appendChild(el("dd", f.problem ? "problem" : null, f.value));
      });
      box.appendChild(dl);
      var quotes = el("div", "quotes"); quotes.hidden = true;
      r.facts.forEach(function (f) {
        var q = el("blockquote");
        q.appendChild(el("p", null, "“" + f.quote + "”"));
        q.appendChild(el("cite", null, f.source));
        quotes.appendChild(q);
      });
      var b = btn(r.facts.length + " sources", function () {
        quotes.hidden = !quotes.hidden; b.setAttribute("aria-expanded", String(!quotes.hidden)); reposition();
      }, "ghost small");
      b.setAttribute("aria-expanded", "false");
      box.appendChild(b); box.appendChild(quotes);
    } else {
      box.appendChild(el("p", "result-title", r.title));
      var body = el("div", "quotes"); body.hidden = true;
      r.paragraphs.forEach(function (p) { body.appendChild(el("p", null, p)); });
      if (r.sources && r.sources.length) body.appendChild(el("cite", null, r.sources.join(" · ")));
      var rb = btn("Read the report", function () {
        body.hidden = !body.hidden; rb.setAttribute("aria-expanded", String(!body.hidden)); reposition();
      }, "ghost small");
      rb.setAttribute("aria-expanded", "false");
      box.appendChild(rb); box.appendChild(body);
    }
    cardBody.appendChild(box);
  }

  function cardCompose(prefill) {
    var cmp = B.compose;
    title("Give work");
    var ta = el("textarea", "compose");
    ta.id = "compose-text"; ta.rows = 3; ta.placeholder = cmp.placeholder;
    ta.setAttribute("aria-label", "What needs doing?");
    if (prefill) ta.value = prefill;
    cardBody.appendChild(ta);
    var reading = el("div", "reading");
    var read = btn("Read it", function () { showReading(ta.value, reading); });
    actions([read]);
    cardBody.appendChild(reading);
    if (prefill) showReading(prefill, reading); else setTimeout(function () { ta.focus(); }, 0);
  }

  function showReading(text, holder) {
    var u = B.compose.understood;
    holder.innerHTML = "";
    if (!text.trim()) { holder.appendChild(el("p", "card-sub", "Type a job first.")); return; }
    holder.appendChild(el("p", "card-q", "The board understood"));
    if (text.trim() !== B.compose.typed) holder.appendChild(el("p", "card-sub", "This mock-up always shows the same reading."));
    var dl = el("dl");
    [["A " + u.type.toLowerCase(), u.name], ["Of", u.watches], ["Every", u.every], ["Who", u.whoCanTakeIt.split(".")[0]]].forEach(function (r) {
      dl.appendChild(el("dt", null, r[0])); dl.appendChild(el("dd", null, r[1]));
    });
    holder.appendChild(dl);
    holder.appendChild(el("p", "card-sub", u.unsure));
    var row = el("div", "card-actions");
    row.appendChild(btn("Confirm", function () {
      if (S.needs.indexOf("N-5") >= 0) answer("N-5", "Confirm", true);
      else { showInstead("watch=W-04"); notice = { text: S.watch["W-04"] === "discarded" ? "You discarded this job. Undo that to start it." : "Already confirmed.", undo: null }; render("watch=W-04", false); }
    }));
    row.appendChild(btn("Cancel", function () { closeCard(); }, "ghost"));
    holder.appendChild(row);
    reposition();
  }

  function cardClock() { title("14:32", "Wednesday 9 December 2026"); }
  function cardMissing(text) { title("Not on the board"); para(text); }

  /* -- opening, placing and closing the card -- */
  function render(hash, asPeek) {
    cardBody.innerHTML = "";
    if (notice && !asPeek) {                       // what the last answer did, with Undo: inside the card, never over a control
      var nb = el("div", "notice");
      nb.setAttribute("role", "status");
      nb.appendChild(el("span", null, notice.text));
      if (notice.undo) { var u = notice.undo; nb.appendChild(btn("Undo", function () { notice = null; u(); }, "ghost small")); }
      var x = btn("×", function () { notice = null; nb.remove(); }, "ghost small x");
      x.setAttribute("aria-label", "Dismiss");
      nb.appendChild(x);
      cardBody.appendChild(nb);
    }
    var m, key = null;
    if ((m = /^agent=(.+)$/.exec(hash))) { cardAgent(decodeURIComponent(m[1])); key = "agent:" + m[1]; }
    else if (hash === "needs") { cardNeeds(); key = "needs"; }
    else if (hash === "compose") { cardCompose(B.compose.typed); key = "bell"; }
    else if (hash === "give") { cardCompose(""); key = "bell"; }
    else if ((m = /^task=(.+)$/.exec(hash))) { cardTask(decodeURIComponent(m[1])); key = keyForTask(m[1]); }
    else if ((m = /^watch=(.+)$/.exec(hash))) { cardWatch(decodeURIComponent(m[1])); key = "watch:" + m[1]; }
    else if ((m = /^files=(done|trouble)$/.exec(hash))) { cardFiles(m[1]); key = "files:" + m[1]; }
    else if (hash === "clock") { cardClock(); key = "clock"; }
    else cardMissing("“#" + hash + "” is not on the board.");
    card.hidden = false;
    card.classList.toggle("peek", !!asPeek);
    card.classList.toggle("wide", /^(task|needs|compose|give|files)/.test(hash));
    Array.prototype.forEach.call(hits.querySelectorAll(".selected"), function (e) { e.classList.remove("selected"); });
    var anchor = key && hitEls[key] && !hitEls[key].hidden ? hitEls[key] : null;
    if (anchor) anchor.classList.add("selected");
    position(anchor);
  }

  function keyForTask(id) {
    var i = S.parcels.indexOf(id); if (i >= 0 && i < 2) return "parcel:" + i;
    var t = B.task(id); if (!t) return null;
    if (S.owner[id]) return "agent:" + S.owner[id];
    if (t.agent && S.agent[t.agent] && (S.task[id] === "working" || S.task[id] === "waiting")) return "agent:" + t.agent;
    var s = S.task[id];
    if (s === "done") return "files:done";
    if (s === "retrying" || s === "gave_up" || s === "refused") return "files:trouble";
    return null;
  }

  function position(anchor) {
    if (layoutName === "tall") { card.style.left = card.style.top = ""; return; }
    var cw = card.offsetWidth, ch = card.offsetHeight, W = document.documentElement.clientWidth, H = window.innerHeight;
    var x, y;
    if (anchor) {
      var r = anchor.getBoundingClientRect();
      x = r.right + 12; if (x + cw > W - 8) x = r.left - cw - 12; if (x < 8) x = Math.max(8, Math.min(W - cw - 8, r.left));
      y = r.top; if (y + ch > H - 8) y = H - ch - 8; if (y < 8) y = 8;
    } else { x = (W - cw) / 2; y = Math.max(8, (H - ch) / 2); }
    card.style.left = x + window.scrollX + "px"; card.style.top = y + window.scrollY + "px";
  }

  function reposition() { if (!card.hidden) position(hits.querySelector(".selected")); }
  /* While the pointer rests where a card just closed, pointing does not pop up another card. */
  var suppressPeek = false, ptrX = -1, ptrY = -1, supX = 0, supY = 0;
  document.addEventListener("pointermove", function (e) {
    ptrX = e.clientX; ptrY = e.clientY;
    if (suppressPeek && Math.abs(ptrX - supX) + Math.abs(ptrY - supY) > 6) suppressPeek = false;
  });

  function closeCardSilently() {
    var wasOpen = !card.hidden;
    card.hidden = true; pinned = false; peeking = false; notice = null;
    document.body.classList.remove("card-open");
    Array.prototype.forEach.call(hits.querySelectorAll(".selected"), function (e) { e.classList.remove("selected"); });
    if (wasOpen) { suppressPeek = true; supX = ptrX; supY = ptrY; }
  }

  /* History: one entry means "a card is open". Opening something else from the room replaces it;
     following a link inside a card (an agent's task, a drawer's row) stacks, so Back returns. Close closes. */
  function depth() { return (history.state && history.state.pr) || 0; }
  var clearing = false;
  function openFromRoom(hash, from) {
    if (from) opener = from;
    peeking = false; notice = null;
    if (!card.hidden && pinned && location.hash.length > 1) history.replaceState({ pr: depth() }, "", "#" + hash);
    else if (location.hash !== "#" + hash) history.pushState({ pr: 1 }, "", "#" + hash);
    route();
  }
  function openLink(hash) {
    peeking = false; notice = null;
    history.pushState({ pr: depth() + 1 }, "", "#" + hash);
    route();
  }
  function showInstead(hash) {                     // swap what the open card shows, without a new history entry
    history.replaceState({ pr: depth() }, "", "#" + hash);
    route();
  }
  function closeCard() {
    var d = depth();
    if (d > 0) { clearing = true; history.go(-d); }
    else { history.replaceState(null, "", location.pathname + location.search); route(); }
  }
  function route() {
    var h = decodeURIComponent(location.hash.slice(1));
    if (!h) {
      var hadCard = !card.hidden;
      closeCardSilently();
      if (hadCard && opener && document.body.contains(opener)) opener.focus({ preventScroll: true });
      return;
    }
    render(h, false);
    pinned = true;
    document.body.classList.add("card-open");
    var t = document.getElementById("card-title");
    if (t && !document.getElementById("compose-text")) t.focus({ preventScroll: true });
    if (layoutName === "tall") {
      card.scrollTop = 0;
      var sel = hits.querySelector(".selected");
      if (sel) {                                   // keep what he tapped in view above the sheet, never past the room's end
        var r = sel.getBoundingClientRect(), room = window.innerHeight - card.offsetHeight;
        if (r.top < 8 || r.bottom > room - 4) {
          var want = r.top - Math.max(8, (room - r.height) / 2);
          var most = stage.getBoundingClientRect().bottom - room;
          window.scrollBy(0, Math.max(-window.scrollY, Math.min(want, Math.max(0, most))));
        }
      }
    }
  }
  window.addEventListener("popstate", function () {
    if (clearing) {
      if (depth() > 0) { history.go(-depth()); return; }
      clearing = false;
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    }
    route();
  });
  window.addEventListener("hashchange", function () { if (!clearing) route(); });

  document.getElementById("card-close").addEventListener("click", function () { if (peeking) closeCardSilently(); else closeCard(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !card.hidden) { e.preventDefault(); if (peeking) closeCardSilently(); else closeCard(); }
  });
  // a click on empty floor closes the card
  hits.addEventListener("click", function (e) { if (e.target === hits && !card.hidden) { if (peeking) closeCardSilently(); else closeCard(); } });

  /* Pointing with a mouse shows the card without opening it; tapping or Enter opens it. */
  function hookPeek(elm, hashFn) {
    elm.addEventListener("pointerenter", function (e) {
      if (e.pointerType !== "mouse" || pinned || suppressPeek) return;
      var h = hashFn(); if (!h) return;
      clearTimeout(peekTimer); peeking = true; render(h, true);
    });
    elm.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse" || pinned) return;
      clearTimeout(peekTimer);
      peekTimer = setTimeout(function () { if (peeking && !card.matches(":hover")) closeCardSilently(); }, 220);
    });
  }
  card.addEventListener("pointerleave", function () {
    if (peeking) peekTimer = setTimeout(function () { if (peeking) closeCardSilently(); }, 220);
  });
  card.addEventListener("pointerenter", function () { clearTimeout(peekTimer); });
  card.addEventListener("click", function () { if (peeking) { peeking = false; pinned = true; card.classList.remove("peek"); } }, true);

  /* ======================= Answering ======================= */
  // Every answer changes the room at once and leaves the task somewhere he can see it.
  function answer(nid, opt, fromCompose) {
    var before = clone(S);
    var selEl = hits.querySelector(".selected"), selKey = selEl ? selEl.dataset.key : "";
    var msg = "Answered.", show = null;
    var nowIso = B.now;
    if (nid === "N-1") {
      S.agent["004"] = { state: "working", now: "Researching " + (opt === "Research both" ? "both Orrins" : opt) + ".", since: nowIso };
      S.task["T-0415"] = "working"; msg = "004 is back at work.";
    } else if (nid === "N-2") {
      S.agent.vesper = { state: "working", now: "Sending the reply to Ines Marchetti: " + opt + ".", since: nowIso };
      S.task["T-0412"] = "working"; msg = "Vesper is sending the reply.";
    } else if (nid === "N-3") {
      if (opt === "Try again") { S.task["T-0409"] = "queued"; S.parcels.push("T-0409"); msg = "On the shelf for a worker."; }
      else if (opt === "Give it to Vesper") { S.task["T-0409"] = "queued"; S.owner["T-0409"] = "vesper"; S.next.vesper = "T-0409"; msg = "On Vesper's desk, next."; }
      else { S.task["T-0409"] = "dropped"; msg = "Dropped."; }
    } else if (nid === "N-4") {
      if (opt === "Send it back to 003") { S.task["T-0414"] = "queued"; S.owner["T-0414"] = "003"; S.next["003"] = "T-0414"; msg = "On 003's desk, next."; }
      else { S.task["T-0414"] = "done"; msg = "Sent to the research notebook."; }
    } else if (nid === "N-5") {
      if (opt === "Confirm") { S.watch["W-04"] = "ok"; S.task["T-0423"] = "started"; msg = "Watch W-04 started."; }
      else { S.watch["W-04"] = "discarded"; S.task["T-0423"] = "dropped"; msg = "Discarded."; }
      if (fromCompose) show = "watch=W-04";
    }
    S.needs = S.needs.filter(function (x) { return x !== nid; });
    rebuildIfOrderChanged();
    refresh();
    var undo = function () {
      S = before; rebuildIfOrderChanged(); refresh();
      if (!card.hidden && location.hash.length > 1) render(decodeURIComponent(location.hash.slice(1)), false);
    };
    if (!card.hidden) {
      notice = { text: msg, undo: undo };
      if (peeking) { peeking = false; pinned = true; }
      if (show) showInstead(show);
      else if (location.hash.length > 1) render(decodeURIComponent(location.hash.slice(1)), false);
      else {                                   // answered from a hover card: open it properly, keeping the notice
        history.pushState({ pr: 1 }, "", "#" + keyHash(selKey));
        route();
      }
    }
  }
  function keyHash(key) {
    var m = /^agent:(.+)$/.exec(key || ""); if (m) return "agent=" + m[1];
    return "needs";
  }
  function rebuildIfOrderChanged() {
    // keyboard order puts waiting agents first; rebuild so it follows the room
    var focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    buildHits();
    if (focused && hitEls[focused]) hitEls[focused].focus();
  }

  /* ======================= Start ======================= */
  chooseLayout();
  window.addEventListener("resize", function () { chooseLayout(); if (!card.hidden) position(hits.querySelector(".selected")); });
  if (location.hash.length > 1) route();
  startLoop();
  reduce.addEventListener("change", function () { startLoop(); draw(currentT()); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!card.hidden) position(hits.querySelector(".selected")); });
})();
