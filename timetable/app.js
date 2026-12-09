/* Agent Board, the timetable.
 * Every time printed here comes from shared/data.js. The clock is frozen at BOARD.now. */
(function () {
  "use strict";
  var B = window.BOARD;
  var NOW = Date.parse(B.now);
  var DAY0 = B.now.slice(0, 10);
  var TZ = B.now.slice(19);
  var app = document.getElementById("app");
  var sheet = document.getElementById("sheet");
  var live = document.getElementById("live");

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ms(iso) { return Date.parse(iso); }
  function hm(iso) { return B.clock(iso); }
  function at(hhmm, dayOffset) {               /* an ISO time in the board's own zone */
    var d = DAY0;
    if (dayOffset) {
      var t = new Date(Date.parse(DAY0 + "T12:00:00Z") + dayOffset * 864e5);
      d = t.toISOString().slice(0, 10);
    }
    return d + "T" + hhmm + ":00" + TZ;
  }
  function isToday(iso) { return iso.slice(0, 10) === DAY0; }
  function since(iso) { return B.dur(NOW - ms(iso)); }
  function agentLink(who) {
    var a = B.agent(who === "Vesper" ? "vesper" : who);
    if (!a) return esc(who);
    return '<a class="svc" href="#agent=' + a.id + '">' + esc(a.name) + "</a>";
  }
  function whoHTML(who) {
    if (!who) return "";
    if (/^W-\d+$/.test(who)) return '<a class="svc" href="#watches">' + esc(who) + "</a>";
    return agentLink(who);
  }
  function taskLink(id, label) {
    return '<a class="ref' + (label && label !== id ? " ref-long" : "") + '" href="#task=' + id + '">' + esc(label || id) + "</a>";
  }
  function shortTitle(t) { return t.title.replace(/^Research /, ""); }
  function say(msg) { live.textContent = ""; setTimeout(function () { live.textContent = msg; }, 30); }

  /* ---------- state ---------- */
  var S = {
    answered: {},          /* N-x -> { option } */
    order: [],             /* answered ids, latest last */
    showEarly: false,
    compose: { text: "", phase: "idle", error: "" },   /* idle | reading | entered */
    draft: false           /* the Marchetti draft unfolded under N-2 */
  };
  function open(id) { return !S.answered[id]; }
  function ans(id) { return S.answered[id] ? S.answered[id].option : null; }
  function setAnswer(id, option) {
    S.answered[id] = { option: option };
    S.order = S.order.filter(function (x) { return x !== id; });
    S.order.push(id);
  }
  function unanswer(id) {
    delete S.answered[id];
    S.order = S.order.filter(function (x) { return x !== id; });
  }
  var NOWT = hm(B.now);
  var DRAFT_OPT = "Show me the draft";
  var TIMES = { "Tuesday 10:00": "Tuesday 15 December at 10:00", "Thursday 15:30": "Thursday 17 December at 15:30" };

  /* ---------- what each task and agent is now, once his answers are taken into account ----------
   * Every table and sheet reads these, so one answer changes the whole sheet at once, and Undo puts it back. */
  function taskView(t) {
    var n = heldFor(t.id), o = n && ans(n.id);
    var v = { t: t, id: t.id, state: t.state, agent: t.agent, lastAgent: t.lastAgent, forV: t["for"] === "vesper",
      progress: t.progress, need: n, answer: o, waitFor: null, result: t.result };
    if (!o) return v;
    switch (n.id) {
      case "N-1":
        v.state = "working";
        v.progress = "Back at work since " + NOWT + (o === "Research both" ? ", researching both: Orrin Biosciences and Orrin Maps." : ", researching " + o + ".");
        break;
      case "N-2":
        v.state = "working";
        v.progress = "Filling in " + TIMES[o] + " and sending the reply from your account.";
        break;
      case "N-3":
        v.agent = null;
        if (o === "Give it to Vesper") { v.state = "queued"; v.forV = true; v.waitFor = "Vesper"; v.progress = "Given to Vesper at " + NOWT + ". It can sign in as you; it takes this when it is free."; }
        else if (o === "Try again") { v.state = "queued"; v.progress = "Offered to any worker again at " + NOWT + "."; }
        else { v.state = "dropped"; v.progress = "Dropped by you at " + NOWT + ". Nobody will try it again."; }
        break;
      case "N-4":
        if (o === "Send it back to 003") {
          v.state = "queued"; v.agent = null; v.lastAgent = "003"; v.waitFor = "003";
          v.progress = "Sent back to 003 at " + NOWT + ". It takes it up when it has finished Tidewater Labs.";
        } else {
          v.state = "done";
          v.progress = "Sent to the research notebook at " + NOWT + (o === "Send it as 50" ? " with headcount 50." : " without a headcount.");
          v.result = { kind: t.result.kind, facts: t.result.facts, fields: t.result.fields.map(function (f) {
            return f.problem ? (o === "Send it as 50" ? { label: f.label, value: "50", note: "Your figure. The page says " + f.value + "." } : null) : f;
          }).filter(Boolean) };
        }
        break;
      case "N-5":
        if (o === "Confirm") { v.state = "entered"; v.progress = "Confirmed at " + NOWT + ". It runs as regular service W-04, first run at 18:00."; }
        else { v.state = "dropped"; v.progress = "Discarded by you at " + NOWT + ". It will not run."; }
        break;
    }
    return v;
  }
  function agentView(a) {
    var v = {};
    Object.keys(a).forEach(function (k) { v[k] = a[k]; });
    if (a.state === "waiting") {
      var n = heldFor(a.taskId);
      if (n && ans(n.id)) { v.state = "working"; v.since = B.now; v.now = taskView(B.task(a.taskId)).progress; v.resumed = true; }
    }
    return v;
  }
  function heldFor(taskId) {
    for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].taskId === taskId) return B.needsMe[i];
    return null;
  }
  function openHeld(taskId) { var n = heldFor(taskId); return n && open(n.id) ? n : null; }
  function w04State() {
    var a = S.answered["N-5"];
    if (!a) return "pending";
    if (a.option === "Confirm") return "confirmed";
    if (a.option === "Discard") return "discarded";
    return "pending";
  }

  /* ---------- the day: what happened (above the line) ---------- */
  var CODES = {
    n: "entered the timetable: a new task",
    d: "departs: picked up by a service",
    a: "arrives: result delivered",
    x: "failed, or the result was refused",
    g: "given up after three attempts",
    q: "asked you a question",
    c: "checked in",
    r: "regular service runs",
    w: "wakes and looks for work",
    h: "hold ends: the task is held for the service until then",
    o: "offered again after a failure",
    l: "due, not claimed: late",
    y: "released by your answer"
  };
  /* the data calls Table 2 "Needs me"; on this sheet it is "Held for you" */
  function ourWords(s) { return String(s).replace(/Moved to Needs me\./, "Held for you, Table 2.").replace(/Needs me/g, "Held for you"); }
  function released(n) {             /* one line on the timetable for each answer */
    var o = ans(n.id), v = taskView(B.task(n.taskId)), a = B.agent(n.from === "Vesper" ? "vesper" : n.from);
    var resumes = a && a.taskId === n.taskId && a.state === "waiting";
    return { at: B.now, code: resumes ? "d" : "y", who: resumes ? a.name : "You", task: n.taskId,
      text: resumes ? (n.id === "N-1" ? "Back at work on Orrin. You chose: " + o + "." : "Back at work on the Marchetti reply. You chose " + o + "; it fills that in and sends.")
                    : n.title + ". You chose: " + o + ". " + v.progress };
  }

  function pastEntries() {
    var E = [], seq = 0;
    function add(o) { o.seq = seq++; E.push(o); }
    var w01 = B.watch("W-01"), w02 = B.watch("W-02"), w03 = B.watch("W-03");

    add({ at: w02.lastRun, code: "r", who: w02.id, text: w02.name + " ran. " + w02.lastFound });
    add({ at: w03.lastRun, code: "r", who: w03.id, text: w03.name + " ran. " + w03.lastFound });
    /* W-03 runs every 2 hours; the warning names the 10:00, 12:00 and 14:00 runs */
    [0, 2, 4].forEach(function (h) {
      var t = at(String(parseInt(hm(w03.waitingSince), 10) + h).padStart(2, "0") + hm(w03.waitingSince).slice(2));
      add({ at: t, code: "l", who: w03.id, late: true,
        text: h === 0 ? "The " + hm(t) + " run of " + w03.name + " was due. No worker has claimed it."
                      : "The " + hm(t) + " run was due. It waits behind the " + hm(w03.waitingSince) + " run." });
    });

    function timeline(d, keep) {
      d.timeline.forEach(function (s) {
        var code = { "Created": "n", "Picked up": "d", "Failed": "x", "Gave up": "g", "Delivered": "a" }[s.what];
        if (!code || (keep && keep.indexOf(s.what) < 0)) return;
        var t = B.task(d.taskId), text;
        if (code === "n") text = t.title + ". From " + (d.origin.watch ? "watch " + d.origin.watch : "you") + ".";
        else if (code === "d") text = t.title + ". " + (s.text.indexOf("Attempt") === 0 ? s.text : "Picked up.");
        else text = ourWords(s.text);
        add({ at: s.at, code: code, who: code === "n" ? (d.origin.watch || "You") : s.who, text: text, task: d.taskId,
              held: code === "g" ? d.taskId : null });
      });
    }
    timeline(B.detailFailed);
    timeline(B.detail, ["Created", "Picked up", "Delivered"]);

    B.tasks.forEach(function (t) {
      if (t.id === B.detail.taskId || t.id === B.detailFailed.taskId) return;
      if (isToday(t.created)) {
        var from = /^Watch (W-\d+)/.exec(t.from);
        add({ at: t.created, code: "n", who: from ? from[1] : "You", task: t.id,
          text: t.title + "." + (t["for"] === "vesper" ? " For Vesper by name." : "") + (t.state === "confirm" && open(heldFor(t.id).id) ? " Waits for your confirmation." : ""),
          held: t.state === "confirm" ? t.id : null });
      }
      if (t.finished) {
        add({ at: t.finished, code: t.state === "refused" ? "x" : "a", who: t.agent === "vesper" ? "Vesper" : t.agent, task: t.id,
          text: shortTitle(t) + ". " + t.progress, held: t.state === "refused" ? t.id : null });
      }
    });

    var seen = {};
    B.events.forEach(function (e) {
      var code = null, task = null, a = B.agent(e.who === "Vesper" ? "vesper" : e.who);
      if (/^checked in/.test(e.text)) code = "c";
      else if (/^asked you/.test(e.text)) { code = "q"; task = a && a.taskId; }
      else if (/^failed/.test(e.text)) code = "x";
      else if (/^picked up/.test(e.text)) { code = "d"; task = a && a.taskId; }
      if (!code) return;                       /* runs, deliveries and typed jobs are printed from their own records */
      if (!task) B.tasks.forEach(function (t) { if (e.text.indexOf(shortTitle(t)) >= 0) task = t.id; });
      seen[e.who + e.at] = true;
      add({ at: e.at, code: code, who: e.who, text: e.text.charAt(0).toUpperCase() + e.text.slice(1), task: task,
            held: code === "q" ? task : null });
    });
    add({ at: w01.lastRun, code: "r", who: w01.id, text: w01.name + " ran. " + w01.lastFound + ".", note: "dagger" });

    B.agents.forEach(function (a) {
      if (a.state === "working" && a.since && !seen[a.name + a.since]) {
        var t = B.task(a.taskId);
        add({ at: a.since, code: "d", who: a.name, task: a.taskId, text: "Picked up " + shortTitle(t) + "." });
      }
      if (a.lastCheckIn && !seen[a.name + a.lastCheckIn]) {
        add({ at: a.lastCheckIn, code: "c", who: a.name, text: "Checked in." + (a.state === "asleep" ? " Went back to sleep." : "") });
      }
    });
    S.order.forEach(function (id) { add(released(byNeed(id))); });

    E.sort(function (x, y) { return ms(x.at) - ms(y.at) || x.seq - y.seq; });
    return E;
  }

  /* ---------- what happens next (below the line) ---------- */
  function futureEntries() {
    var E = [];
    B.agents.forEach(function (a) {
      if (a.nextWake) E.push({ at: a.nextWake, code: "w", who: a.name, text: "Wakes and looks for work." });
    });
    B.tasks.forEach(function (t) {
      if (t.state === "retrying") E.push({ at: t.retryAt, code: "o", who: null, task: t.id,
        text: shortTitle(t) + " offered again. Attempt " + (t.attempt + 1) + " of 3." });
      if (t.state === "working") E.push({ at: t.leaseUntil, code: "h", who: t.agent, task: t.id,
        text: "Hold on " + shortTitle(t) + " ends." });
    });
    B.watches.forEach(function (w) {
      if (w.nextRun) E.push({ at: w.nextRun, code: "r", who: w.id, text: w.name + " runs." + (w.id === "W-02" ? " " + w.then : "") });
    });
    var m = /\((\d\d:\d\d)\)/.exec(B.compose.understood.every);
    var w04 = B.watch("W-04"), st = w04State();
    if (m && st !== "discarded") {
      E.push({ at: at(m[1]), code: "r", who: w04.id,
        text: w04.name + ", first run." + (st === "confirmed" ? " Confirmed by you at " + hm(B.now) + "." : ""),
        star: st === "pending", mine: st === "confirmed" });
    }
    E.sort(function (x, y) { return ms(x.at) - ms(y.at); });
    return E;
  }

  /* ---------- held at the line: things with no time of their own ---------- */
  function heldEntries() {
    var H = [], w03 = B.watch("W-03");
    H.push({ since: w03.waitingSince, red: true, code: "l", who: w03.id, anchor: "#watches",
      title: "10:00 run unclaimed",
      text: "No worker has picked it up. The 12:00 and 14:00 runs wait behind it." });
    B.needsMe.forEach(function (n) {
      if (!open(n.id)) return;
      H.push({ since: n.since, red: true, code: { question: "q", gave_up: "g", refused: "x", confirm: "n" }[n.kind] || "q", who: n.from, need: n.id, task: n.taskId, title: n.title });
    });
    B.tasks.forEach(function (t) {
      var v = taskView(t);
      if (v.state === "queued") H.push({ since: v.answer ? B.now : t.created, code: v.answer ? "y" : "n", who: v.answer ? "You" : null, task: t.id,
        title: shortTitle(t) + ", waiting for " + (v.waitFor || "a worker") });
    });
    H.sort(function (x, y) { return ms(x.since) - ms(y.since); });
    return H;
  }

  /* ---------- rendering: Table 1 ---------- */
  function codeCell(c, red) { return '<abbr class="code' + (red ? " sig" : "") + '" title="' + esc(CODES[c]) + '">' + c + "</abbr>"; }

  function rowHTML(e, tense, prevHour) {
    var h = hm(e.at).slice(0, 2), newHour = h !== prevHour;
    var heldMark = e.held && openHeld(e.held) ? ' <a class="fn sig" href="#needs" title="Held for you: see Table 2">‡</a>' : "";
    var red = e.late || (e.code === "q" && heldMark) || (e.held && heldMark);
    return '<li class="row ' + tense + (newHour ? " hour-start" : "") + (e.mine ? " mine" : "") + '">' +
      '<span class="hr" aria-hidden="true">' + (newHour ? h : "") + "</span>" +
      '<time class="t' + (e.late ? " sig" : "") + '" datetime="' + e.at + '">' + hm(e.at) + "</time>" +
      codeCell(e.code, red) +
      '<span class="who">' + whoHTML(e.who) + "</span>" +
      '<span class="txt">' + esc(e.text) +
        (e.star ? ' <a class="fn sig" href="#needs" title="Only if you confirm: see Table 2">*</a>' : "") +
        (e.note === "dagger" ? ' <span class="fn" title="See the notes under this table">†</span>' : "") +
        heldMark + "</span>" +
      '<span class="tref">' + (e.task ? taskLink(e.task) : "") + "</span></li>";
  }

  function table1() {
    var past = pastEntries(), fut = futureEntries(), held = heldEntries();
    var cut = ms(at(hm(B.now).slice(0, 2) + ":00"));   /* the start of the current hour */
    var early = past.filter(function (e) { return ms(e.at) < cut; });
    var recent = past.filter(function (e) { return ms(e.at) >= cut; });
    var shown = S.showEarly ? past : recent;
    var out = [], prev = null;

    out.push('<section class="t1" aria-labelledby="t1h">');
    out.push(head(1, "t1h", "Today, around the clock", "Above the line, what has happened since " + hm(past[0].at) + ". Below it, what happens next, in time order."));
    out.push('<div class="early">' +
      '<button type="button" class="link-btn" data-act="early" aria-expanded="' + S.showEarly + '">' +
      (S.showEarly ? "Hide the earlier entries" : "Show the earlier entries, " + hm(early[0].at) + " to " + hm(early[early.length - 1].at) + ": " + early.length + " entries") +
      "</button></div>");
    out.push('<ol class="tt past" aria-label="What has happened today">');
    shown.forEach(function (e) { out.push(rowHTML(e, "past", prev)); prev = hm(e.at).slice(0, 2); });
    out.push("</ol>");

    /* the now line */
    out.push('<div class="now" id="now"><span class="now-t">' + hm(B.now) + '</span><span class="now-l">Now<span class="now-d">Wednesday 9 December 2026</span></span></div>');

    /* held at the line */
    out.push('<div class="held" aria-label="Held at the line: no time of their own"><p class="held-h">Held at ' + hm(B.now) + ', with no time of their own</p><ol class="tt held-list">');
    held.forEach(function (h) {
      var title = h.need ? '<a href="#needs" data-focus="' + h.need + '">' + esc(h.title) + "</a>" : esc(h.title);
      out.push('<li class="row held-row' + (h.red ? " red" : "") + '">' +
        '<span class="hr"></span>' +
        '<span class="t"><span class="since-w">since</span> <time datetime="' + h.since + '">' + hm(h.since) + "</time></span>" +
        codeCell(h.code, h.red) +
        '<span class="who">' + whoHTML(h.who === "Research notebook" ? "Notebook" : h.who) + "</span>" +
        '<span class="txt"><strong>' + title + "</strong>" + (h.text ? " " + esc(h.text) : "") + ' <span class="wait">' + since(h.since) + "</span></span>" +
        '<span class="tref">' + (h.task ? taskLink(h.task) : "") + "</span></li>");
    });
    out.push("</ol></div>");

    /* next */
    out.push('<ol class="tt next" aria-label="What happens next">');
    prev = hm(B.now).slice(0, 2);
    var dayPrinted = false;
    fut.forEach(function (e) {
      if (!isToday(e.at) && !dayPrinted) {
        dayPrinted = true; prev = null;
        out.push('<li class="dayrow">Tomorrow, Thursday ' + B.day(e.at).replace("tomorrow", "") + parseInt(e.at.slice(8, 10), 10) + " December</li>");
      }
      out.push(rowHTML(e, "next", prev)); prev = hm(e.at).slice(0, 2);
    });
    out.push("</ol>");

    out.push('<div class="key"><p class="key-h">Key</p><dl class="codes">');
    "n d a x g q y c r w h o l".split(" ").forEach(function (c) {
      out.push("<div><dt>" + c + "</dt><dd>" + esc(CODES[c]) + "</dd></div>");
    });
    out.push('</dl><ol class="notes">' +
      '<li><span class="fn sig">‡</span> Held for you. The question or choice is in Table 2.</li>' +
      '<li><span class="fn sig">*</span> Runs only if you confirm. The board will not start it on its own.</li>' +
      '<li><span class="fn">†</span> W-01 runs every 30 minutes: ' + B.watch("W-01").today.runs + " runs today. Only its last and next runs are printed.</li>" +
      "<li>Light figures have passed. Bold figures are still to come. Red is used only for what needs you and what is late.</li>" +
      "</ol></div>");
    out.push("</section>");
    return out.join("");
  }

  function head(n, id, title, lede, extra) {
    return '<header class="th"><span class="tn" aria-hidden="true">' + n + '</span><div><h2 id="' + id + '"><span class="sr">Table ' + n + ". </span>" + esc(title) + (extra || "") + "</h2>" +
      (lede ? '<p class="lede">' + lede + "</p>" : "") + '</div><a class="totop" href="#contents">Contents<span aria-hidden="true">\u00a0↑</span></a></header>';
  }

  /* ---------- Table 2: held for you ---------- */
  /* Vesper's reply, set as a letter; the time he has not chosen yet is printed as a plain blank */
  function draftHTML(idp) {
    var d = B.task("T-0412").draft, o = ans("N-2"), chosen = o && TIMES[o];
    var blank = chosen ? '<span class="filled">' + esc(chosen) + "</span>"
      : '<span class="blank">' + esc(TIMES["Tuesday 10:00"]) + " or " + esc(TIMES["Thursday 15:30"]) + ", your choice</span>";
    return '<div class="letter" id="' + idp + 'draft" tabindex="-1" aria-label="The draft reply">' +
      '<dl class="lt-head"><div><dt>To</dt><dd>' + esc(d.to) + "</dd></div><div><dt>Subject</dt><dd>" + esc(d.subject) + "</dd></div></dl>" +
      d.paragraphs.map(function (p) { return "<p>" + esc(p).replace("[time]", blank) + "</p>"; }).join("") +
      '<p class="lt-note">' + esc(d.note) + "</p></div>";
  }
  function optBtn(n, o) {
    return '<button type="button" class="opt" data-act="answer" data-n="' + n.id + '" data-o="' + esc(o) + '">' + esc(o) + "</button>";
  }
  function needOpts(n, inSheet) {
    var label = 'role="group" aria-label="Answer ' + esc(n.title) + '"';
    if (n.id !== "N-2") return '<div class="opts" ' + label + ">" + n.options.map(function (o) { return optBtn(n, o); }).join("") + "</div>";
    var times = n.options.filter(function (o) { return o !== DRAFT_OPT; });
    if (inSheet) return '<div class="opts" ' + label + ">" + times.map(function (o) { return optBtn(n, o); }).join("") + "</div>";
    var toggle = '<button type="button" class="opt" data-act="draft" aria-expanded="' + S.draft + '" aria-controls="draft">' + (S.draft ? "Hide the draft" : DRAFT_OPT) + "</button>";
    if (!S.draft) return '<div class="opts" ' + label + ">" + times.map(function (o) { return optBtn(n, o); }).join("") + toggle + "</div>";
    return '<div class="opts">' + toggle + "</div>" + draftHTML("") +
      '<p class="lt-ask">Pick the time and Vesper sends it:</p><div class="opts" ' + label + ">" + times.map(function (o) { return optBtn(n, o); }).join("") + "</div>";
  }
  function needCard(n, inSheet) {
    var t = B.task(n.taskId);
    return '<article class="need" id="' + (inSheet ? "s-" : "") + n.id + '" tabindex="-1" aria-labelledby="' + (inSheet ? "s-" : "") + n.id + '-h">' +
      '<div class="need-top"><span class="nid">' + n.id + "</span>" +
      '<h3 id="' + (inSheet ? "s-" : "") + n.id + '-h">' + esc(n.title) + "</h3>" +
      '<p class="need-since sig"><span class="since-w">since</span> <time datetime="' + n.since + '">' + hm(n.since) + "</time><span>" + since(n.since) + "</span></p></div>" +
      '<p class="need-from">From ' + whoHTML(n.from) + " on " + taskLink(t.id, t.id + " " + t.title) + "</p>" +
      '<p class="need-body">' + esc(n.body) + "</p>" +
      needOpts(n, inSheet) + "</article>";
  }
  function table2() {
    var openN = B.needsMe.filter(function (n) { return open(n.id); });
    var out = ['<section class="t2" id="needs" tabindex="-1" aria-labelledby="t2h">'];
    out.push(head(2, "t2h", "Held for you", "Only you can release these. Each one waits at the line until you choose.",
      ' <span class="count' + (openN.length ? " sig" : "") + '">' + openN.length + " held</span>"));
    if (!openN.length) {
      out.push('<div class="empty"><p class="empty-big">No entries held.</p>' +
        "<p>Nothing on the board is waiting for you at " + hm(B.now) + ". The services run on their own from here; the next entry on the timetable is " +
        hm(futureEntries()[0].at) + ", " + esc(futureEntries()[0].who) + " " + esc(futureEntries()[0].text.toLowerCase()).replace(/\.$/, "") + ".</p></div>");
    }
    openN.forEach(function (n) { out.push(needCard(n)); });
    if (S.order.length) {
      out.push('<div class="released"><p class="rel-h">Released at ' + hm(B.now) + "</p><ol>");
      S.order.slice().reverse().forEach(function (id) {
        var n = byNeed(id);
        out.push('<li><span class="nid">' + id + '</span><span class="rel-t"><span class="rel-x">' + esc(n.title) + '</span> <span class="rel-a">Your answer: ' + esc(S.answered[id].option) + ".</span>" +
          ' <span class="rel-c">' + esc(taskView(B.task(n.taskId)).progress) + "</span></span>" +
          '<button type="button" class="opt small" data-act="undo" data-n="' + id + '">Undo</button></li>');
      });
      out.push("</ol></div>");
    }
    out.push("</section>");
    return out.join("");
  }
  function byNeed(id) { for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].id === id) return B.needsMe[i]; return null; }

  /* ---------- the day strip: bars from times in the data only ---------- */
  var STRIP0 = ms(at("09:00")), STRIP1 = ms(at("15:00"));
  function pct(iso) { return Math.max(0, Math.min(100, (ms(iso) - STRIP0) / (STRIP1 - STRIP0) * 100)); }
  function stripMarks(a) {
    var M = [];
    var who = a.name;
    [B.detail, B.detailFailed].forEach(function (d) {
      var tl = d.timeline;
      tl.forEach(function (s, i) {
        if (s.who !== who || s.what !== "Picked up") return;
        for (var j = i + 1; j < tl.length; j++) {
          if (tl[j].who === who && (tl[j].what === "Failed" || tl[j].what === "Result")) {
            M.push({ k: "solid", a: s.at, b: tl[j].at, label: d.taskId + ", " + hm(s.at) + " to " + hm(tl[j].at) + (tl[j].what === "Failed" ? ", failed" : "") });
            if (tl[j].what === "Failed") M.push({ k: "x", a: tl[j].at, label: d.taskId + " failed at " + hm(tl[j].at) });
            break;
          }
        }
      });
    });
    B.tasks.forEach(function (t) {
      if (t.id === B.detail.taskId || t.id === B.detailFailed.taskId) return;
      if (t.agent === a.id && t.finished) {
        M.push({ k: "window", a: t.created, b: t.finished, label: t.id + ", entered " + hm(t.created) + ", delivered " + hm(t.finished) + ", start not recorded" });
        if (t.state === "refused") M.push({ k: "x", a: t.finished, label: t.id + " refused at " + hm(t.finished) });
      }
    });
    if (a.state === "working") {
      var t = B.task(a.taskId);
      M.push({ k: "solid", a: a.since, b: B.now, label: t.id + ", since " + hm(a.since) });
      M.push({ k: "hold", a: B.now, b: t.leaseUntil, label: "held until " + hm(t.leaseUntil) });
    }
    if (a.state === "waiting") M.push(agentView(a).resumed
      ? { k: "waited", a: a.since, b: B.now, label: "waited for you from " + hm(a.since) + " to " + NOWT + ", back at work since" }
      : { k: "wait", a: a.since, b: B.now, label: "waiting for you since " + hm(a.since) });
    B.events.forEach(function (e) {
      if (e.who === who && /^failed/.test(e.text)) M.push({ k: "x", a: e.at, label: "failed at " + hm(e.at) });
    });
    var checks = {};
    if (a.lastCheckIn) checks[a.lastCheckIn] = 1;
    B.events.forEach(function (e) { if (e.who === who && /^checked in/.test(e.text)) checks[e.at] = 1; });
    Object.keys(checks).forEach(function (c) { M.push({ k: "c", a: c, label: "checked in " + hm(c) }); });
    if (a.nextWake) M.push({ k: "w", a: a.nextWake, label: "wakes " + hm(a.nextWake) });
    return M;
  }
  function strip(a, big) {
    if (a.state === "offline") return '<div class="strip off' + (big ? " big" : "") + '"><span class="off-l">Not yet in service</span></div>';
    var M = stripMarks(a);
    var html = ['<div class="strip' + (big ? " big" : "") + '" role="img" aria-label="' + esc(a.name + " today: " + M.map(function (m) { return m.label; }).join("; ")) + '">'];
    for (var h = 9; h <= 15; h++) html.push('<span class="hl" style="left:' + ((h - 9) / 6 * 100) + '%"></span>');
    M.forEach(function (m) {
      if (m.b) html.push('<span class="bar ' + m.k + '" title="' + esc(m.label) + '" style="left:' + pct(m.a) + "%;width:" + Math.max(0.6, pct(m.b) - pct(m.a)) + '%"></span>');
      else html.push('<span class="pt ' + m.k + '" title="' + esc(m.label) + '" style="left:' + pct(m.a) + '%"></span>');
    });
    html.push('<span class="nowl" style="left:' + pct(B.now) + '%"></span></div>');
    return html.join("");
  }
  function axis() {
    var s = ['<div class="axis" aria-hidden="true">'];
    for (var h = 9; h <= 15; h++) s.push('<span style="left:' + ((h - 9) / 6 * 100) + '%">' + String(h).padStart(2, "0") + "</span>");
    return s.join("") + "</div>";
  }

  /* ---------- Table 3: services ---------- */
  function statusWord(a) {
    return { working: "At work", asleep: "Asleep", waiting: "Waiting for you", offline: "Not yet in service" }[a.state];
  }
  function svcRow(a0) {
    var a = agentView(a0);
    var t = a.taskId ? B.task(a.taskId) : null;
    var wait = a.state === "waiting";
    var cells = [];
    cells.push('<th scope="row" class="c-svc"><a class="svc-name" href="#agent=' + a.id + '">' + esc(a.name) + "</a>" +
      (a.kind === "principal" ? '<span class="named">Named service</span>' : "") + "</th>");
    cells.push('<td class="c-state" data-l="Status"><span class="st' + (wait ? " sig" : "") + (a.state === "offline" ? " off" : "") + '">' + statusWord(a) + "</span>" +
      '<span class="now-what">' + esc(a.now) + "</span>" + (t ? '<span class="on">' + taskLink(t.id, t.id + " " + t.title) + "</span>" : "") + "</td>");
    cells.push('<td class="c-num" data-l="Since">' + (a.since ? '<time datetime="' + a.since + '">' + hm(a.since) + '</time><span class="dur">' + since(a.since) + "</span>" : '<span class="dash" title="Not on a task">—</span>') + "</td>");
    cells.push('<td class="c-num" data-l="Checked in">' + (a.lastCheckIn ? '<time datetime="' + a.lastCheckIn + '">' + hm(a.lastCheckIn) + '</time><span class="dur">' + B.ago(a.lastCheckIn) + "</span>" : '<span class="dash">never</span>') + "</td>");
    var nw;
    if (a.nextWake) nw = '<strong><time datetime="' + a.nextWake + '">' + hm(a.nextWake) + '</time></strong><span class="dur">' + B.until(a.nextWake) + "</span>";
    else if (a.state === "working") nw = '<span class="dash" title="Awake: checks in as it works">awake</span>' + (t.leaseUntil && !a.resumed ? '<span class="dur">held until ' + hm(t.leaseUntil) + "</span>" : a.resumed ? '<span class="dur">since your answer</span>' : "");
    else if (wait) nw = '<span class="dash">on your answer</span>';
    else nw = '<span class="dash">—</span>';
    cells.push('<td class="c-num" data-l="Next">' + nw + "</td>");
    cells.push('<td class="c-strip" data-l="Today, 09 to 15">' + strip(a0) + "</td>");
    cells.push('<td class="c-done" data-l="Finished today">' + a.doneToday + "</td>");
    return '<tr class="svc-row s-' + a.state + (a.kind === "principal" ? " principal" : "") + '">' + cells.join("") + "</tr>";
  }
  function table3() {
    var v = B.agent("vesper");
    var out = ['<section class="t3" id="services" aria-labelledby="t3h">'];
    out.push(head(3, "t3h", "Services", "The agents, like the trains on a line. They sleep between runs and check in when they wake."));
    out.push('<table class="svc"><thead><tr><th scope="col">Service</th><th scope="col">Status and work</th><th scope="col" class="c-num">Since</th><th scope="col" class="c-num">Checked in</th><th scope="col" class="c-num">Next wake</th><th scope="col" class="c-strip">Today ' + axis() + '</th><th scope="col" class="c-done">Finished today</th></tr></thead>');
    out.push('<tbody class="named-body"><tr class="sub"><th colspan="7" scope="colgroup"><span>Named service.</span> Runs only on your order: it takes work you assign to Vesper by name, nothing from the open queue. Carries your ' +
      v.access.map(function (x) { return '<b class="carry">' + esc(x) + "</b>"; }).join(", ").replace(/, ([^,]*)$/, " and $1") + ".</th></tr>" + svcRow(v) + "</tbody>");
    out.push('<tbody><tr class="sub"><th colspan="7" scope="colgroup"><span>Numbered services, 001 to 007.</span> Identical. Each takes anything from the open queue. None carries your accounts.</th></tr>');
    B.agents.forEach(function (a) { if (a.kind === "worker") out.push(svcRow(a)); });
    out.push("</tbody></table>");
    out.push('<div class="skey"><span><i class="k solid"></i>worked, start and end recorded</span><span><i class="k window"></i>delivered at the right edge; start not recorded, so the bar runs from when the task entered</span>' +
      '<span><i class="k hold"></i>held until</span><span><i class="k wait"></i>waiting for you</span>' +
      (B.agents.some(function (a) { return agentView(a).resumed; }) ? '<span><i class="k waited"></i>waited for you, now answered</span>' : "") +
      '<span><i class="k x"></i>failed or refused</span><span><i class="k c"></i>checked in</span><span><i class="k w"></i>next wake</span></div>');
    out.push('<p class="fine">"Finished today" counts every task the service finished since midnight. Most of those have left the board, so they are not in the index, Table 5, and the strip draws only the times the board still keeps.</p>');
    out.push("</section>");
    return out.join("");
  }

  /* ---------- Table 4: regular services (watches) ---------- */
  function table4() {
    var out = ['<section class="t4" id="watches" tabindex="-1" aria-labelledby="t4h">'];
    out.push(head(4, "t4h", "Regular services", "The standing watches. Each run becomes work for a worker."));
    out.push('<table class="wt"><thead><tr><th scope="col">No.</th><th scope="col">Service</th><th scope="col">Runs every</th><th scope="col" class="c-num">Last</th><th scope="col" class="c-num">Next</th><th scope="col">Last finding</th><th scope="col">Then</th><th scope="col" class="c-num">Today</th></tr></thead><tbody>');
    B.watches.forEach(function (w) {
      var late = w.health === "late", paused = w.health === "paused", st = w04State();
      var next, found = w.lastFound, health = w.health;
      var first = at((/\((\d\d:\d\d)\)/.exec(B.compose.understood.every) || [0, "18:00"])[1]);
      if (late) next = '<span class="delayed sig">Delayed</span>';
      else if (paused) {
        if (st === "confirmed") { next = "<strong>" + hm(first) + '</strong><span class="dur">' + B.until(first) + ", first run</span>"; found = "Not run yet. Confirmed by you at " + NOWT + "."; health = "ok"; }
        else if (st === "discarded") { next = '<span class="dash">—</span>'; found = "Discarded by you at " + NOWT + ". It will not run."; health = "gone"; }
        else next = '<span class="dash">not yet running</span>';
      }
      else next = "<strong>" + hm(w.nextRun) + '</strong><span class="dur">' + (isToday(w.nextRun) ? B.until(w.nextRun) : "tomorrow") + "</span>";
      out.push('<tr class="w-' + health + '">' +
        '<th scope="row" class="wid">' + w.id + "</th>" +
        '<td data-l="Service"><strong class="wname">' + esc(w.name) + '</strong><span class="wwhat">' + esc(w.what) + '</span><span class="tgt">' + esc(w.target) + "</span></td>" +
        '<td data-l="Runs every">' + esc(w.every) + "</td>" +
        '<td class="c-num" data-l="Last">' + (w.lastRun ? '<time datetime="' + w.lastRun + '">' + hm(w.lastRun) + "</time>" : '<span class="dash">never</span>') + "</td>" +
        '<td class="c-num" data-l="Next">' + next + "</td>" +
        '<td data-l="Last finding">' + esc(found) + "</td>" +
        '<td data-l="Then">' + esc(w.then) + "</td>" +
        '<td class="c-num" data-l="Today">' + w.today.runs + " run" + (w.today.runs === 1 ? "" : "s") + '<span class="dur">' + w.today.found + " found</span></td></tr>");
      if (late) {
        out.push('<tr class="w-warn"><td colspan="8"><span class="warn-mark sig" aria-hidden="true">!</span><p><strong class="sig">' + hm(w.waitingSince) + " run unclaimed, " + since(w.waitingSince) +
          ".</strong> " + esc(w.warning.replace(/^The 10:00 run has sat unclaimed for [^.]+\. /, "")) + "</p></td></tr>");
      }
      if (paused && st === "pending") {
        out.push('<tr class="w-note"><td colspan="8"><p><span class="fn sig">*</span> Not yet running. First run at 18:00 once you confirm it: <a href="#needs" data-focus="N-5">N-5 in Table 2</a>.</p></td></tr>');
      }
    });
    out.push("</tbody></table></section>");
    return out.join("");
  }

  /* ---------- Table 5: index of today's tasks ---------- */
  var GROUPS = [
    { st: "waiting", h: "Waiting on you" },
    { st: "confirm", h: "Waiting for your confirmation" },
    { st: "refused", h: "Refused where it was sent" },
    { st: "gave_up", h: "Given up" },
    { st: "retrying", h: "Failed, offered again" },
    { st: "working", h: "Being worked on" },
    { st: "queued", h: "Waiting to be picked up" },
    { st: "done", h: "Done" },
    { st: "entered", h: "Confirmed, now a regular service" },
    { st: "dropped", h: "Dropped by you" }
  ];
  function stateLabel(v, g) { return v.state === "queued" ? "Waiting for " + (v.waitFor || "a worker") : g.h; }
  function stateTime(v) {
    var t = v.t, n = v.need;
    if (v.answer) return v.state === "entered" ? ["first run", at("18:00")] : ["released", B.now];
    switch (t.state) {
      case "queued": return ["waiting since", t.created];
      case "working": return ["held until", t.leaseUntil];
      case "waiting": return ["asked", n.since];
      case "confirm": return ["typed", t.created];
      case "refused": return ["refused", t.finished];
      case "gave_up": return ["gave up", n.since];
      case "retrying": return ["offered again", t.retryAt];
      case "done": return ["delivered", t.finished];
    }
    return ["", null];
  }
  function whoCell(v) {
    if (v.agent) return agentLink(v.agent === "vesper" ? "Vesper" : v.agent);
    if (v.waitFor) return '<span class="dash">for</span> ' + agentLink(v.waitFor);
    if (v.lastAgent) return '<span class="dash">last</span> ' + agentLink(v.lastAgent);
    return '<span class="dash">—</span>';
  }
  function table5() {
    var out = ['<section class="t5" id="tasks" aria-labelledby="t5h">'];
    out.push(head(5, "t5h", "Index of tasks on the board", B.tasks.length + " tasks on the board now, by state. Tasks finished earlier and cleared away are not listed. Open one to see its stops."));
    out.push('<table class="ix"><thead><tr><th scope="col">No.</th><th scope="col">Task</th><th scope="col">Who</th><th scope="col">State</th><th scope="col" class="c-num">Time</th></tr></thead>');
    var views = B.tasks.map(taskView);
    GROUPS.forEach(function (g) {
      var list = views.filter(function (v) { return v.state === g.st; });
      if (!list.length) return;
      out.push('<tbody><tr class="sub"><th colspan="5" scope="colgroup">' + esc(g.h) + ' <span class="n">' + list.length + "</span></th></tr>");
      list.forEach(function (v) {
        var t = v.t, st = stateTime(v), hn = openHeld(t.id);
        var detail = v.answer ? "" : t.state === "working" ? "attempt " + t.attempt :
          t.state === "retrying" ? "attempt " + t.attempt + " of 3 failed" :
          t.state === "gave_up" ? "3 of 3 failed" : t.state === "done" ? (t.result && t.result.kind === "report" ? "report" : "to the notebook") : "";
        out.push('<tr class="' + (hn ? "needs" : "") + '">' +
          '<th scope="row" class="c-id">' + taskLink(t.id) + "</th>" +
          '<td class="c-title" data-l="Task">' + taskLink(t.id, t.title) + (v.forV ? ' <span class="for">for Vesper</span>' : "") + "</td>" +
          '<td data-l="Who">' + whoCell(v) + "</td>" +
          '<td data-l="State">' + esc(stateLabel(v, g)) + (v.answer ? '<span class="dur">after your answer: ' + esc(v.answer) + "</span>" : hn ? ' <a class="fn sig" href="#needs" data-focus="' + hn.id + '">‡</a>' : "") + (detail ? '<span class="dur">' + detail + "</span>" : "") + "</td>" +
          '<td class="c-num" data-l="Time"><span class="dur">' + st[0] + '</span><time class="' + (hn ? "sig" : "") + '" datetime="' + st[1] + '">' + hm(st[1]) + "</time></td></tr>");
      });
      out.push("</tbody>");
    });
    out.push("</table></section>");
    return out.join("");
  }

  /* ---------- the add line (giving work) ---------- */
  function readingBody() {          /* the prepared reading: the entry line, every field, and what it is unsure of */
    var u = B.compose.understood;
    var m = /\((\d\d:\d\d)\)/.exec(u.every);
    var rows = [
      ["Type", u.type], ["Name", u.name], ["Watches", u.watches], ["Looking for", u.lookingFor], ["Runs every", u.every],
      ["Instructions", u.instructions], ["Result fields", u.resultFields.join(" · ")], ["Who can take it", u.whoCanTakeIt], ["Delivered as", u.delivery]
    ];
    return '<div class="rd-line"><span class="t">' + (m ? m[1] : "") + "</span>" + codeCell("r") + '<span class="rd-name">' + esc(u.name) + '</span><span class="rd-type">' + esc(u.type) + ", every " + esc(u.every.split(",")[0]) + "</span></div>" +
      '<dl class="rd">' + rows.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") +
      '<div class="unsure"><dt><span class="fn sig">*</span> Not sure about</dt><dd>' + esc(u.unsure) + "</dd></div></dl>";
  }
  function reading() {
    var c = S.compose, st = w04State();
    var mismatch = c.text.trim() !== B.compose.typed;
    var out = ['<div class="reading" tabindex="-1" id="reading" aria-labelledby="reading-h">'];
    if (mismatch) {
      out.push('<p class="rd-warn"><strong>This is not a reading of what you typed.</strong> This mock-up has one prepared reading, the Pinecrest watch below. ' +
        "It shows it whatever you type, so it will not match your words.</p>");
    }
    if (st === "confirmed") {
      out.push('<p class="rd-h" id="reading-h">This entry is already on the timetable. You confirmed it at ' + NOWT + ': <a href="#watches">W-04 in Table 4</a>.</p>' + readingBody() +
        '<div class="rd-act"><button type="button" class="opt" data-act="c-cancel">Close</button></div></div>');
      return out.join("");
    }
    out.push('<p class="rd-h" id="reading-h">The board read it as this entry. It will not run until you confirm.</p>');
    if (!mismatch) out.push('<p class="rd-sub">' + (st === "discarded" ? "You discarded this job at " + NOWT + ". Confirm here to enter it after all."
      : "This is the job you typed at " + hm(B.task("T-0423").created) + ', held as <a href="#needs" data-focus="N-5">N-5 in Table 2</a>. Confirming here releases N-5.') + "</p>");
    out.push(readingBody() +
      '<div class="rd-act"><button type="button" class="opt solid" data-act="c-confirm">Confirm</button><button type="button" class="opt" data-act="c-edit">Edit</button><button type="button" class="opt" data-act="c-cancel">Cancel</button></div>' +
      (mismatch ? "" : '<p class="fine">This demo always shows the same reading, whatever you type.</p>') + "</div>");
    return out.join("");
  }
  function addLine() {
    var c = S.compose;
    if (c.phase === "entered" && w04State() !== "confirmed") c.phase = "idle";   /* undone from Table 2 */
    var out = ['<section class="add" id="compose" aria-labelledby="addh">'];
    out.push('<form class="add-form" novalidate><label for="job" id="addh" class="add-l">Add to the timetable</label>' +
      '<div class="add-row"><input id="job" name="job" type="text" autocomplete="off" placeholder="' + esc(B.compose.placeholder) + '" value="' + esc(c.text) + '"' + (c.error ? ' aria-invalid="true" aria-describedby="job-err"' : "") + ">" +
      '<button type="submit" class="opt solid">Read it</button></div>' +
      (c.error ? '<p class="err" id="job-err">' + esc(c.error) + "</p>" : "") + "</form>");
    if (c.phase === "idle") {
      out.push('<p class="ex"><span class="ex-l">For example</span>' + B.compose.examples.map(function (e, i) {
        return '<button type="button" class="ex-b" data-act="example" data-i="' + i + '">' + esc(e) + "</button>";
      }).join("") + "</p>");
    }
    if (c.phase === "reading") out.push(reading());
    if (c.phase === "entered") {
      var left = B.needsMe.filter(function (n) { return open(n.id); }).length;
      out.push('<div class="entered" tabindex="-1" id="entered"><p><strong>Entered at ' + NOWT + ".</strong> " + esc(B.compose.understood.name) +
        ' is regular service <a href="#watches">W-04</a>, first run at 18:00 below the line in <a href="#now">Table 1</a>. N-5 is released: ' +
        (left ? left + " still held for you." : "nothing is held for you now.") + "</p>" +
        '<div class="rd-act"><button type="button" class="opt" data-act="undo" data-n="N-5">Undo</button><button type="button" class="opt" data-act="c-new">Add another</button></div></div>');
    }
    out.push("</section>");
    return out.join("");
  }

  /* ---------- the whole sheet ---------- */
  function render() {
    var openN = B.needsMe.filter(function (n) { return open(n.id); }).length;
    var focusId = document.activeElement && document.activeElement.id;
    var y = window.scrollY;
    app.innerHTML =
      '<div class="page">' +
      '<header class="mast">' +
        '<div class="mast-top"><a class="back" href="../index.html">All demos</a><span class="edition">Edition of ' + hm(B.now) + ", Wednesday 9 December 2026</span></div>" +
        '<div class="mast-main"><h1><span class="h1a">Agent Board</span><span class="h1b">Timetable of services and work</span></h1>' +
        '<div class="mast-side"><p class="valid"><span>Valid at</span><strong>' + hm(B.now) + "</strong></p>" +
        '<p class="mast-held"><a href="#needs" class="' + (openN ? "sig" : "") + '">' + (openN ? openN + " held for you" : "Nothing held for you") + "</a></p></div></div>" +
        '<nav class="contents" id="contents" tabindex="-1" aria-label="Tables on this sheet"><a href="#now"><b>1</b> Today, around the clock</a><a href="#needs"><b>2</b> Held for you</a><a href="#services"><b>3</b> Services</a><a href="#watches"><b>4</b> Regular services</a><a href="#tasks"><b>5</b> Index of tasks</a></nav>' +
      "</header>" +
      addLine() +
      '<div class="spread">' + table1() + table2() + "</div>" +
      table3() + table4() + table5() +
      '<footer class="foot"><a class="totop" href="#contents">Contents<span aria-hidden="true">\u00a0↑</span></a><p>Printed for Raghav. Every time on this sheet is taken from the board at ' + hm(B.now) + '. The data is invented for this demo and connected to nothing.</p><a class="back" href="../index.html">All demos</a></footer>' +
      "</div>";
    window.scrollTo(0, y);
    if (focusId) { var f = document.getElementById(focusId); if (f) f.focus({ preventScroll: true }); }
  }

  /* ---------- sheets: a task or a service on its own page ---------- */
  var STOP = { "Created": "n", "Queued": "n", "Picked up": "d", "Note": "·", "Result": "a", "Delivered": "a", "Failed": "x", "Gave up": "g" };
  function stopsHTML(list) {
    return '<ol class="tt stops">' + list.map(function (s) {
      var c = s.code;
      return '<li class="row stop' + (s.red ? " red" : "") + (c === "·" ? " note" : "") + '"><time class="t" datetime="' + s.at + '">' + hm(s.at) + "</time>" +
        (CODES[c] ? codeCell(c, s.red) : '<span class="code" aria-hidden="true">' + c + "</span>") +
        '<span class="who">' + whoHTML(s.who) + '</span><span class="txt"><b class="what">' + esc(s.what) + "</b> " + esc(s.text) + "</span></li>";
    }).join("") + "</ol>";
  }
  function resultHTML(t) {
    var r = t.result;
    if (!r) return "";
    var out = ['<section class="res" aria-labelledby="res-h"><h3 id="res-h" class="sh">Result</h3>'];
    if (r.kind === "company") {
      out.push('<dl class="fields">' + r.fields.map(function (f) {
        return '<div class="' + (f.problem ? "problem" : "") + '"><dt>' + esc(f.label) + "</dt><dd>" + esc(f.value) +
          (f.problem ? ' <span class="sig prob">Refused here: the notebook wants a number</span>' : "") +
          (f.note ? ' <span class="prob">' + esc(f.note) + "</span>" : "") + "</dd></div>";
      }).join("") + "</dl>");
      out.push('<h3 class="sh">Facts, with the page they came from</h3><ol class="facts">' + r.facts.map(function (f, i) {
        return "<li><span class=\"fno\">" + (i + 1) + '</span><div><p class="claim">' + esc(f.claim) + '</p><blockquote>' + esc(f.quote) + '</blockquote><p class="src">' + esc(f.source) + "</p></div></li>";
      }).join("") + "</ol>");
    } else {
      out.push('<h4 class="rtitle">' + esc(r.title) + "</h4>" + r.paragraphs.map(function (p) { return '<p class="para">' + esc(p) + "</p>"; }).join(""));
      if (r.sources.length) out.push('<p class="src">Sources: ' + r.sources.map(esc).join(" · ") + "</p>");
    }
    out.push("</section>");
    return out.join("");
  }
  function closeBtn() { return '<button type="button" class="opt close" data-act="close">Back to the timetable</button>'; }

  function taskSheet(id) {
    var t = B.task(id);
    if (!t) {
      return '<div class="sh-wrap">' + closeBtn() + '<p class="sh-kicker">Task</p><h2 id="sheet-title" class="sh-title">' + esc(id) + " is not on the board</h2>" +
        '<p class="para">No task by that number runs today. The index lists ' + B.tasks.length + " tasks, " +
        B.tasks.map(function (x) { return x.id; }).sort()[0] + " to " + B.tasks.map(function (x) { return x.id; }).sort().slice(-1)[0] + '.</p><p><a href="#tasks" data-act="close-to" data-to="tasks">Open the index of today\'s tasks</a></p></div>';
    }
    var d = t.id === B.detail.taskId ? B.detail : t.id === B.detailFailed.taskId ? B.detailFailed : null;
    var v = taskView(t);
    var g = GROUPS.filter(function (x) { return x.st === v.state; })[0];
    var hn = openHeld(t.id);
    var relStop = v.answer ? { at: B.now, code: "y", who: "You", what: "Released", text: "Your answer: " + v.answer + ". " + v.progress } : null;
    var out = ['<div class="sh-wrap">', closeBtn()];
    out.push('<p class="sh-kicker">Task ' + t.id + (v.forV ? ", for Vesper by name" : "") + "</p>");
    out.push('<h2 id="sheet-title" class="sh-title">' + esc(t.title) + "</h2>");
    out.push('<dl class="facts-row"><div><dt>State</dt><dd class="' + (hn ? "sig" : "") + '">' + esc(stateLabel(v, g)) + "</dd></div>" +
      "<div><dt>Who</dt><dd>" + whoCell(v) + "</dd></div><div><dt>From</dt><dd>" + esc(t.from) + "</dd></div>" +
      "<div><dt>Attempt</dt><dd>" + (t.attempt ? t.attempt + " of 3" : "not started") + "</dd></div>" +
      (d ? "<div><dt>Delivered to</dt><dd>" + esc(d.delivery) + "</dd></div>" : "") + "</dl>");
    if (d) {
      out.push('<h3 class="sh">Instructions</h3><p class="para instr">' + esc(d.instructions) + "</p>");
      out.push('<p class="origin"><span>Where it came from</span> ' + esc(d.origin.item) + (d.origin.url ? ' <span class="tgt">' + esc(d.origin.url) + "</span>" : "") + "</p>");
      out.push('<h3 class="sh">Stops</h3>');
      var tl = d.timeline.map(function (s) {
        return { at: s.at, code: STOP[s.what] || "·", who: s.who, what: s.what, text: ourWords(s.text), red: s.what === "Gave up" && !!hn };
      });
      if (relStop) tl.push(relStop);
      out.push(stopsHTML(tl));
    } else {
      out.push('<h3 class="sh">Where it stands</h3><p class="para">' + esc(v.progress) + "</p>");
      if (t.draft) out.push('<h3 class="sh">The draft' + (v.answer ? ", with the time you chose" : ", not sent") + "</h3>" + draftHTML("s-"));
      if (t.state === "confirm") {
        out.push('<h3 class="sh">What the board understood' + (v.state === "confirm" ? ", for you to confirm" : "") + '</h3><div class="reading in-sheet">' + readingBody() + "</div>");
      }
      var stops = [];
      stops.push({ at: t.created, code: "n", who: (/^Watch (W-\d+)/.exec(t.from) || [0, "You"])[1], what: "Entered", text: /^You/.test(t.from) ? "Typed by you." : "From " + t.from + "." });
      var a = t.agent ? B.agent(t.agent) : null;
      if (a && a.since && a.taskId === t.id) stops.push({ at: a.since, code: t.state === "waiting" ? "q" : "d", who: a.name, what: t.state === "waiting" ? "Asked you" : "Picked up", text: a.now, red: t.state === "waiting" && !!hn });
      if (t.finished) stops.push({ at: t.finished, code: t.state === "refused" ? "x" : "a", who: a ? a.name : null, what: t.state === "refused" ? "Refused" : "Delivered",
        text: t.state === "refused" ? "The research notebook refused the result." : t.result && t.result.kind === "report" ? "Report delivered to you." : "Result delivered to the research notebook.", red: t.state === "refused" && !!hn });
      if (t.leaseUntil) stops.push({ at: t.leaseUntil, code: "h", who: a ? a.name : null, what: "Held until", text: "The hold on this task ends." });
      if (t.retryAt) stops.push({ at: t.retryAt, code: "o", who: null, what: "Offered again", text: "Attempt " + (t.attempt + 1) + " of 3." });
      if (relStop) stops.push({ at: relStop.at, code: "y", who: "You", what: "Released", text: "Your answer: " + v.answer + "." });
      out.push('<h3 class="sh">Times on the board</h3>' + stopsHTML(stops) +
        '<p class="fine">No step-by-step log was kept for this task. These are the times the board holds for it.</p>');
    }
    if (t.error) out.push('<div class="error"><h3 class="sh">' + (t.state === "refused" ? "Why it was refused" + (v.answer ? " at " + hm(t.finished) : "") : "What went wrong") + '</h3><p class="para">' + esc(t.error) + "</p></div>");
    out.push(resultHTML(v));
    if (hn) out.push('<div class="sh-need"><h3 class="sh sig">Held for you</h3>' + needCard(hn, true) + "</div>");
    out.push("</div>");
    return out.join("");
  }

  function agentSheet(id) {
    var a = B.agent(String(id).toLowerCase());
    if (!a) {
      return '<div class="sh-wrap">' + closeBtn() + '<p class="sh-kicker">Service</p><h2 id="sheet-title" class="sh-title">No service called ' + esc(id) + "</h2>" +
        '<p class="para">The board has eight: Vesper, and 001 to 007.</p></div>';
    }
    var a0 = a;
    a = agentView(a0);
    var t = a.taskId ? B.task(a.taskId) : null;
    var mine = pastEntries().filter(function (e) { return e.who === a.name || (e.task && B.task(e.task) && B.task(e.task).agent === a.id && (e.code === "a" || e.code === "x")); });
    var next = futureEntries().filter(function (e) { return e.who === a.name; });
    var out = ['<div class="sh-wrap">', closeBtn()];
    out.push('<p class="sh-kicker">' + (a.kind === "principal" ? "Named service" : "Numbered service") + "</p>");
    out.push('<h2 id="sheet-title" class="sh-title big">' + esc(a.name) + "</h2>");
    if (a.kind === "principal") {
      out.push('<p class="para principal-note">' + esc(a.note) + " It carries your " + a.access.map(function (x) { return '<b class="carry">' + esc(x) + "</b>"; }).join(", ").replace(/, ([^,]*)$/, " and $1") +
        ". To give it work, begin the line with its name, as in the example: <i>" + esc(B.compose.examples[2]) + "</i>.</p>");
    }
    out.push('<dl class="facts-row"><div><dt>Status</dt><dd class="' + (a.state === "waiting" ? "sig" : "") + '">' + statusWord(a) + "</dd></div>" +
      "<div><dt>Since</dt><dd>" + (a.since ? hm(a.since) + ", " + since(a.since) : "—") + "</dd></div>" +
      "<div><dt>Checked in</dt><dd>" + (a.lastCheckIn ? hm(a.lastCheckIn) + ", " + B.ago(a.lastCheckIn) : "never") + "</dd></div>" +
      "<div><dt>Next wake</dt><dd>" + (a.nextWake ? hm(a.nextWake) + ", " + B.until(a.nextWake) : a.state === "working" ? "awake" : "—") + "</dd></div>" +
      "<div><dt>Done today</dt><dd>" + a.doneToday + "</dd></div></dl>");
    out.push('<p class="para">' + esc(a.now) + "</p>");
    if (t) out.push('<p class="on-task">On ' + taskLink(t.id, t.id + " " + t.title) + (t.leaseUntil ? ", held until " + hm(t.leaseUntil) : "") + ".</p>");
    out.push('<h3 class="sh">Its day, 09:00 to 15:00</h3>' + '<div class="big-strip">' + axis() + strip(a0, true) + "</div>");
    if (a.state !== "offline") {
      out.push('<h3 class="sh">Its entries today</h3>' + (mine.length ? stopsHTML(mine.map(function (e) {
        return { at: e.at, code: e.code, who: e.task ? null : null, what: "", text: e.text, red: false };
      })) : '<p class="para">None recorded.</p>'));
      if (next.length) out.push('<h3 class="sh">Next</h3>' + stopsHTML(next.map(function (e) { return { at: e.at, code: e.code, what: "", text: e.text }; })));
    } else {
      out.push('<p class="para">No entries. It has never checked in, so it has no times to print.</p>');
    }
    out.push("</div>");
    return out.join("");
  }

  /* ---------- routing ---------- */
  var current = null;
  function sheetDepth() { return (history.state && history.state.sheetDepth) || 0; }
  function showSheet(html) {
    sheet.innerHTML = html;
    if (!sheet.open) {
      sheet.showModal();
      document.documentElement.classList.add("locked");
    }
    sheet.scrollTop = 0;
    var h = sheet.querySelector("#sheet-title");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }
  function hideSheet() {
    if (sheet.open) sheet.close();
    document.documentElement.classList.remove("locked");
  }
  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (h === current) return;
    current = h;
    var m;
    if ((m = /^task=(.*)$/.exec(h))) { showSheet(taskSheet(m[1].toUpperCase())); return; }
    if ((m = /^agent=(.*)$/.exec(h))) { showSheet(agentSheet(m[1])); return; }
    var wasOpen = sheet.open;
    hideSheet();
    if (h === "needs") {
      var n = document.getElementById("needs");
      if (n) { n.scrollIntoView({ block: "start" }); n.focus({ preventScroll: true }); }
    } else if (h === "compose") {
      if (S.compose.phase !== "reading") { S.compose.text = B.compose.typed; S.compose.phase = "reading"; S.compose.error = ""; render(); }
      var c = document.getElementById("compose");
      c.scrollIntoView({ block: "start" });
      document.getElementById("job").focus({ preventScroll: true });
    } else if (h && document.getElementById(h)) {
      document.getElementById(h).scrollIntoView({ block: "start" });
    } else if (wasOpen && lastOpener) {
      try { lastOpener.focus({ preventScroll: true }); } catch (e) { /* the opener may have been re-drawn */ }
    }
  }
  var lastOpener = null;
  function closeSheet() {
    var d = sheetDepth();
    if (d > 0) history.go(-d);
    else { history.replaceState(null, "", location.pathname + location.search); route(); }
  }

  /* ---------- events ---------- */
  function openCompose() {
    var go = function () {
      S.compose.text = B.compose.typed; S.compose.phase = "reading"; S.compose.error = "";
      render();
      document.getElementById("compose").scrollIntoView({ block: "start" });
      document.getElementById("job").focus({ preventScroll: true });
    };
    if (sheet.open) {
      var d = sheetDepth();
      if (d > 0) { var once = function () { window.removeEventListener("popstate", once); setTimeout(go, 0); }; window.addEventListener("popstate", once); history.go(-d); return; }
      history.replaceState(null, "", location.pathname + location.search); route();
    }
    go();
  }
  function answer(id, option) {
    if (id === "N-5" && option === "Edit") {      /* Edit is not an answer: it opens the job in the give-work box, N-5 stays held */
      openCompose();
      say("The Pinecrest job is open in the give-work box. N-5 stays held until you confirm or discard it.");
      return;
    }
    setAnswer(id, option);
    var n = byNeed(id);
    var left = B.needsMe.filter(function (x) { return open(x.id); }).length;
    var inSheet = sheet.open;
    render();
    if (inSheet) route2();
    say(n.title + ": " + option + ". Released. " + taskView(B.task(n.taskId)).progress + " " + (left ? left + " still held." : "Nothing is held for you now."));
    if (!inSheet) {
      var next = document.querySelector("#needs .need .opt") || document.querySelector("#needs .released .opt") || document.getElementById("needs");
      next.focus({ preventScroll: true });
    }
  }
  function route2() { var c = current; current = null; route(); current = c; }

  document.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-act], a[href^='#']");
    if (!el) return;
    if (el.tagName === "A") {
      var href = el.getAttribute("href");
      if (/^#(task|agent)=/.test(href)) {
        ev.preventDefault();
        if (!sheet.open) lastOpener = el;
        history.pushState({ sheetDepth: sheetDepth() + 1 }, "", href);
        route();
        return;
      }
      if (sheet.open && sheet.contains(el)) {     /* a board anchor from inside a sheet: close, then go there */
        ev.preventDefault();
        var target = href.slice(1), fid = el.getAttribute("data-focus");
        var d = sheetDepth();
        var go = function () {
          window.removeEventListener("popstate", go);
          setTimeout(function () { var t = document.getElementById(target); if (t) { t.scrollIntoView({ block: "start" }); (fid && document.getElementById(fid) || t).focus({ preventScroll: true }); } }, 0);
        };
        if (d > 0) { window.addEventListener("popstate", go); history.go(-d); }
        else { history.replaceState(null, "", location.pathname); route(); go(); }
        return;
      }
      var f = el.getAttribute("data-focus");
      if (f) {
        setTimeout(function () { var x = document.getElementById(f); if (x) { x.scrollIntoView({ block: "center" }); x.focus({ preventScroll: true }); } }, 0);
      }
      return;
    }
    var act = el.getAttribute("data-act");
    if (act === "close") { closeSheet(); return; }
    if (act === "early") { S.showEarly = !S.showEarly; render(); document.querySelector("[data-act=early]").focus(); return; }
    if (act === "answer") { answer(el.getAttribute("data-n"), el.getAttribute("data-o")); return; }
    if (act === "draft") {
      S.draft = !S.draft;
      render();
      var dr = S.draft && document.getElementById("draft");
      if (dr) { dr.focus({ preventScroll: true }); dr.scrollIntoView({ block: "nearest" }); }
      else { var tg = document.querySelector("[data-act=draft]"); if (tg) tg.focus({ preventScroll: true }); }
      return;
    }
    if (act === "undo") {
      var id = el.getAttribute("data-n");
      var fromCompose = !!el.closest("#entered");
      unanswer(id);
      render();
      if (sheet.open) route2();
      say(byNeed(id).title + ": held again.");
      var back = fromCompose ? document.getElementById("job") : document.getElementById(id); if (back) back.focus();
      return;
    }
    if (act === "example") {
      S.compose.text = B.compose.examples[+el.getAttribute("data-i")]; S.compose.error = "";
      render(); var j = document.getElementById("job"); j.focus(); j.setSelectionRange(j.value.length, j.value.length); return;
    }
    if (act === "c-confirm") {
      setAnswer("N-5", "Confirm");                /* the same act as Confirm on N-5 */
      S.compose.phase = "entered"; S.compose.text = "";
      render(); document.getElementById("entered").focus(); say("Entered at " + NOWT + " as W-04. N-5 is released."); return;
    }
    if (act === "c-edit") { S.compose.phase = "idle"; render(); var jj = document.getElementById("job"); jj.focus(); jj.setSelectionRange(jj.value.length, jj.value.length); return; }
    if (act === "c-cancel" || act === "c-new") { S.compose = { text: "", phase: "idle", error: "" }; render(); document.getElementById("job").focus(); if (act === "c-cancel") say("Cancelled. Nothing was added."); return; }
  });

  document.addEventListener("submit", function (ev) {
    if (!ev.target.classList.contains("add-form")) return;
    ev.preventDefault();
    var v = document.getElementById("job").value.trim();
    S.compose.text = v;
    if (!v) {
      S.compose.error = "Nothing to read yet. Write the job in one line, the way you would say it.";
      S.compose.phase = "idle";
      render(); document.getElementById("job").focus(); return;
    }
    S.compose.error = ""; S.compose.phase = "reading";
    render();
    document.getElementById("reading").focus({ preventScroll: true });
    document.getElementById("reading").scrollIntoView({ block: "nearest" });
  });
  document.addEventListener("input", function (ev) {
    if (ev.target.id === "job") S.compose.text = ev.target.value;
  });

  sheet.addEventListener("cancel", function (ev) { ev.preventDefault(); closeSheet(); });
  sheet.addEventListener("click", function (ev) { if (ev.target === sheet) closeSheet(); });
  window.addEventListener("popstate", route);
  window.addEventListener("hashchange", route);

  render();
  route();
})();
