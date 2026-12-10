/* Side office: state, the room on screen, cards, deep links. Content comes only from ../shared/data.js. */
(function () {
  var B = window.BOARD;
  var NAME = { vesper: "Vesper" };
  function nm(id) { return NAME[id] || id; }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- State: a copy of the board that answers can change, with undo ---------- */
  function fresh() {
    var agents = {};
    B.agents.forEach(function (a) { agents[a.id] = JSON.parse(JSON.stringify(a)); });
    return {
      agents: agents,
      tasks: JSON.parse(JSON.stringify(B.tasks)),
      watches: JSON.parse(JSON.stringify(B.watches)),
      needs: JSON.parse(JSON.stringify(B.needsMe))
    };
  }
  var S = fresh(), undoStack = [];
  function task(id) { for (var i = 0; i < S.tasks.length; i++) if (S.tasks[i].id === id) return S.tasks[i]; return null; }
  function need(id) { for (var i = 0; i < S.needs.length; i++) if (S.needs[i].id === id) return S.needs[i]; return null; }
  function needFor(agentId) { for (var i = 0; i < S.needs.length; i++) if (S.needs[i].from === nm(agentId)) return S.needs[i]; return null; }
  function watch(id) { for (var i = 0; i < S.watches.length; i++) if (S.watches[i].id === id) return S.watches[i]; return null; }

  var STATE_WORDS = { working: "working", asleep: "asleep", waiting: "waiting for you", offline: "not connected" };
  var TASK_WORDS = {
    queued: "Waiting for a worker", working: "Being worked on", watching: "Running as a watch", dropped: "Dropped", waiting: "Waiting for you", done: "Done",
    retrying: "Failed, will be tried again", gave_up: "Gave up", refused: "Refused where it was sent", confirm: "Waiting for you to confirm"
  };

  /* ---------- Drawing the room ---------- */
  var stage = document.getElementById("stage"), dockEl = document.getElementById("dock");
  var layout = null;
  function isTall() { return window.innerWidth < 760; }

  function spotLabel(sp) {
    if (sp.kind === "agent") {
      var a = S.agents[sp.id], extra = a.state === "asleep" && a.nextWake ? ", wakes at " + B.clock(a.nextWake) : "";
      return nm(sp.id) + ", " + STATE_WORDS[a.state] + extra;
    }
    if (sp.kind === "watch") {
      var w = watch(sp.id);
      return "Watch " + w.id + ", " + w.name + ": " + (w.health === "gone" ? "discarded" : w.health === "ok" ? "running" : w.health === "late" ? "late, a run unclaimed for " + B.dur(Date.parse(B.now) - Date.parse(w.waitingSince)) : "not started");
    }
    if (sp.kind === "task") { var t = task(sp.id), f = t["for"]; return "Parcel waiting for " + (f === "workers" ? "a worker" : nm(f)) + ": " + t.title; }
    if (sp.kind === "needs") return S.needs.length ? S.needs.length + (S.needs.length === 1 ? " thing needs" : " things need") + " you" : "Nothing needs you";
    if (sp.kind === "compose") return "Give work";
    if (sp.kind === "cabinet") return "Finished and failed work";
    if (sp.kind === "door") return "All demos";
    return sp.id;
  }

  function place(el, sc, cls) {
    var html = window.ART.svg(sc.w, sc.h, sc.svg, 'aria-hidden="true" focusable="false"');
    sc.spots.forEach(function (sp) {
      var st = 'left:' + (sp.x / sc.w * 100) + '%;top:' + (sp.y / sc.h * 100) + '%;width:' + (sp.w / sc.w * 100) + '%;height:' + (sp.h / sc.h * 100) + '%';
      var lab = esc(spotLabel(sp));
      if (sp.kind === "door") html += '<a class="spot" href="../index.html" style="' + st + '" aria-label="' + lab + '"></a>';
      else html += '<button type="button" class="spot" data-kind="' + sp.kind + '" data-id="' + sp.id + '" style="' + st + '" aria-label="' + lab + '"></button>';
    });
    el.innerHTML = html;
  }

  function draw() {
    var focusId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
    var tall = isTall();
    document.body.className = tall ? "tall" : "wide";
    layout = tall ? "tall" : "wide";
    place(stage, tall ? window.SCENE.tall(S) : window.SCENE.wide(S));
    if (tall) place(dockEl, window.SCENE.dock(S)); else dockEl.innerHTML = "";
    if (focusId) { var f = document.querySelector('.spot[data-id="' + focusId + '"]'); if (f) f.focus({ preventScroll: true }); }
  }

  /* ---------- Cards ---------- */
  var card = document.getElementById("card"), anchor = null, peeking = false;

  function show(html, from, peek) {
    card.innerHTML = (peek ? "" : '<button type="button" class="x" aria-label="Close">×</button>') + html;
    card.hidden = false;
    card.classList.toggle("peek", !!peek);
    peeking = !!peek;
    anchor = from || anchor;
    position();
    if (!peek) {
      var x = card.querySelector(".x"); x.onclick = close;
      card.setAttribute("aria-label", (card.querySelector("h2") || {}).textContent || "Card");
      var first = card.querySelector("textarea") || card.querySelector(".acts .btn, .list .row") || card.querySelector(".x");
      if (first && !from_hover) first.focus({ preventScroll: true });
    }
  }
  var from_hover = false;

  function spotEl(kind, id) {
    return document.querySelector('.spot[data-kind="' + kind + '"]' + (id ? '[data-id="' + id + '"]' : ""));
  }
  function position() {
    if (layout === "tall") { card.style.left = ""; card.style.top = ""; return; }
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    var cw = card.offsetWidth, ch = card.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, x, y;
    if (!r) { x = (vw - cw) / 2; y = (vh - ch) / 2; }
    else {
      x = r.right + 12; if (x + cw > vw - 12) x = r.left - cw - 12; if (x < 12) x = Math.max(12, Math.min(vw - cw - 12, r.left));
      y = r.top + 10; if (y + ch > vh - 12) y = vh - ch - 12; if (y < 12) y = 12;
    }
    card.style.left = x + "px"; card.style.top = y + "px";
  }
  function hide() { card.hidden = true; card.innerHTML = ""; peeking = false; }

  /* ---------- Card contents ---------- */
  function ago(iso) { return iso ? B.clock(iso) + ", " + B.ago(iso) : ""; }

  function answerButtons(n) {
    return '<div class="acts">' + n.options.map(function (o, i) {
      return '<button type="button" class="btn' + (i === 0 ? " go" : "") + '" data-answer="' + n.id + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>';
    }).join("") + '</div>';
  }

  function agentCard(id) {
    var a = S.agents[id], h = '<h2>' + esc(nm(id)) + '</h2><p>' + esc(a.now) + '</p>';
    if (a.state === "offline") h += '<p class="when">Never checked in.</p>';
    else if (a.state === "asleep") h += '<p class="when">Last checked in ' + esc(ago(a.lastCheckIn)) + '. Wakes ' + esc(B.until(a.nextWake)) + '.</p>';
    else h += '<p class="when">Since ' + esc(ago(a.since)) + '.</p>';
    var n = needFor(id);
    if (a.state === "waiting" && n) h += '<p class="warn">' + esc(n.title) + '</p>' + answerButtons(n);
    else if (a.taskId) h += '<div class="acts"><button type="button" class="btn go" data-open="task=' + a.taskId + '">Open its task</button></div>';
    return h;
  }

  function needsCard(openId) {
    if (!S.needs.length) return '<h2>Nothing needs you</h2><p>The tray is empty.</p>';
    var h = '<h2>' + S.needs.length + ' need' + (S.needs.length === 1 ? "s" : "") + ' you</h2>';
    S.needs.forEach(function (n) {
      var open = openId === n.id;
      h += '<div class="item"><div class="q">' + esc(n.title) + '</div><div class="from">' + esc(n.from) + ', ' + esc(B.ago(n.since)) + ' · <button type="button" class="more" data-more="' + n.id + '" aria-expanded="' + open + '">' + (open ? "Less" : "More") + '</button></div>' +
        (open ? '<p class="body">' + esc(n.body) + '</p>' : "") + answerButtons(n) + '</div>';
    });
    return h;
  }

  function draftCard() {
    var t = task("T-0412"), d = B.task("T-0412").draft, n = need("N-2");
    var h = '<h2>The draft to ' + esc(d.to) + '</h2><div class="draft"><p><b>' + esc(d.subject) + '</b></p>' +
      d.paragraphs.map(function (p) { return '<p>' + esc(p).replace("[time]", '<span class="blank" aria-label="time still to choose"></span>') + '</p>'; }).join("") + '</div>' +
      '<p class="note">' + esc(d.note) + '</p>';
    if (n) h += '<div class="acts">' + n.options.filter(function (o) { return o !== "Show me the draft"; }).map(function (o, i) {
      return '<button type="button" class="btn' + (i === 0 ? " go" : "") + '" data-answer="N-2" data-opt="' + esc(o) + '">' + esc(o) + '</button>'; }).join("") + '</div>';
    else h += '<p class="when">Answered. ' + esc(t.progress) + '</p>';
    return h;
  }

  function watchCard(id) {
    var w = watch(id);
    if (!w) return null;
    var h = '<h2>' + esc(w.name) + '</h2><p>' + esc(w.what) + ', every ' + esc(w.every) + '. ' + esc(w.then) + '</p>';
    if (w.health === "gone") return '<h2>' + esc(w.name) + '</h2><p>Discarded. The box is taken down.</p><div class="acts"><button type="button" class="btn" data-open="task=T-0423">Open the job</button></div>';
    if (w.health === "late") h += '<p class="warn">' + esc(w.warning) + '</p>';
    else if (w.health === "paused") h += '<p class="when">' + esc(w.lastFound) + '</p>';
    else h += '<p class="when">Last ran ' + esc(ago(w.lastRun)) + '. ' + esc(w.lastFound) + '</p>';
    if (w.health === "paused" && need("N-5")) h += '<div class="acts"><button type="button" class="btn go" data-answer="N-5" data-opt="Confirm">Confirm and start</button></div>';
    else if (w.health === "ok" && w.nextRun) h += '<p class="when">Next run ' + esc(B.day(w.nextRun)) + ' at ' + esc(B.clock(w.nextRun)) + '.</p>';
    if (w.id === "W-04" && task("T-0423")) h += '<div class="acts"><button type="button" class="btn" data-open="task=T-0423">Open the job</button></div>';
    return h;
  }

  var composeText = null, composeRead = false;
  function composeCard() {
    var typed = composeText == null ? "" : composeText;
    var h = '<h2>Give work</h2><label class="sr" for="cw">What needs doing?</label><textarea id="cw" placeholder="' + esc(B.compose.placeholder) + '">' + esc(typed) + '</textarea>';
    if (!composeRead) return h + '<div class="acts"><button type="button" class="btn go" data-read>Send down the tube</button></div>';
    var u = B.compose.understood;
    if (typed.trim() !== B.compose.typed) h += '<p class="note">This mock-up always shows the same reading.</p>';
    h += '<h3>The board read it as</h3><dl class="rows"><dt>' + esc(u.type) + '</dt><dd>' + esc(u.name) + '</dd><dt>Looks at</dt><dd>' + esc(u.watches) + '</dd><dt>Every</dt><dd>' + esc(u.every) + '</dd>' +
      '<dt>Looking for</dt><dd>' + esc(u.lookingFor) + '</dd><dt>Who</dt><dd>' + esc(u.whoCanTakeIt) + '</dd><dt>Then</dt><dd>' + esc(u.delivery) + '</dd></dl>' +
      '<p class="note">' + esc(u.unsure) + '</p>';
    h += '<div class="acts"><button type="button" class="btn go" data-confirm-job>Confirm</button><button type="button" class="btn" data-cancel-job>Cancel</button></div>';
    return h;
  }

  function timelineFor(t) {
    var d = B.detail.taskId === t.id ? B.detail : B.detailFailed.taskId === t.id ? B.detailFailed : null, out;
    if (d) out = d.timeline.map(function (e) {
      var cls = /Failed|Gave up/.test(e.what) ? "bad" : /Delivered|Result/.test(e.what) ? "good" : "";
      return { at: e.at, what: e.what, text: e.text, cls: cls };
    });
    else {
      out = [{ at: t.created, what: "Created", text: "From " + t.from + "." }];
      var by = t.agent || t.lastAgent;
      if (by && t.attempt > 0) out.push({ what: "Picked up", text: "By " + nm(by) + (t.attempt > 1 ? ", attempt " + t.attempt : "") + "." });
      if (t.finished) out.push({ at: t.finished, what: (t.log ? "Refused" : t.state === "refused" ? "Refused" : "Delivered"), text: t.log ? (t.error || B.task(t.id).error || "") : t.progress, cls: t.state === "refused" || t.log ? "bad" : "good" });
    }
    (t.log || []).forEach(function (e) { out.push({ what: e.what, text: e.text }); });
    if (!t.finished || t.log) out.push({ at: t.retryAt && t.state === "retrying" ? t.retryAt : null, what: t.state === "retrying" ? "Next try" : "Now", text: t.progress, cls: /retrying|gave_up|dropped/.test(t.state) ? "bad" : t.state === "done" ? "good" : "" });
    return out;
  }

  function taskCard(id) {
    var t = task(id);
    if (!t) return '<h2>Not on the board</h2><p>There is no task ' + esc(id) + ' on the board.</p>';
    var who = t.agent ? nm(t.agent) : t.lastAgent ? "last tried by " + nm(t.lastAgent) : "";
    var h = '<h2>' + esc(t.title) + '</h2><p class="when">' + esc(t.id) + ' · ' + esc(TASK_WORDS[t.state] || t.state) + (who ? " · " + esc(who) : "") + '</p>';
    h += '<ol class="tl">' + timelineFor(t).map(function (e) {
      return '<li class="' + (e.cls || "") + '">' + (e.at ? '<time>' + esc(B.clock(e.at)) + '</time>' : "") + '<b>' + esc(e.what) + '.</b> ' + esc(e.text) + '</li>';
    }).join("") + '</ol>';
    if (t.error) h += '<p class="warn">' + esc(t.error) + '</p>';
    var r = t.result;
    if (r && r.kind === "company") {
      h += '<h3>Result</h3><dl class="rows">' + r.fields.map(function (f) { return '<dt>' + esc(f.label) + '</dt><dd' + (f.problem ? ' class="bad"' : "") + '>' + esc(f.value) + '</dd>'; }).join("") + '</dl>';
      r.facts.forEach(function (f) { h += '<p><b>' + esc(f.claim) + '</b></p><blockquote>' + esc(f.quote) + '</blockquote><p class="src">' + esc(f.source) + '</p>'; });
    } else if (r && r.kind === "report") {
      h += '<h3>' + esc(r.title) + '</h3>' + r.paragraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join("");
      if (r.sources.length) h += '<p class="src">' + r.sources.map(esc).join(" · ") + '</p>';
    }
    var n = S.needs.filter(function (x) { return x.taskId === t.id; })[0];
    if (n) h += '<p class="warn">' + esc(n.title) + '</p>' + answerButtons(n);
    return h;
  }

  function cabinetCard() {
    var done = S.tasks.filter(function (t) { return t.state === "done"; });
    var bad = S.tasks.filter(function (t) { return /retrying|gave_up|refused|dropped/.test(t.state); });
    var row = function (t) { return '<button type="button" class="row" data-open="task=' + t.id + '"><span>' + esc(t.title) + '</span><span class="st' + (t.state === "done" ? "" : " bad") + '">' + esc(t.state === "done" ? (t.log ? "Sent" : B.clock(t.finished)) : TASK_WORDS[t.state]) + '</span></button>'; };
    return '<h2>The filing cabinet</h2><div class="list"><h3>Finished</h3>' + done.map(row).join("") + '<h3>Failed</h3>' + bad.map(row).join("") + '</div>';
  }

  /* ---------- Answers ---------- */
  /* Each answer puts its task somewhere in the room: back at a desk, in the pigeonholes, in the cabinet, or on the wall. */
  function log(t, o) { (t.log = t.log || []).push({ what: "You answered", text: o + "." }); }
  var THEN = {
    "N-1": function (o) { var a = S.agents["004"]; a.state = "working"; a.since = B.now; a.now = o === "Research both" ? "Researching both companies called Orrin." : "Researching " + o + "."; var t = task("T-0415"); t.state = "working"; t.progress = a.now; log(t, o); },
    "N-2": function (o) { var a = S.agents.vesper; a.state = "working"; a.since = B.now; a.now = "Putting " + o + " into the reply to Ines Marchetti and sending it from your account."; var t = task("T-0412"); t.state = "working"; t.progress = a.now; log(t, o); },
    "N-3": function (o) {
      var t = task("T-0409"); log(t, o);
      if (o === "Try again") { t.state = "queued"; t.progress = "Offered to the workers again."; }
      else if (o === "Give it to Vesper") { t.state = "queued"; t["for"] = "vesper"; t.progress = "Waiting for Vesper, which can sign in as you. It takes it after the Marchetti reply."; }
      else { t.state = "dropped"; t.progress = "Dropped by you."; }
    },
    "N-4": function (o) {
      var t = task("T-0414"); log(t, o);
      if (o === "Send it back to 003") { t.state = "queued"; t["for"] = "003"; t.progress = "Waiting for 003 to fix the headcount."; }
      else {
        t.state = "done"; t.error = null;
        t.result.fields = t.result.fields.filter(function (f) { return f.label !== "Headcount" || o === "Send it as 50"; }).map(function (f) { return f.label === "Headcount" ? { label: "Headcount", value: "50" } : f; });
        t.progress = o === "Send it as 50" ? "Delivered with headcount 50." : "Delivered without headcount.";
      }
    },
    "N-5": function (o) {
      var w = watch("W-04"), t = task("T-0423"); log(t, o);
      if (o === "Discard") { w.health = "gone"; t.state = "dropped"; t.progress = "Discarded by you."; return; }
      w.health = "ok"; w.lastFound = "Started. Nothing checked yet."; w.nextRun = "2026-12-09T18:00:00-06:00";
      t.state = "watching"; t.progress = "Running as watch W-04. First check at 18:00.";
    }
  };
  function snapshot() { return JSON.stringify(S); }
  function resolve(id, opt) {
    var n = need(id); if (!n) return;
    undoStack.push(snapshot());
    THEN[id] && THEN[id](opt);
    S.needs = S.needs.filter(function (x) { return x.id !== id; });
    draw();
    toast((id === "N-5" ? "Confirmed: " + n.title.replace(/^Confirm: /, "") : "Answered: " + opt) + ".");
  }
  var toastEl = document.getElementById("toast"), toastTimer = null;
  function toast(msg) {
    toastEl.innerHTML = '<span>' + esc(msg) + '</span><button type="button" class="btn">Undo</button>';
    toastEl.hidden = false;
    toastEl.querySelector("button").onclick = function () {
      var prev = undoStack.pop(); if (prev) { S = JSON.parse(prev); draw(); route(); }
      toastEl.hidden = true;
    };
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 7000);
  }

  /* ---------- Routing: every open card is a hash, so Back closes it ---------- */
  var moreOpen = null, opener = null;
  function open(h) {
    if (card.hidden || peeking) opener = document.activeElement;
    if (decodeURIComponent(location.hash.slice(1)) === h) { route(); return; }
    history.pushState({ so: 1 }, "", "#" + h); moreOpen = null; route();
  }
  function close() {
    if (history.state && history.state.so) history.back();
    else { history.replaceState(null, "", location.pathname + location.search); route(); }
  }
  function route() {
    var h = decodeURIComponent(location.hash.slice(1)), m;
    if (!h) {
      var wasOpen = !card.hidden && !peeking; hide();
      if (wasOpen && opener && document.contains(opener)) opener.focus({ preventScroll: true });
      return;
    }
    var html = null, from = null;
    if (h === "needs") { html = needsCard(moreOpen); from = spotEl("needs"); }
    else if (h === "draft") { html = draftCard(); from = spotEl("needs"); }
    else if (h === "compose") {
      if (composeText == null) { composeText = B.compose.typed; composeRead = true; }
      html = composeCard(); from = spotEl("compose");
    }
    else if (h === "cabinet") { html = cabinetCard(); from = spotEl("cabinet"); }
    else if ((m = h.match(/^agent=(.+)$/))) {
      var id = m[1].toLowerCase() === "vesper" ? "vesper" : m[1];
      if (S.agents[id]) { html = agentCard(id); from = spotEl("agent", id); }
      else html = '<h2>Not on the board</h2><p>There is no agent called ' + esc(m[1]) + '.</p>';
    }
    else if ((m = h.match(/^task=(.+)$/))) { html = taskCard(m[1]); from = spotEl("task", m[1]) || (task(m[1]) && task(m[1]).agent ? spotEl("agent", task(m[1]).agent) : null) || spotEl("cabinet"); }
    else if ((m = h.match(/^watch=(.+)$/))) { html = watchCard(m[1]) || '<h2>Not on the board</h2><p>There is no watch ' + esc(m[1]) + '.</p>'; from = spotEl("watch", m[1]); }
    else html = '<h2>Not on the board</h2><p>Nothing called “' + esc(h) + '” is on the board.</p>';
    anchor = from;
    if (layout === "tall" && from) from.scrollIntoView({ block: "center" });
    show(html, from);
  }
  window.addEventListener("popstate", function () { moreOpen = null; route(); });
  window.addEventListener("hashchange", function () { moreOpen = null; route(); });

  /* ---------- Events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("button, a"); if (!t) return;
    if (t.classList.contains("spot") && t.tagName === "BUTTON") {
      var k = t.dataset.kind, id = t.dataset.id;
      if (k === "agent") open("agent=" + id);
      else if (k === "watch") open("watch=" + id);
      else if (k === "task") open("task=" + id);
      else if (k === "needs") open("needs");
      else if (k === "compose") { composeText = composeText == null ? "" : composeText; open("compose"); }
      else if (k === "cabinet") open("cabinet");
      return;
    }
    if (t.dataset.open) { var to = t.dataset.open; open(to); return; }
    if (t.dataset.more) { moreOpen = moreOpen === t.dataset.more ? null : t.dataset.more; show(needsCard(moreOpen), anchor); var b = card.querySelector('[data-more="' + t.dataset.more + '"]'); if (b) b.focus(); return; }
    if (t.dataset.answer) {
      var id2 = t.dataset.answer, opt = t.dataset.opt;
      if (id2 === "N-2" && opt === "Show me the draft") { open("draft"); return; }
      if (id2 === "N-5" && opt === "Edit") { composeText = B.compose.typed; composeRead = false; open("compose"); return; }
      resolve(id2, opt); route(); return;
    }
    if (t.hasAttribute("data-read")) { composeText = card.querySelector("textarea").value; if (!composeText.trim()) { card.querySelector("textarea").focus(); return; } composeRead = true; show(composeCard(), anchor); return; }
    if (t.hasAttribute("data-confirm-job")) {
      composeText = null; composeRead = false;
      if (need("N-5")) { resolve("N-5", "Confirm"); }
      else toast("Sent down the tube.");
      close(); return;
    }
    if (t.hasAttribute("data-cancel-job")) { composeText = null; composeRead = false; close(); return; }
  });
  document.addEventListener("input", function (e) { if (e.target.id === "cw") { composeText = e.target.value; } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !card.hidden && !peeking) close(); });

  /* Pointing at a character shows its card as a peek; clicking or Enter opens it properly. */
  stage.addEventListener("mouseover", function (e) {
    var t = e.target.closest(".spot[data-kind='agent']");
    if (!t || layout === "tall" || (!card.hidden && !peeking)) return;
    from_hover = true; show(agentCard(t.dataset.id), t, true); from_hover = false;
  });
  stage.addEventListener("mouseout", function (e) {
    var t = e.target.closest(".spot[data-kind='agent']");
    if (t && peeking && !(e.relatedTarget && t.contains(e.relatedTarget))) hide();
  });

  var lastTall = null;
  window.addEventListener("resize", function () { if (isTall() !== lastTall) { lastTall = isTall(); draw(); route(); } else if (!card.hidden) position(); });
  lastTall = isTall();
  draw();
  route();
})();
