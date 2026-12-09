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
  function words(n) {
    return ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n] || String(n);
  }
  function agentLabel(id) { var a = B.agent(id); return a ? a.name : id; }
  function minutesBetween(a, b) { return B.dur(Date.parse(b) - Date.parse(a)); }

  /* ---------- state ---------- */
  var S = {
    answered: {},          /* needId -> option text */
    order: [],             /* answer order, for undo */
    compose: "closed",     /* closed | reading | done */
    editing: false,
    agentOpen: null,
    watchOpen: null,
    panel: null,           /* task id */
    lastFocus: null
  };

  /* What each choice does. The words are the interface's own; the names and times are the data's. */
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
        var slot = opt === "Tuesday 10:00" ? "Tuesday 15 Dec at 10:00" : "Thursday 17 Dec at 15:30";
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
  /* Choices that do not resolve the item, only take him somewhere. */
  var NAVIGATE = { "N-2|Show me the draft": function () { openPanel("T-0412"); }, "N-5|Edit": function () { openCompose(true); } };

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

  /* ---------- give work ---------- */
  var input = $("ask-input");
  input.placeholder = B.compose.placeholder;
  function grow() { input.style.height = "auto"; input.style.height = input.scrollHeight + "px"; }
  input.addEventListener("input", grow);
  input.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); submitAsk(); }
  });
  $("ask").addEventListener("submit", function (ev) { ev.preventDefault(); submitAsk(); });

  function renderExamples() {
    $("examples").innerHTML = '<span class="ex-h">For example</span>' + B.compose.examples.map(function (x, i) {
      return '<button type="button" data-ex="' + i + '">' + esc(x) + "</button>";
    }).join("");
  }
  $("examples").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-ex]"); if (!b) return;
    input.value = B.compose.examples[+b.getAttribute("data-ex")]; grow(); input.focus();
  });

  function submitAsk() {
    if (!input.value.trim()) { input.focus(); $("ask-hint").textContent = "Type a job first, in your own words."; return; }
    S.compose = "reading"; S.editing = false;
    renderReading();
    say("The board read it as a watch. Confirm or edit below.");
  }
  function openCompose(edit) {
    if (!input.value.trim()) input.value = B.compose.typed;
    grow();
    S.compose = S.answered["N-5"] === "Confirm" ? "done" : "reading";
    S.editing = !!edit && S.compose === "reading";
    renderReading();
    window.scrollTo({ top: 0 });
    if (S.editing) { var f = $("reading").querySelector("[contenteditable]"); if (f) f.focus(); }
  }

  function renderReading() {
    var r = $("reading"), u = B.compose.understood;
    $("examples").hidden = S.compose !== "closed";
    if (S.compose === "closed") { r.hidden = true; r.innerHTML = ""; return; }
    r.hidden = false;
    if (S.compose === "done") {
      var started = S.answered["N-5"] === "Confirm";
      r.innerHTML = '<p class="reading-done">' + (started
        ? "Started <b>" + esc(u.name) + "</b>. First run at 18:00, by any worker."
        : "Discarded <b>" + esc(u.name) + "</b>. Nothing will run.") +
        ' <button type="button" class="btn btn-plain" data-act="undo-compose">Undo</button></p>';
      return;
    }
    var ed = S.editing ? ' contenteditable="true" spellcheck="false"' : "";
    var rows = [
      ["Watches", esc(u.watches)],
      ["Looking for", esc(u.lookingFor)],
      ["How often", esc(u.every)],
      ["Instructions", esc(u.instructions)],
      ["Result", '<span class="fields-inline">' + u.resultFields.map(function (f) { return "<span>" + esc(f) + "</span>"; }).join("") + "</span>"],
      ["Who takes it", esc(u.whoCanTakeIt)],
      ["Sent as", esc(u.delivery)]
    ];
    r.innerHTML =
      '<p class="reading-lede">Read as a <b>' + esc(u.type.toLowerCase()) + "</b> called <b>" + esc(u.name) + "</b>." +
      (S.editing ? ' <span class="count">Editing. Change any line, then confirm.</span>' : "") + "</p>" +
      '<dl class="kv">' + rows.map(function (x) {
        return '<div class="row"><dt>' + x[0] + "</dt><dd" + ed + ">" + x[1] + "</dd></div>";
      }).join("") +
      '<div class="row unsure"><dt>Not sure about</dt><dd>' + esc(u.unsure) + "</dd></div></dl>" +
      '<div class="choices">' +
      '<button type="button" class="btn btn-ink" data-act="confirm">Confirm</button>' +
      '<button type="button" class="btn" data-act="edit">' + (S.editing ? "Done editing" : "Edit") + "</button>" +
      '<button type="button" class="btn btn-plain" data-act="cancel">Cancel</button></div>' +
      '<p class="reading-note">A mock-up: whatever you type, it shows this one prepared reading.</p>';
  }
  $("reading").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]"); if (!b) return;
    var a = b.getAttribute("data-act");
    if (a === "confirm") {
      if (!S.answered["N-5"]) answer("N-5", "Confirm", true);
      S.compose = "done"; S.editing = false; input.value = ""; grow();
      renderAll(); say("Watch started. First run at 18:00.");
      var u = $("reading").querySelector("[data-act]"); if (u) u.focus();
    } else if (a === "edit") {
      S.editing = !S.editing; renderReading();
      var f = $("reading").querySelector(S.editing ? "[contenteditable]" : '[data-act="edit"]'); if (f) f.focus();
    } else if (a === "cancel") {
      S.compose = "closed"; S.editing = false; renderReading(); input.focus();
    } else if (a === "undo-compose") {
      unanswer("N-5"); input.value = B.compose.typed; grow();
      S.compose = "reading"; renderAll(); input.focus();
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
  function choicesHtml(n) {
    return '<div class="choices" role="group" aria-label="' + esc(n.title) + '">' + n.options.map(function (o) {
      return '<button type="button" class="btn" data-need="' + esc(n.id) + '" data-opt="' + esc(o) + '">' + esc(o) + "</button>";
    }).join("") + "</div>";
  }
  function answeredHtml(n) {
    return '<p class="answered-line"><b>' + esc(n.title) + "</b><span>" + esc(effect(n.id, S.answered[n.id]).say) + "</span>" +
      '<button type="button" class="btn btn-plain" data-undo="' + esc(n.id) + '">Undo</button></p>';
  }
  function renderNeeds() {
    var open = openNeeds();
    $("needs-count").textContent = open.length ? open.length : "";
    var html = B.needsMe.map(function (n) {
      if (S.answered[n.id]) return '<li class="answered" id="need-' + esc(n.id) + '">' + answeredHtml(n) + "</li>";
      return '<li id="need-' + esc(n.id) + '"><h3 class="need-title">' + needTitle(n) + '</h3><p class="need-body">' + esc(n.body) +
        '</p><p class="need-meta">' + needMeta(n) + "</p>" + choicesHtml(n) + "</li>";
    });
    /* Open items first, answered ones after them, in the order he answered. */
    var openHtml = [], doneHtml = [];
    B.needsMe.forEach(function (n, i) { (S.answered[n.id] ? doneHtml : openHtml).push(html[i]); });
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
    if (id === "N-5") S.compose = S.compose === "closed" ? "closed" : "done";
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
      if (nav) { nav(); return; }
      answer(id, opt);
      renderAll();
      var undo = document.querySelector('[data-undo="' + id + '"]');
      if (undo) undo.focus({ preventScroll: true });
      return;
    }
    var u = ev.target.closest("[data-undo]");
    if (u) {
      var nid = u.getAttribute("data-undo");
      unanswer(nid); renderAll(); say("Undone. " + countWords());
      var first = document.querySelector('[data-need="' + nid + '"]'); if (first) first.focus({ preventScroll: true });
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
  function agentMore(a) {
    var tk = a.taskId ? task(a.taskId) : null, rows = [];
    rows.push(["Checked in", a.lastCheckIn ? t(a.lastCheckIn) + ", " + esc(B.ago(a.lastCheckIn)) : "Never"]);
    rows.push(["On", tk ? '<button type="button" class="tlink" data-task="' + esc(tk.id) + '">' + esc(tk.id) + " " + esc(tk.title) + "</button>" : "Nothing"]);
    if (a.state === "working" && tk && tk.leaseUntil) rows.push(["Held until", t(tk.leaseUntil) + ", " + esc(B.until(tk.leaseUntil))]);
    if (a.state === "asleep") rows.push(["Wakes", t(a.nextWake) + ", " + esc(B.until(a.nextWake))]);
    rows.push(["Done today", a.doneToday ? String(a.doneToday) : "None"]);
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
    var id = b.getAttribute("data-agent");
    S.agentOpen = S.agentOpen === id ? null : id;
    renderAgents();
    var nb = document.querySelector('[data-agent="' + id + '"]'); if (nb) nb.focus({ preventScroll: true });
  });

  /* ---------- tasks ---------- */
  var GROUPS = [
    ["In progress", ["working"]],
    ["Waiting on you", ["waiting", "confirm"]],
    ["Queued", ["queued"]],
    ["Trouble", ["retrying", "gave_up", "refused"]],
    ["Finished today", ["done"]]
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
    $("tasks-count").textContent = all.length;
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
      ["Next run", w.health === "late" ? '<span class="warn">Overdue since ' + t(w.waitingSince) + "</span>" : w.nextRun ? esc(when(w.nextRun)) + ", " + esc(B.until(w.nextRun)) : "Not scheduled"],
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
    var id = b.getAttribute("data-watch");
    S.watchOpen = S.watchOpen === id ? null : id;
    renderWatches();
    var nb = document.querySelector('[data-watch="' + id + '"]'); if (nb) nb.focus({ preventScroll: true });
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
  function statusLine(x) {
    var a = x.agent || x.lastAgent;
    switch (x.state) {
      case "done":
        if (x.dropped || !x.finished) return esc(x.progress);
        return esc(agentLabel(x.agent)) + " finished at " + t(x.finished) + ", " + esc(minutesBetween(x.created, x.finished)) + " after it was created. " + esc(x.progress);
      case "working":
        return esc(agentLabel(x.agent)) + " is on it" + (x.leaseUntil ? ", held until " + t(x.leaseUntil) : "") + ". Attempt " + x.attempt + " of 3.";
      case "waiting": return esc(agentLabel(x.agent)) + " stopped to ask you something.";
      case "confirm": return "Waiting for you to confirm what the board understood.";
      case "queued": return esc(x.progress);
      case "retrying": return esc(x.progress);
      case "gave_up": return esc(x.progress) + " The last was by " + esc(agentLabel(a)) + ".";
      case "refused": return esc(agentLabel(x.agent)) + " finished at " + t(x.finished) + ". The research notebook refused the result.";
    }
    return "";
  }
  function shortTimeline(x) {
    var items = [{ at: x.created, what: "Created", text: x.from === "You" ? "Typed by you." : "From " + x.from + ".", key: true }];
    var a = x.agent ? B.agent(x.agent) : null;
    if (a && a.taskId === x.id && a.since && x.state !== "waiting") items.push({ at: a.since, who: a.name, what: "Picked up", text: "Attempt " + x.attempt + " of 3." });
    if (a && a.taskId === x.id && x.state === "waiting") items.push({ at: a.since, who: a.name, what: "Asked you", text: x.progress });
    if (x.finished) items.push({ at: x.finished, who: x.state === "refused" ? "Board" : agentLabel(x.agent), what: x.state === "refused" ? "Refused" : "Finished", text: B.task(x.id).progress, bad: x.state === "refused", key: x.state !== "refused" });
    return items;
  }
  function timelineHtml(items) {
    return '<ol class="timeline">' + items.map(function (e) {
      var bad = e.bad || e.what === "Failed" || e.what === "Gave up";
      var key = e.key || e.what === "Created" || e.what === "Result" || e.what === "Delivered";
      return '<li class="' + (bad ? "bad" : key ? "key" : "") + '">' + t(e.at) +
        '<div><p class="tl-what">' + esc(e.what) + (e.who ? ' <span class="tl-who">· ' + esc(e.who) + "</span>" : "") +
        '</p><p class="tl-text">' + esc(e.text) + "</p></div></li>";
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
  function renderPanel() {
    var id = S.panel, x = task(id);
    if (!x) return;
    var d = fullDetail(id), n = needFor(id), failed = x.state === "gave_up" || x.state === "refused";
    $("panel-id").innerHTML = esc(x.id) + (x["for"] === "vesper" ? " · for Vesper" : "");
    var html = '<h2 class="d-title" id="panel-title">' + esc(x.title) + "</h2>" +
      '<p class="d-status' + (failed ? " fail" : "") + '">' + statusLine(x) + "</p>";
    if (x.error && (x.state === "retrying" || failed)) html += '<p class="d-error">' + esc(x.error) + "</p>";

    if (n) {
      html += S.answered[n.id]
        ? '<div class="d-ask" style="border-top-color:var(--line)">' + answeredHtml(n) + "</div>"
        : '<div class="d-ask"><p class="d-ask-label">Needs you</p><p class="d-ask-h">' + needTitle(n) + "</p><p>" + esc(n.body) + "</p>" + choicesHtml(n) + "</div>";
    }
    if (d) {
      html += '<section class="d-sec"><h3 class="d-h">Instructions</h3><p class="d-text">' + esc(d.instructions) + "</p>" +
        '<p class="d-muted">' + (d.origin.watch ? "Watch " + esc(d.origin.watch) + " found " + esc(d.origin.item) + (d.origin.url ? " at " + link(d.origin.url) : "") + "." : esc(d.origin.item) + ".") +
        " Result goes to: " + esc(d.delivery.toLowerCase()) + ".</p></section>";
    } else if (x.state !== "done" || x.dropped) {
      html += '<section class="d-sec"><h3 class="d-h">Where it stands</h3><p class="d-text">' + esc(x.progress) + '</p><p class="d-muted">' +
        (x.from === "You" ? "You gave this" : "From " + esc(x.from)) + " at " + t(x.created) + "." +
        (x["for"] === "vesper" ? " Only Vesper can take it." : " Any worker can take it.") + "</p></section>";
    } else {
      html += '<section class="d-sec"><h3 class="d-h">Where it came from</h3><p class="d-text">' + (x.from === "You" ? "You gave this" : "From " + esc(x.from)) + " at " + t(x.created) + ".</p></section>";
    }
    if (x.state === "confirm" || id === "T-0423") {
      html += '<section class="d-sec"><button type="button" class="btn" data-act="open-reading">Show what the board understood</button></section>';
    }
    html += resultHtml(B.task(id).result);
    html += '<section class="d-sec"><h3 class="d-h">Timeline</h3>' + timelineHtml(d ? d.timeline : shortTimeline(x)) + "</section>";
    $("panel-body").innerHTML = html;
  }
  $("panel-body").addEventListener("click", function (ev) {
    if (ev.target.closest('[data-act="open-reading"]')) { closePanel(); openCompose(false); }
  });

  function openPanel(id) {
    if (!B.task(id)) {
      S.panel = id;
      $("panel-id").textContent = id;
      $("panel-body").innerHTML = '<h2 class="d-title" id="panel-title">Not on the board</h2>' +
        '<p class="d-status">There is no task numbered ' + esc(id) + ". The link may be old or mistyped.</p>";
      $("panel").hidden = false; $("scrim").hidden = false;
      document.body.style.overflow = "hidden";
      $("panel").focus({ preventScroll: true });
      return;
    }
    if (!S.panel) S.lastFocus = document.activeElement;
    S.panel = id;
    renderPanel();
    $("panel").hidden = false; $("scrim").hidden = false;
    document.body.style.overflow = "hidden";
    $("panel-body").scrollTop = 0;
    setHash("task=" + id);
    $("panel").focus({ preventScroll: true });
  }
  function closePanel() {
    if (!S.panel) return;
    S.panel = null;
    $("panel").hidden = true; $("scrim").hidden = true;
    document.body.style.overflow = "";
    setHash("");
    if (S.lastFocus && document.contains(S.lastFocus)) S.lastFocus.focus({ preventScroll: true });
  }
  $("panel-close").addEventListener("click", closePanel);
  $("scrim").addEventListener("click", closePanel);
  $("panel").addEventListener("keydown", function (ev) {
    if (ev.key !== "Tab") return;
    var f = $("panel").querySelectorAll("button, a[href]");
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  });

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
      if (S.panel) closePanel();
      input.focus();
      window.scrollTo({ top: 0 });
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
  function setHash(h) {
    var keep = parseHash().theme;
    var s = h + (keep ? (h ? "&" : "") + "theme=" + keep : "");
    try { history.replaceState(null, "", s ? "#" + s : location.pathname + location.search); } catch (e) {}
  }
  function applyHash() {
    var h = parseHash();
    if (h.cleared) {
      B.needsMe.forEach(function (n) {
        var o = n.options.filter(function (x) { return !NAVIGATE[n.id + "|" + x]; })[0];
        answer(n.id, o, true);
      });
    }
    if (h.compose) { input.value = B.compose.typed; S.compose = "reading"; S.editing = h.compose === "edit"; }
    if (h.agent && B.agent(h.agent)) S.agentOpen = h.agent;
    if (h.watch && B.watch(h.watch)) S.watchOpen = h.watch;
    renderAll(); grow();
    if (h.task) openPanel(h.task); else if (S.panel) closePanel();
    var target = h.agent ? $("agent-" + h.agent) : h.watch ? $("watch-" + h.watch) : h.needs ? $("needs") : null;
    if (target) requestAnimationFrame(function () {
      target.scrollIntoView({ block: h.needs ? "start" : "center" });
    });
  }
  window.addEventListener("hashchange", applyHash);

  function renderAll() { renderNeeds(); renderAgents(); renderTasks(); renderWatches(); renderReading(); if (S.panel) renderPanel(); }

  renderHeader(); renderExamples(); renderLately(); renderTheme();
  applyHash();
})();
