/* Quiet: the least interface that still tells him everything. Static mock; every fact comes from ../shared/data.js. */
(function () {
  "use strict";
  var B = window.BOARD;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function t(iso) { return '<time datetime="' + esc(iso) + '">' + esc(B.clock(iso)) + "</time>"; }
  function when(iso) {               /* "14:35" today, "tomorrow 08:00" otherwise */
    var d = B.day(iso);
    return (d === "today" ? "" : d + " ") + B.clock(iso);
  }
  function link(src) {
    return '<a href="https://' + esc(src) + '" target="_blank" rel="noopener noreferrer">' + esc(src) + "</a>";
  }
  function stop(s) { s = String(s); return /[.!?”"]$/.test(s) ? s : s + "."; }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function words(n) {
    return ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n] || String(n);
  }
  function agentLabel(id) { var a = B.agent(id); return a ? a.name : id; }
  function minutesBetween(a, b) { return B.dur(Date.parse(b) - Date.parse(a)); }
  /* The data's own words for things the page calls by another name. */
  function ours(s) { return String(s).replace(/Needs me/g, "Needs you"); }
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- state ---------- */
  var S = {
    answered: {},          /* needId -> option text */
    order: [],             /* answer order, for undo */
    compose: "closed",     /* closed | reading | done */
    editing: false,
    readTyped: "",         /* what was in the box when he pressed Give */
    draftOpen: false,      /* the Marchetti draft, unfolded under its question */
    agentOpen: null,       /* one row open at a time: an agent or a watch */
    watchOpen: null,
    panel: null,           /* task id */
    lastFocus: null
  };

  /* What each choice does. The words are the interface's own; the names and times are the data's. */
  var SLOT = { "Tuesday 10:00": "Tuesday 15 Dec at 10:00", "Thursday 15:30": "Thursday 17 Dec at 15:30" };
  function effect(needId, opt) {
    var e = { say: "", tasks: {}, agents: {}, watches: {} };
    switch (needId) {
      case "N-1":
        var which = opt === "Research both" ? "Orrin Biosciences and Orrin Maps" : opt;
        e.say = "004 will research " + which + ".";
        e.tasks["T-0415"] = { state: "working", progress: "Back on it: researching " + which + ".", leaseUntil: null };
        e.agents["004"] = { state: "working", now: "Researching " + which + ", now that you have chosen.", since: B.now };
        break;
      case "N-2":
        var slot = SLOT[opt];
        e.say = "Vesper will send the reply proposing " + slot + ".";
        e.tasks["T-0412"] = { state: "working", progress: "Sending the reply, proposing " + slot + ".", leaseUntil: null };
        e.agents.vesper = { state: "working", now: "Sending the reply to Ines Marchetti, proposing " + slot + ".", since: B.now };
        break;
      case "N-3":
        if (opt === "Give it to Vesper") {
          e.say = "Given to Vesper, which can sign in as you.";
          e.tasks["T-0409"] = { state: "queued", "for": "vesper", progress: "Given to Vesper. It picks this up when it next checks in." };
        } else if (opt === "Try again") {
          e.say = "Queued again for any worker, with three fresh attempts.";
          e.tasks["T-0409"] = { state: "queued", progress: "Queued again, with three fresh attempts." };
        } else {
          e.say = "Dropped. Nothing more will happen.";
          e.tasks["T-0409"] = { state: "done", progress: "Dropped by you.", dropped: true };
        }
        break;
      case "N-4":
        if (opt === "Send it as 50") {
          e.say = "Sent to the research notebook with a headcount of 50.";
          e.tasks["T-0414"] = { state: "done", progress: "Delivered to the research notebook, headcount sent as 50." };
        } else if (opt === "Send it without headcount") {
          e.say = "Sent to the research notebook without a headcount.";
          e.tasks["T-0414"] = { state: "done", progress: "Delivered to the research notebook without a headcount." };
        } else {
          e.say = "Sent back to 003 with the notebook's complaint.";
          e.tasks["T-0414"] = { state: "queued", progress: "Sent back to 003 to give the headcount as a number." };
        }
        break;
      case "N-5":
        if (opt === "Confirm") {
          e.say = "Watch started. First run at 18:00.";
          e.tasks["T-0423"] = { state: "done", progress: "Confirmed by you. It is now the watch W-04." };
          e.watches["W-04"] = { health: "ok", nextRun: "2026-12-09T18:00:00-06:00", lastFound: "Not run yet." };
        } else {
          e.say = "Discarded. Nothing will run.";
          e.tasks["T-0423"] = { state: "done", progress: "Discarded by you.", dropped: true };
          e.watches["W-04"] = { health: "discarded" };
        }
        break;
    }
    return e;
  }
  /* Choices that do not resolve the item, only show more or take him somewhere. */
  var NAVIGATE = {
    "N-2|Show me the draft": function (b) {
      S.draftOpen = !S.draftOpen; renderNeeds();
      var nb = document.querySelector('#needs-list [data-opt="Show me the draft"]');
      if (nb) nb.focus({ preventScroll: true });
      if (S.draftOpen) {
        var l = document.querySelector("#need-N-2 .letter");
        if (l) l.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
        say("The draft is open under the question. Pick Tuesday or Thursday under it.");
      }
    },
    "N-5|Edit": function () { leavePanelThen(function () { openCompose(true); }); }
  };

  function overlay(kind, id, base) {
    var out = {}, k;
    for (k in base) out[k] = base[k];
    S.order.forEach(function (nid) {
      var e = effect(nid, S.answered[nid])[kind][id];
      if (e) for (k in e) out[k] = e[k];
    });
    return out;
  }
  function task(id) { var x = B.task(id); return x ? overlay("tasks", id, x) : null; }
  function agent(id) { return overlay("agents", id, B.agent(id)); }
  function watch(id) { return overlay("watches", id, B.watch(id)); }
  function needFor(taskId) { for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].taskId === taskId) return B.needsMe[i]; return null; }
  function openNeeds() { return B.needsMe.filter(function (n) { return !S.answered[n.id]; }); }

  /* ---------- header ---------- */
  function renderHeader() {
    var d = new Date(B.now.slice(0, 10) + "T12:00:00Z");
    var wd = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getUTCDay()];
    $("now").innerHTML = esc(wd.slice(0, 3) + " " + B.day(B.now).replace("today", parseInt(B.now.slice(8, 10), 10) + " Dec")) + ", " + t(B.now);
  }

  /* ---------- the line of section links under the header ---------- */
  $("jump").addEventListener("click", function (ev) {
    var a = ev.target.closest("a[href^='#']"); if (!a) return;
    var target = $(a.getAttribute("href").slice(1)); if (!target) return;
    ev.preventDefault();
    target.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    var h = target.querySelector(".sec-h") || target;
    h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true });
  });

  /* ---------- give work ---------- */
  var input = $("ask-input"), hint = $("ask-hint"), HINT = hint.textContent;
  input.placeholder = B.compose.placeholder;
  function grow() { input.style.height = "auto"; input.style.height = input.scrollHeight + "px"; }
  function setHint(err) { hint.textContent = err || HINT; hint.classList.toggle("err", !!err); }
  input.addEventListener("input", function () { grow(); if (input.value.trim() && hint.classList.contains("err")) setHint(); });
  input.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); submitAsk(); }
  });
  $("ask").addEventListener("submit", function (ev) { ev.preventDefault(); submitAsk(); });

  function renderExamples() {
    $("examples").innerHTML = '<p class="ex-h" id="ex-h">For example</p><ul aria-labelledby="ex-h">' + B.compose.examples.map(function (x, i) {
      return '<li><button type="button" data-ex="' + i + '">' + esc(x) + "</button></li>";
    }).join("") + "</ul>";
  }
  $("examples").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-ex]"); if (!b) return;
    input.value = B.compose.examples[+b.getAttribute("data-ex")]; grow(); setHint(); input.focus();
  });

  function submitAsk() {
    if (!input.value.trim()) { input.focus(); setHint("Type a job first, in your own words."); say("Type a job first, in your own words."); return; }
    setHint();
    S.compose = S.answered["N-5"] ? "done" : "reading"; S.editing = false;
    S.readTyped = input.value.trim();
    renderReading();
    say(S.compose === "done" ? "That job has already been answered. Undo it to read it again." : "The board read it as a watch. Confirm or edit below.");
  }
  function openCompose(edit) {
    if (!input.value.trim()) input.value = B.compose.typed;
    grow(); setHint();
    S.readTyped = input.value.trim();
    S.compose = S.answered["N-5"] ? "done" : "reading";
    S.editing = !!edit && S.compose === "reading";
    renderReading();
    window.scrollTo({ top: 0 });
    if (S.editing) { var f = $("reading").querySelector("[contenteditable]"); if (f) f.focus(); }
    else input.focus({ preventScroll: true });
  }

  /* The board's one prepared reading, as rows. Used in the box and in task T-0423. */
  function readingRows(editable) {
    var u = B.compose.understood, ed = editable ? ' contenteditable="true" spellcheck="false"' : "";
    var rows = [
      ["Watches", esc(u.watches)],
      ["Looking for", esc(u.lookingFor)],
      ["How often", esc(u.every)],
      ["Instructions", esc(u.instructions)],
      ["Result", '<span class="fields-inline">' + u.resultFields.map(function (f) { return "<span>" + esc(f) + "</span>"; }).join("") + "</span>"],
      ["Who takes it", esc(u.whoCanTakeIt)],
      ["Sent as", esc(u.delivery)]
    ];
    return '<dl class="kv">' + rows.map(function (x) {
      return '<div class="row"><dt>' + x[0] + "</dt><dd" + ed + ">" + x[1] + "</dd></div>";
    }).join("") + '<div class="row unsure"><dt>Not sure about</dt><dd>' + esc(u.unsure) + "</dd></div></dl>";
  }
  function renderReading() {
    var r = $("reading"), u = B.compose.understood;
    $("examples").hidden = S.compose !== "closed";
    if (S.compose === "closed") { r.hidden = true; r.innerHTML = ""; return; }
    r.hidden = false;
    if (S.compose === "done") {
      var a = S.answered["N-5"];
      r.innerHTML = '<p class="reading-done">' + (a === "Confirm"
        ? "Started <b>" + esc(u.name) + "</b>. First run at 18:00, by any worker. It is the watch W-04 below."
        : a ? "Discarded <b>" + esc(u.name) + "</b>. Nothing will run."
        : "") + ' <button type="button" class="btn btn-plain" data-act="undo-compose">Undo</button></p>';
      return;
    }
    var other = S.readTyped && S.readTyped !== B.compose.typed;
    r.innerHTML =
      (other ? '<p class="reading-other">This mock-up has one prepared reading. It shows it whatever you type, so it will not match your words.</p>' : "") +
      '<p class="reading-lede">Read as a <b>' + esc(u.type.toLowerCase()) + "</b> called <b>" + esc(u.name) + "</b>." +
      (S.editing ? ' <span class="count">Editing. Change any line, then confirm.</span>' : "") + "</p>" +
      readingRows(S.editing) +
      '<div class="choices">' +
      '<button type="button" class="btn btn-ink" data-act="confirm">Confirm</button>' +
      '<button type="button" class="btn" data-act="edit">' + (S.editing ? "Done editing" : "Edit") + "</button>" +
      '<button type="button" class="btn btn-plain" data-act="cancel">Cancel</button></div>' +
      (other ? "" : '<p class="reading-note">A mock-up: whatever you type, it shows this one prepared reading.</p>');
  }
  $("reading").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]"); if (!b) return;
    var a = b.getAttribute("data-act");
    if (a === "confirm") {
      if (!S.answered["N-5"]) answer("N-5", "Confirm", true);
      S.compose = "done"; S.editing = false; input.value = ""; grow(); setHint();
      renderAll(); say("Watch started. First run at 18:00. " + countWords());
      var u = $("reading").querySelector("[data-act]"); if (u) u.focus();
    } else if (a === "edit") {
      S.editing = !S.editing; renderReading();
      var f = $("reading").querySelector(S.editing ? "[contenteditable]" : '[data-act="edit"]'); if (f) f.focus();
    } else if (a === "cancel") {
      S.compose = "closed"; S.editing = false; renderReading(); input.focus();
    } else if (a === "undo-compose") {
      unanswer("N-5"); input.value = B.compose.typed; grow(); S.readTyped = B.compose.typed;
      S.compose = "reading"; renderAll(); say("Undone. " + countWords()); input.focus();
    }
  });

  /* ---------- needs you ---------- */
  function needMeta(n) {
    var from = n.from === "Board" ? "From the board" : n.from === "Research notebook" ? "From the research notebook" : "Asked by " + esc(n.from);
    var tk = B.task(n.taskId);
    return from + " · " + esc(B.ago(n.since)) + ' · <button type="button" class="tlink" data-task="' + esc(n.taskId) + '">' + esc(n.taskId) + "</button>" +
      (tk ? " " + esc(tk.title) : "");
  }
  function needTitle(n) {
    var m = /^(Gave up|Refused|Confirm):\s*(.*)$/.exec(n.title);
    if (!m) return esc(n.title);
    var cls = n.kind === "gave_up" || n.kind === "refused" ? "fail" : "";
    return '<span class="' + cls + '">' + esc(m[1]) + ":</span> " + esc(m[2]);
  }
  /* where: "list" (Needs you) or "panel" (a task's detail, which already shows the draft) */
  function choicesHtml(n, where) {
    var opts = n.options.filter(function (o) { return !(where === "panel" && n.id === "N-2" && o === "Show me the draft"); });
    return '<div class="choices" role="group" aria-label="' + esc(n.title) + '">' + opts.map(function (o) {
      var draft = n.id === "N-2" && o === "Show me the draft";
      return '<button type="button" class="btn' + (draft ? " btn-plain" : "") + '" data-need="' + esc(n.id) + '" data-opt="' + esc(o) + '"' +
        (draft ? ' aria-expanded="' + S.draftOpen + '"' : "") + ">" + esc(draft && S.draftOpen ? "Hide the draft" : o) + "</button>";
    }).join("") + "</div>";
  }
  function answeredHtml(n) {
    return '<p class="answered-line"><b>' + esc(n.title) + "</b><span>" + esc(effect(n.id, S.answered[n.id]).say) + "</span>" +
      '<button type="button" class="btn btn-plain" data-undo="' + esc(n.id) + '">Undo</button></p>';
  }
  /* The reply Vesper drafted, set as a short letter. The time is a visible blank until he picks one. */
  function draftHtml(chosen) {
    var d = B.task("T-0412").draft;
    var blank = chosen ? '<span class="filled">' + esc(chosen) + "</span>"
      : '<span class="blank">Tuesday 10:00 or Thursday 15:30, your choice</span>';
    return '<figure class="letter" aria-label="The reply Vesper drafted">' +
      '<p class="letter-head"><span>To</span>' + esc(d.to) + "</p>" +
      '<p class="letter-head"><span>Subject</span>' + esc(d.subject) + "</p>" +
      '<div class="letter-body">' + d.paragraphs.map(function (p) {
        return "<p>" + esc(p).replace("[time]", blank) + "</p>";
      }).join("") + "</div></figure>" +
      '<p class="letter-note">' + (chosen ? "Vesper is sending this from your account, with the time you chose." : esc(d.note)) + "</p>";
  }
  function renderNeeds() {
    var open = openNeeds();
    $("needs-count").textContent = open.length ? open.length : "";
    $("jump-needs").textContent = open.length ? open.length : "";
    var openHtml = [], doneHtml = [];
    /* Open items first, answered ones after them. */
    B.needsMe.forEach(function (n) {
      if (S.answered[n.id]) { doneHtml.push('<li class="answered" id="need-' + esc(n.id) + '">' + answeredHtml(n) + "</li>"); return; }
      openHtml.push('<li id="need-' + esc(n.id) + '"><h3 class="need-title">' + needTitle(n) + '</h3><p class="need-body">' + esc(n.body) +
        '</p><p class="need-meta">' + needMeta(n) + "</p>" +
        (n.id === "N-2" && S.draftOpen ? '<div class="need-draft">' + draftHtml(null) + "</div>" : "") +
        choicesHtml(n, "list") + "</li>");
    });
    $("needs-list").innerHTML = openHtml.join("") + doneHtml.join("");
    var empty = $("needs-empty");
    if (open.length) { empty.hidden = true; }
    else {
      empty.hidden = false;
      empty.innerHTML = "Nothing needs you. <span>When an agent gets stuck, it will ask here.</span>";
    }
    document.title = open.length ? "Agent board · " + open.length + " need" + (open.length === 1 ? "s" : "") + " you" : "Agent board";
  }
  function answer(id, opt, quiet) {
    if (S.answered[id]) return;
    S.answered[id] = opt; S.order.push(id);
    if (id === "N-2") S.draftOpen = false;
    if (id === "N-5") { S.compose = S.compose === "closed" ? "closed" : "done"; S.editing = false; }
    if (!quiet) say("Answered. " + effect(id, opt).say + " " + countWords());
  }
  function unanswer(id) {
    delete S.answered[id];
    S.order = S.order.filter(function (x) { return x !== id; });
    if (id === "N-5" && S.compose === "done") S.compose = "reading";
  }
  function countWords() {
    var n = openNeeds().length;
    return n ? n + (n === 1 ? " thing still needs" : " things still need") + " you." : "Nothing else needs you.";
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-need]");
    if (b) {
      var id = b.getAttribute("data-need"), opt = b.getAttribute("data-opt");
      var nav = NAVIGATE[id + "|" + opt];
      if (nav) { nav(b); return; }
      var inPanel = !!b.closest("#panel");
      answer(id, opt);
      renderAll();
      var undo = document.querySelector((inPanel ? "#panel " : "#needs ") + '[data-undo="' + id + '"]');
      if (undo) undo.focus({ preventScroll: true });
      return;
    }
    var u = ev.target.closest("[data-undo]");
    if (u) {
      var nid = u.getAttribute("data-undo"), inP = !!u.closest("#panel");
      unanswer(nid); renderAll(); say("Undone. " + countWords());
      var first = document.querySelector((inP ? "#panel " : "#needs ") + '[data-need="' + nid + '"]'); if (first) first.focus({ preventScroll: true });
      return;
    }
    var tl = ev.target.closest("[data-task]");
    if (tl) { openPanel(tl.getAttribute("data-task")); }
  });

  /* ---------- agents ---------- */
  function agentWhen(a) {
    if (a.state === "working") return "working · since " + t(a.since);
    if (a.state === "asleep") return "asleep · wakes " + t(a.nextWake);
    if (a.state === "waiting") return "waiting for you · " + esc(B.dur(Date.parse(B.now) - Date.parse(a.since)));
    return "never checked in";
  }
  function finishedToday(a) {
    if (!a.doneToday) return "None";
    var listed = B.tasks.filter(function (x) { return x.agent === a.id && x.state === "done"; }).length;
    return a.doneToday + ' <span class="count">(' + (listed ? "most have left the board" : "all have left the board") + ")</span>";
  }
  function agentMore(a) {
    var tk = a.taskId ? task(a.taskId) : null, rows = [];
    rows.push(["Checked in", a.lastCheckIn ? t(a.lastCheckIn) + ", " + esc(B.ago(a.lastCheckIn)) : "Never"]);
    rows.push(["On", tk ? '<button type="button" class="tlink" data-task="' + esc(tk.id) + '">' + esc(tk.id) + " " + esc(tk.title) + "</button>" : "Nothing"]);
    if (a.state === "working" && tk && tk.leaseUntil) rows.push(["Held until", t(tk.leaseUntil) + ", " + esc(B.until(tk.leaseUntil))]);
    if (a.state === "asleep") rows.push(["Wakes", t(a.nextWake) + ", " + esc(B.until(a.nextWake))]);
    rows.push(["Finished today", finishedToday(a)]);
    return '<dl class="kv">' + rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>"; }).join("") + "</dl>";
  }
  function renderAgents() {
    var v = agent("vesper"), open = S.agentOpen;
    var html = '<div class="agent principal' + (open === "vesper" ? " open" : "") + '" id="agent-vesper">' +
      '<button type="button" class="agent-btn" data-agent="vesper" aria-expanded="' + (open === "vesper") + '" aria-controls="more-vesper">' +
      '<span class="agent-name"><span class="dot ' + v.state + '" aria-hidden="true"></span>Vesper</span>' +
      '<span class="agent-when' + (v.state === "waiting" ? " waiting" : "") + '">' + agentWhen(v) + "</span>" +
      '<span class="agent-now">' + esc(v.now) + "</span>" +
      '<span class="holds">Holds your ' + v.access.map(function (x) { return "<b>" + esc(x) + "</b>"; }).join(", ").replace(/, (?=[^,]*$)/, " and ") +
      ". Takes only work you give it yourself.</span></button>" +
      (open === "vesper" ? '<div class="agent-more" id="more-vesper">' + agentMore(v) + "</div>" : "") + "</div>";

    var workers = B.agents.filter(function (a) { return a.kind === "worker"; }).map(function (x) { return agent(x.id); });
    html += '<p class="workers-h">Workers 001 to 007, identical, take anything from the open queue.</p>';
    html += workers.map(function (a) {
      var o = open === a.id;
      return '<div class="agent' + (o ? " open" : "") + '" id="agent-' + esc(a.id) + '">' +
        '<button type="button" class="agent-btn" data-agent="' + esc(a.id) + '" aria-expanded="' + o + '" aria-controls="more-' + esc(a.id) + '">' +
        '<span class="agent-name"><span class="dot ' + a.state + '" aria-hidden="true"></span>' + esc(a.name) + "</span>" +
        '<span class="agent-now">' + esc(a.now) + "</span>" +
        '<span class="agent-when' + (a.state === "waiting" ? " waiting" : "") + '">' + agentWhen(a) + "</span></button>" +
        (o ? '<div class="agent-more" id="more-' + esc(a.id) + '">' + agentMore(a) + "</div>" : "") + "</div>";
    }).join("");
    $("agents-list").innerHTML = html;

    var c = { working: 0, asleep: 0, waiting: 0, offline: 0 };
    B.agents.forEach(function (x) { c[agent(x.id).state]++; });
    $("agents-count").textContent = [c.working + " working", c.waiting ? c.waiting + " waiting" : "", c.asleep + " asleep", c.offline ? c.offline + " not connected" : ""]
      .filter(Boolean).join(", ");
  }
  $("agents-list").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-agent]"); if (!b) return;
    toggleRow("agent", b.getAttribute("data-agent"));
  });

  /* ---------- tasks ---------- */
  var GROUPS = [
    ["In progress", ["working"]],
    ["Waiting on you", ["waiting", "confirm"]],
    ["Queued", ["queued"]],
    ["Trouble", ["retrying", "gave_up", "refused"]],
    ["Finished", ["done"]]
  ];
  function who(id) { return '<span class="who">' + esc(agentLabel(id)) + "</span>"; }
  function taskSub(x) {
    var a = x.agent ? agent(x.agent) : null;
    switch (x.state) {
      case "working":
        return '<p class="row-sub">' + who(x.agent) + " since " + t(a && a.taskId === x.id && a.since ? a.since : x.created) +
          (x.leaseUntil ? ", held until " + t(x.leaseUntil) : "") + ". " + esc(x.progress) + "</p>";
      case "waiting":
        var n = needFor(x.id);
        return '<p class="row-sub">' + who(x.agent) + " asked you " + esc(B.ago(n ? n.since : x.created)) + ". " + esc(x.progress) + "</p>";
      case "confirm":
        return '<p class="row-sub">Typed by you at ' + t(x.created) + ". " + esc(x.progress) + "</p>";
      case "queued":
        return '<p class="row-sub">' + (x["for"] === "vesper" ? "For Vesper. " : "Added " + esc(B.ago(x.created)) + ". ") + esc(x.progress) + "</p>";
      case "retrying":
        return '<p class="row-sub">Last tried by ' + who(x.lastAgent) + ". " + esc(x.progress) + '</p><p class="row-sub">' + esc(x.error) + "</p>";
      case "gave_up":
        return '<p class="row-sub fail">' + esc(x.progress) + '</p><p class="row-sub">' + esc(x.error) + "</p>";
      case "refused":
        return '<p class="row-sub">' + who(x.agent) + ' finished at ' + t(x.finished) + '. <span class="fail">' + esc(x.progress.replace(/^Result written, but /, "But ")) + '</span></p><p class="row-sub">' + esc(x.error) + "</p>";
      case "done":
        if (x.dropped || !x.finished) return '<p class="row-sub">' + esc(x.progress) + "</p>";
        return '<p class="row-sub">' + who(x.agent) + " finished at " + t(x.finished) + ". " + esc(x.progress) + "</p>";
    }
    return "";
  }
  function taskMark(x) {
    if (x.state === "waiting" || x.state === "confirm") return '<span class="dot waiting" aria-hidden="true"></span>';
    if (x.state === "gave_up" || x.state === "refused") return '<span class="dot" style="background:var(--red)" aria-hidden="true"></span>';
    return "";
  }
  function renderTasks() {
    var all = B.tasks.map(function (x) { return task(x.id); });
    $("tasks-count").textContent = all.length + " on the board now";
    $("tasks-list").innerHTML = GROUPS.map(function (g) {
      var list = all.filter(function (x) { return g[1].indexOf(x.state) >= 0; });
      if (!list.length) return "";
      return '<h3 class="sub-h">' + g[0] + ' <span class="count">' + list.length + '</span></h3><ul class="rows">' + list.map(function (x) {
        return '<li><button type="button" class="row-btn" data-task="' + esc(x.id) + '">' +
          '<span class="row-top"><span class="row-title">' + taskMark(x) + '<span class="t">' + esc(x.title) + "</span></span>" +
          '<span class="row-aside">' + esc(x.id) + "</span></span>" + taskSub(x) + "</button></li>";
      }).join("") + "</ul>";
    }).join("");
  }

  /* ---------- watches ---------- */
  function watchSub(w) {
    if (w.health === "late") {
      return '<p class="row-sub warn">' + esc(w.warning) + '</p>';
    }
    if (w.health === "paused") return '<p class="row-sub">Paused. ' + esc(w.lastFound) + "</p>";
    if (w.health === "discarded") return '<p class="row-sub">Discarded. It will not run.</p>';
    var ran = w.lastRun ? "Ran at " + t(w.lastRun) + ": " + esc(stop(w.lastFound.charAt(0).toLowerCase() + w.lastFound.slice(1))) : esc(stop(w.lastFound));
    return '<p class="row-sub">' + ran + (w.nextRun ? " Next " + esc(when(w.nextRun)) + "." : "") + "</p>";
  }
  function watchMore(w) {
    var rows = [
      ["Looks at", link(w.target)],
      ["For", esc(w.what)],
      ["Then", esc(w.then)],
      ["Last run", w.lastRun ? esc(when(w.lastRun)) + ", " + esc(B.ago(w.lastRun)) + ". " + esc(w.health === "late" ? w.lastFound : "") : "Never"],
      ["Next run", w.health === "late" ? '<span class="warn">Overdue since ' + t(w.waitingSince) + "</span>"
        : w.nextRun ? esc(when(w.nextRun)) + ", " + esc(B.until(w.nextRun))
        : w.health === "paused" ? "Not until you confirm it" : "Not scheduled"],
      ["Today", w.today.runs + " run" + (w.today.runs === 1 ? "" : "s") + ", " + (w.today.found ? w.today.found + " found" : "nothing found")]
    ];
    return '<dl class="kv">' + rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>"; }).join("") + "</dl>";
  }
  function renderWatches() {
    var ws = B.watches.map(function (x) { return watch(x.id); });
    $("watches-count").textContent = ws.length;
    $("watches-list").innerHTML = ws.map(function (w) {
      var o = S.watchOpen === w.id;
      return '<li id="watch-' + esc(w.id) + '"><button type="button" class="row-btn" data-watch="' + esc(w.id) + '" aria-expanded="' + o + '">' +
        '<span class="row-top"><span class="row-title">' + (w.health === "late" ? '<span class="dot waiting" aria-hidden="true"></span>' : "") +
        '<span class="t">' + esc(w.name) + "</span></span>" +
        '<span class="row-aside">' + (w.health === "late" ? '<span class="warn">late</span> · ' : "") + "every " + esc(w.every) + "</span></span>" +
        watchSub(w) + "</button>" + (o ? '<div class="watch-more">' + watchMore(w) + "</div>" : "") + "</li>";
    }).join("");
  }
  $("watches-list").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-watch]"); if (!b) return;
    toggleRow("watch", b.getAttribute("data-watch"));
  });

  /* ---------- lately ---------- */
  function renderLately() {
    $("lately").innerHTML = B.events.map(function (e) {
      return "<li>" + t(e.at) + '<span><span class="who">' + esc(e.who) + '</span> <span class="what">' + esc(e.text) + "</span></span></li>";
    }).join("");
  }

  /* ---------- task detail ---------- */
  function fullDetail(id) {
    if (B.detail.taskId === id) return B.detail;
    if (B.detailFailed.taskId === id) return B.detailFailed;
    return null;
  }
  function cameFrom(x) {
    if (/^You\b/.test(x.from)) return "Typed by you at " + t(x.created);
    var m = /^Watch (W-\d+),\s*(.*)$/.exec(x.from);
    return (m ? "Found by watch " + esc(m[1]) + ", " + esc(m[2]) : "From " + esc(x.from)) + ", at " + t(x.created);
  }
  function statusLine(x) {
    var a = x.agent || x.lastAgent;
    switch (x.state) {
      case "done":
        if (x.dropped || !x.finished) return esc(x.progress);
        return esc(agentLabel(x.agent)) + " finished at " + t(x.finished) + ", " + esc(minutesBetween(x.created, x.finished)) + " after it was created. " + esc(x.progress);
      case "working":
        return esc(agentLabel(x.agent)) + " is on it." + (x["for"] === "vesper" ? "" : " Attempt " + Math.max(1, x.attempt) + " of 3.");
      case "waiting": return esc(agentLabel(x.agent)) + " stopped to ask you something.";
      case "confirm": return esc(x.progress);
      case "queued": return esc(x.progress);
      case "retrying": return esc(x.progress);
      case "gave_up": return esc(x.progress) + " The last was by " + esc(agentLabel(a)) + ".";
      case "refused": return esc(agentLabel(x.agent)) + " finished at " + t(x.finished) + ". The research notebook refused the result.";
    }
    return "";
  }
  /* Facts about the task that the status line above does not already say. */
  function standsRows(x) {
    var rows = [["Came in", cameFrom(x)]];
    if (x.state !== "confirm") rows.push(["Who can take it", x["for"] === "vesper" ? "Only Vesper" : "Any worker, 001 to 007"]);
    var a = x.agent ? agent(x.agent) : null;
    if (x.state === "working") {
      if (a && a.taskId === x.id && a.since) rows.push(["Since", t(a.since) + ", " + esc(B.ago(a.since))]);
      if (x.leaseUntil) rows.push(["Held until", t(x.leaseUntil) + ", " + esc(B.until(x.leaseUntil))]);
      rows.push(["Progress", esc(x.progress)]);
    }
    if (x.state === "waiting") {
      rows.push(["Progress", esc(x.progress)]);
    }
    if (x.state === "retrying") {
      rows.push(["Last tried by", esc(agentLabel(x.lastAgent))]);
      rows.push(["Next try", t(x.retryAt) + ", " + esc(B.until(x.retryAt)) + ". Attempt " + (x.attempt + 1) + " of 3."]);
    }
    if (x.state === "queued" && x["for"] !== "vesper") {
      var w = nextWake();
      if (w && !/wakes/.test(x.progress)) rows.push(["Next to wake", esc(w.name) + " at " + t(w.nextWake)]);
    }
    return '<dl class="kv stands">' + rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>"; }).join("") + "</dl>";
  }
  function nextWake() {
    var asleep = B.agents.filter(function (a) { return a.state === "asleep" && a.nextWake; })
      .sort(function (p, q) { return Date.parse(p.nextWake) - Date.parse(q.nextWake); });
    return asleep[0] || null;
  }

  /* A timeline built only from what the data records about this task: no invented events. */
  var SUBJECT = { "T-0412": "Marchetti", "T-0423": "Pinecrest" };
  function subjectOf(x) { var m = /^Research (.+)$/.exec(x.title); return m ? m[1] : SUBJECT[x.id] || null; }
  function shortTimeline(x0) {
    var x = B.task(x0.id), subj = subjectOf(x), a = x.agent ? B.agent(x.agent) : null, items = [];
    var onIt = a && a.taskId === x.id && a.since;
    var found = B.events.filter(function (e) { return e.who.indexOf("W-") === 0 && e.at === x.created && subj && e.text.indexOf(subj) >= 0; })[0];
    items.push({
      at: x.created, what: "Created", key: true,
      who: /^You/.test(x.from) ? "You" : found ? "Watch " + found.who : null,
      text: x.id === "T-0423" ? "“" + B.compose.typed + "”"
        : /^You/.test(x.from) ? "Typed by you."
        : found ? cap(found.text.replace(/^ran\.\s*/, "Ran. ")) : "Opened for any worker."
    });
    if (!items[0].who) { var wm = /^Watch (W-\d+)/.exec(x.from); if (wm) items[0].who = "Watch " + wm[1]; }
    if (x.id === "T-0423") items.push({ at: x.created, who: "Board", what: "Read it", text: "As a watch called " + B.compose.understood.name + "." });
    if (onIt && x.state === "working") items.push({ at: a.since, who: a.name, what: "Picked up", text: "Attempt " + x.attempt + " of 3." + (x.leaseUntil ? " Held until " + B.clock(x.leaseUntil) + "." : "") });
    B.events.forEach(function (e) {
      var mine = (subj && e.text.indexOf(subj) >= 0) || (onIt && e.who === a.name && Date.parse(e.at) >= Date.parse(a.since) && /^checked in/.test(e.text));
      if (!mine || e.who.indexOf("W-") === 0 || /^(typed|delivered|picked up)/.test(e.text)) return;
      var m;
      if ((m = /^checked in\.\s*(.*)$/.exec(e.text))) items.push({ at: e.at, who: e.who, what: "Checked in", text: m[1] });
      else if ((m = /^asked you:\s*(.*)$/.exec(e.text))) items.push({ at: e.at, who: e.who, what: "Asked you", text: cap(m[1]) });
      else if ((m = /^failed .*?, attempt (\d+)\.\s*(.*)$/.exec(e.text))) items.push({ at: e.at, who: e.who, what: "Failed", text: "Attempt " + m[1] + " of 3. " + m[2] });
      else items.push({ at: e.at, who: e.who, what: "Note", text: cap(e.text) });
    });
    if (x.state === "refused") {
      var r = x.result;
      items.push({ at: x.finished, who: agentLabel(x.agent), what: "Delivered", text: "Result written: " + words(r.fields.length) + " fields and " + words(r.facts.length) + " sourced facts." });
      items.push({ at: x.finished, who: "Research notebook", what: "Refused", bad: true, text: "Moved to Needs you." });
    } else if (x.finished) {
      items.push({ at: x.finished, who: agentLabel(x.agent), what: "Finished", key: true, text: x.progress });
    }
    items.sort(function (p, q) { return Date.parse(p.at) - Date.parse(q.at); });   /* stable: same-minute events keep their order */
    return items.concat(answerItems(x.id), nextItems(x0));
  }
  /* His own answer, if he has given one, is the latest thing that happened. */
  function answerItems(id) {
    var n = needFor(id);
    if (!n || !S.answered[n.id]) return [];
    return [{ at: B.now, who: "You", what: "Answered", key: true, text: "“" + S.answered[n.id] + "”. " + effect(n.id, S.answered[n.id]).say }];
  }
  /* What is already scheduled, drawn hollow. */
  function nextItems(x) {
    if (x.state === "retrying") return [{ at: x.retryAt, what: "Next try", next: true, text: "Offered again to any worker. Attempt " + (x.attempt + 1) + " of 3." }];
    if (x.state === "queued" && x["for"] !== "vesper") {
      var w = nextWake();
      if (w) return [{ at: w.nextWake, who: w.name, what: "Next", next: true, text: "Wakes and checks for work." }];
    }
    return [];
  }
  function timelineHtml(items) {
    return '<ol class="timeline">' + items.map(function (e) {
      var bad = e.bad || e.what === "Failed" || e.what === "Gave up";
      var key = e.key || e.what === "Created" || e.what === "Result" || e.what === "Delivered";
      return '<li class="' + (e.next ? "next" : bad ? "bad" : key ? "key" : "") + '">' + t(e.at) +
        '<div><p class="tl-what">' + esc(e.what) + (e.who ? ' <span class="tl-who">· ' + esc(e.who) + "</span>" : "") +
        '</p><p class="tl-text">' + esc(ours(e.text)) + "</p></div></li>";
    }).join("") + "</ol>";
  }
  function resultHtml(r) {
    if (!r) return "";
    if (r.kind === "report") {
      return '<section class="d-sec"><h3 class="d-h">Result</h3><div class="report d-text"><p class="report-title">' + esc(r.title) + "</p>" +
        r.paragraphs.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") + "</div>" +
        (r.sources.length ? '<p class="fact-src" style="margin-top:14px">Sources: ' + r.sources.map(link).join(", ") + "</p>" : "") + "</section>";
    }
    return '<section class="d-sec"><h3 class="d-h">Result</h3><dl class="kv result-dl">' + r.fields.map(function (f) {
      return "<dt>" + esc(f.label) + '</dt><dd class="' + (f.problem ? "problem" : "") + '">' + esc(f.value) + (f.problem ? " <span class=\"count\">(refused)</span>" : "") + "</dd>";
    }).join("") + "</dl></section>" +
      '<section class="d-sec"><h3 class="d-h">Facts, with their sources <span class="count">' + r.facts.length + '</span></h3><ol class="facts">' + r.facts.map(function (f) {
        return '<li><p class="fact-claim">' + esc(f.claim) + '</p><blockquote class="fact-quote">“' + esc(f.quote) + '”</blockquote><p class="fact-src">' + link(f.source) + "</p></li>";
      }).join("") + "</ol></section>";
  }
  function askHtml(n) {
    var extra = "";
    if (n.id === "N-2") extra = '<div class="need-draft">' + draftHtml(null) + "</div>";
    if (n.id === "N-5") extra = '<p class="d-ask-sub">What the board understood</p>' + readingRows(false);
    return '<div class="d-ask"><p class="d-ask-label">Needs you</p><p class="d-ask-h">' + needTitle(n) + "</p><p>" + esc(n.body) + "</p>" +
      extra + choicesHtml(n, "panel") + "</div>";
  }
  function renderPanel() {
    var id = S.panel, x = task(id);
    if (!x) {
      $("panel-id").textContent = id;
      $("panel-body").innerHTML = '<h2 class="d-title" id="panel-title">Not on the board</h2>' +
        '<p class="d-status">There is no task numbered ' + esc(id) + ". The link may be old or mistyped.</p>";
      return;
    }
    var d = fullDetail(id), n = needFor(id), failed = x.state === "gave_up" || x.state === "refused";
    $("panel-id").innerHTML = esc(x.id) + (x["for"] === "vesper" ? " · for Vesper" : "");
    var html = '<h2 class="d-title" id="panel-title">' + esc(x.title) + "</h2>" +
      '<p class="d-status' + (failed ? " fail" : "") + '">' + statusLine(x) + "</p>";
    if (x.error && (x.state === "retrying" || failed)) html += '<p class="d-error">' + esc(x.error) + "</p>";

    if (n) {
      if (!S.answered[n.id]) html += askHtml(n);
      else {
        html += '<div class="d-ask done">' + answeredHtml(n) + "</div>";
        if (n.id === "N-2") html += '<section class="d-sec"><h3 class="d-h">The reply</h3>' + draftHtml(SLOT[S.answered[n.id]]) + "</section>";
        if (n.id === "N-5") html += '<section class="d-sec"><h3 class="d-h">What the board understood</h3>' + readingRows(false) + "</section>";
      }
    }
    if (d) {
      html += '<section class="d-sec"><h3 class="d-h">Instructions</h3><p class="d-text">' + esc(d.instructions) + "</p>" +
        '<p class="d-muted">' + (d.origin.watch ? "Watch " + esc(d.origin.watch) + " found " + esc(d.origin.item) + (d.origin.url ? " at " + link(d.origin.url) : "") + "." : esc(d.origin.item) + ".") +
        " Result goes to: " + esc(d.delivery.toLowerCase()) + ".</p></section>";
    } else {
      html += '<section class="d-sec"><h3 class="d-h">Where it stands</h3>' + standsRows(x) + "</section>";
    }
    html += resultHtml(B.task(id).result);
    var items = d ? d.timeline.concat(answerItems(id)) : shortTimeline(x);
    html += '<section class="d-sec"><h3 class="d-h">Timeline</h3>' + timelineHtml(items) +
      (d ? "" : '<p class="d-muted tl-note">Only what the board recorded for this task.</p>') + "</section>";
    $("panel-body").innerHTML = html;
  }

  function showPanel(id) {
    if (!S.panel) S.lastFocus = document.activeElement;
    S.panel = id;
    renderPanel();
    $("panel").hidden = false; $("scrim").hidden = false;
    document.body.style.overflow = "hidden";
    $("panel-body").scrollTop = 0;
    $("panel").focus({ preventScroll: true });
  }
  function hidePanel() {
    if (!S.panel) return;
    S.panel = null;
    $("panel").hidden = true; $("scrim").hidden = true;
    document.body.style.overflow = "";
    if (S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus({ preventScroll: true });
  }
  function openPanel(id) {
    var was = S.panel;
    if (!was) remember();
    showPanel(id);
    if (was) replaceEntry(); else pushEntry();
  }
  /* Close it the way Back would, so the history stays in step; then do what was asked. */
  function closePanel() { leavePanelThen(null); }
  function leavePanelThen(fn) {
    if (!S.panel) { if (fn) fn(); return; }
    if (isPushed()) { S.afterBack = fn; S.noRestore = !!fn; history.back(); return; }
    hidePanel(); replaceEntry();
    if (fn) fn();
  }
  $("panel-close").addEventListener("click", closePanel);
  $("scrim").addEventListener("click", closePanel);
  $("panel").addEventListener("keydown", function (ev) {
    if (ev.key !== "Tab") return;
    var f = $("panel").querySelectorAll("button, a[href], [contenteditable='true']");
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  });

  /* ---------- rows that open in place: one agent or one watch at a time ---------- */
  function toggleRow(kind, id) {
    var key = kind === "agent" ? "agentOpen" : "watchOpen", other = kind === "agent" ? "watchOpen" : "agentOpen";
    var sel = "[data-" + kind + '="' + id + '"]';
    if (S[key] === id) {
      if (isPushed()) { S.focusAfter = sel; history.back(); return; }
      S[key] = null; replaceEntry(); renderAgents(); renderWatches(); refocus(sel);
      return;
    }
    var wasOpen = S.agentOpen || S.watchOpen;
    if (!wasOpen) remember();
    S[key] = id; S[other] = null;
    renderAgents(); renderWatches();
    if (wasOpen) replaceEntry(); else pushEntry();
    refocus(sel);
  }
  function refocus(sel) { var b = document.querySelector(sel); if (b) b.focus({ preventScroll: true }); }

  /* ---------- history: each thing he opens is a step that Back closes ---------- */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  var lastHref = location.href;
  function hashNow() {
    var parts = [];
    if (S.agentOpen) parts.push("agent=" + S.agentOpen);
    if (S.watchOpen) parts.push("watch=" + S.watchOpen);
    if (S.panel) parts.push("task=" + encodeURIComponent(S.panel));
    var keep = parseHash().theme; if (keep) parts.push("theme=" + keep);
    return parts.length ? "#" + parts.join("&") : location.pathname + location.search;
  }
  function isPushed() { return !!(history.state && history.state.quiet && history.state.pushed); }
  function remember() {             /* note where he is on the entry he is leaving */
    var st = history.state && history.state.quiet ? history.state : {};
    try { history.replaceState({ quiet: 1, pushed: st.pushed, y: window.scrollY }, ""); } catch (e) {}
  }
  function pushEntry() { try { history.pushState({ quiet: 1, pushed: 1 }, "", hashNow()); } catch (e) {} lastHref = location.href; }
  function replaceEntry() {
    var st = history.state && history.state.quiet ? history.state : {};
    try { history.replaceState({ quiet: 1, pushed: st.pushed, y: st.y }, "", hashNow()); } catch (e) {}
    lastHref = location.href;
  }
  function onNavigate() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    var st = history.state;
    if (!(st && st.quiet)) { applyHash(); return; }   /* a link typed or pasted by hand */
    var h = parseHash();
    S.agentOpen = h.agent && B.agent(h.agent) ? h.agent : null;
    S.watchOpen = !S.agentOpen && h.watch && B.watch(h.watch) ? h.watch : null;
    renderAgents(); renderWatches();
    if (h.task) showPanel(h.task); else hidePanel();
    if (!S.noRestore && typeof st.y === "number") window.scrollTo(0, st.y);
    S.noRestore = false;
    if (S.focusAfter) { refocus(S.focusAfter); S.focusAfter = null; }
    var fn = S.afterBack; S.afterBack = null; if (fn) fn();
  }
  window.addEventListener("popstate", onNavigate);
  window.addEventListener("hashchange", onNavigate);

  /* ---------- keyboard ---------- */
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      if (S.panel) { ev.preventDefault(); closePanel(); return; }
      if (S.compose === "reading" && document.activeElement === input) { S.compose = "closed"; renderReading(); }
      return;
    }
    if (ev.key === "/" && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      var el = document.activeElement;
      var typing = el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.isContentEditable);
      if (typing) return;
      ev.preventDefault();
      leavePanelThen(function () { input.focus(); window.scrollTo({ top: 0 }); });
    }
  });

  /* ---------- theme ---------- */
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function isDark() {
    var a = document.documentElement.getAttribute("data-theme");
    return a ? a === "dark" : !!(mq && mq.matches);
  }
  function renderTheme() { $("theme").textContent = isDark() ? "Light" : "Dark"; }
  $("theme").addEventListener("click", function () {
    var next = isDark() ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("quiet-theme", next); } catch (e) {}
    renderTheme();
  });
  if (mq && mq.addEventListener) mq.addEventListener("change", renderTheme);

  /* ---------- live region ---------- */
  function say(s) { var l = $("live"); l.textContent = ""; setTimeout(function () { l.textContent = s; }, 30); }

  /* ---------- Lately rides along on a laptop: it scrolls with the page until its end is in view, then stays ---------- */
  var side = document.querySelector(".side");
  function placeSide() {
    var top = 72, room = window.innerHeight - side.offsetHeight - 24;
    side.style.setProperty("--side-top", Math.min(top, room) + "px");
  }
  window.addEventListener("resize", placeSide);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeSide);

  /* ---------- deep links ---------- */
  function parseHash() {
    var out = {};
    location.hash.replace(/^#/, "").split("&").forEach(function (p) {
      if (!p) return;
      var i = p.indexOf("=");
      out[decodeURIComponent(i < 0 ? p : p.slice(0, i))] = i < 0 ? true : decodeURIComponent(p.slice(i + 1));
    });
    return out;
  }
  function applyHash() {
    var h = parseHash();
    lastHref = location.href;
    if (h.cleared) {
      B.needsMe.forEach(function (n) {
        var o = n.options.filter(function (x) { return !NAVIGATE[n.id + "|" + x]; })[0];
        answer(n.id, o, true);
      });
    }
    if (h.compose) {
      input.value = B.compose.typed; S.readTyped = B.compose.typed;
      S.compose = S.answered["N-5"] ? "done" : "reading"; S.editing = h.compose === "edit";
    }
    S.agentOpen = h.agent && B.agent(h.agent) ? h.agent : null;
    S.watchOpen = !S.agentOpen && h.watch && B.watch(h.watch) ? h.watch : null;
    renderAll(); grow();
    if (h.task) showPanel(h.task); else hidePanel();
    var target = S.agentOpen ? $("agent-" + S.agentOpen) : S.watchOpen ? $("watch-" + S.watchOpen) : h.needs ? $("needs") : null;
    if (target) requestAnimationFrame(function () {
      target.scrollIntoView({ block: h.needs ? "start" : "center" });
    });
    if (h.compose) input.focus({ preventScroll: true });
  }

  function renderAll() { renderNeeds(); renderAgents(); renderTasks(); renderWatches(); renderReading(); if (S.panel) renderPanel(); placeSide(); }

  renderHeader(); renderExamples(); renderLately(); renderTheme();
  applyHash();
})();
