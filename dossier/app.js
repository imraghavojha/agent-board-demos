/* Dossier: the agent board as the paperwork on the section head's desk.
 * Everything shown comes from window.BOARD (../shared/data.js). Times are frozen at BOARD.now. */
(function () {
  "use strict";
  var B = window.BOARD;
  var NOW = B.clock(B.now);
  var NOWMS = Date.parse(B.now);

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function nm(id) { return id === "vesper" ? "Vesper" : id; }
  var WORDS = ["Nil", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  function longDate(iso) {
    var d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
    var days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return days[d.getUTCDay()] + " " + d.getUTCDate() + " " + months[d.getUTCMonth()];
  }
  function at(iso) { return B.clock(iso) + ", " + B.ago(iso); }
  function formcode(left, right) {
    return '<p class="formcode"><span>' + left + "</span>" + (right ? "<span>" + right + "</span>" : "") + "</p>";
  }
  function stamp(word, small, cls) {
    return '<span class="stamp ' + (cls || "") + '" aria-hidden="true"><span class="stamp-w">' + esc(word) + "</span>" +
      (small ? '<small>' + esc(small) + "</small>" : "") + "</span>";
  }

  /* ---------- drawn things ---------- */
  var CLIP = '<svg class="clip" viewBox="0 0 22 64" aria-hidden="true" focusable="false">' +
    '<path d="M6 16 V44 a4.5 4.5 0 0 0 9 0 V10 a6.5 6.5 0 0 0 -13 0 V52 a9 9 0 0 0 18 0 V20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var TAG = '<svg class="ttag" viewBox="0 0 36 150" aria-hidden="true" focusable="false">' +
    '<path d="M18 22 C 34 50, 2 92, 18 128" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' +
    '<rect x="6" y="14" width="24" height="7" rx="1.5" class="ttag-end"/>' +
    '<rect x="6" y="128" width="24" height="7" rx="1.5" class="ttag-end"/></svg>';
  var TRAY = '<svg class="tray-draw" viewBox="0 0 220 96" aria-hidden="true" focusable="false">' +
    '<g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">' +
    '<path d="M18 30 L202 30 L188 86 L32 86 Z"/>' +
    '<path d="M18 30 L32 86 M202 30 L188 86"/>' +
    '<path d="M40 30 L48 86 M62 30 L68 86 M84 30 L88 86 M106 30 L108 86 M128 30 L128 86 M150 30 L148 86 M172 30 L168 86 M194 30 L188 86" opacity=".45"/>' +
    '<path d="M24 52 L196 52 M28 70 L192 70" opacity=".45"/>' +
    '<path d="M84 30 v-12 h52 v12" /></g>' +
    '<text x="110" y="27" text-anchor="middle" class="tray-label">IN</text></svg>';

  /* ---------- state ---------- */
  var st = {
    view: "tray", center: "tray", task: null, agent: null, agentMissing: null, watch: null,
    resolved: {}, seq: 0, fresh: null,
    sent: false, typed: "", padNote: "", draftError: false,
    focus: null, navigated: false
  };

  /* ---------- vocabulary ---------- */
  var KIND = { question: "Query", gave_up: "Given up", refused: "Refused at delivery", confirm: "For confirmation", late: "Overdue" };
  function stampWord(choice) {
    if (choice === "Drop it" || choice === "Discard") return "Withdrawn";
    if (choice === "Confirm") return "Issued";
    if (choice === "Show me the draft" || choice === "Send it back to 003") return "Referred back";
    return "Actioned";
  }
  /* What happens next, in one line, once he has marked a box. Wording only; no new facts. */
  function consequence(n, choice) {
    switch (n.id) {
      case "N-1": return choice === "Research both" ? "004 goes on with both companies." : "004 goes on with " + choice + ".";
      case "N-2": return choice === "Show me the draft" ? "Vesper sends you the draft first. Nothing goes until you say." : "Vesper sends the reply from your account, offering " + choice + ".";
      case "N-3": return choice === "Give it to Vesper" ? "Passed to Vesper, who can sign in as you." : choice === "Try again" ? "Back in the queue for a fresh attempt." : "Dropped. The file stays closed with no result.";
      case "N-4": return choice === "Send it as 50" ? "Sent again with headcount 50." : choice === "Send it without headcount" ? "Sent again without the headcount." : "Returned to 003 to find a number it can quote.";
      case "N-5": return choice === "Confirm" ? "Issued as standing order W-04. First run at 18:00." : "Discarded. Nothing will run.";
    }
    return "";
  }
  function needFor(taskId) {
    for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].taskId === taskId) return B.needsMe[i];
    return null;
  }
  function slipNo(n) { return B.needsMe.indexOf(n) + 1; }
  function openNeeds() { return B.needsMe.filter(function (n) { return !st.resolved[n.id]; }); }

  /* ---------- the roster ---------- */
  function agentLine(a) {
    var t = a.taskId ? B.task(a.taskId) : null;
    var n = t ? needFor(t.id) : null;
    var r = n && st.resolved[n.id];
    switch (a.state) {
      case "working":
        return { word: "On duty", l1: t.id + " · since " + B.clock(a.since), l2: t.title, cls: "" };
      case "asleep":
        return { word: "Asleep", l1: "wakes " + B.clock(a.nextWake) + ", " + B.until(a.nextWake), l2: "Last signal " + at(a.lastCheckIn) + ". Holds no file.", cls: "" };
      case "waiting":
        if (r) return { word: "Answered", l1: t.id + " · you signed at " + r.at, l2: t.title, cls: "is-blue" };
        return { word: "Waiting on you", l1: t.id + " · since " + B.clock(n ? n.since : a.since), l2: t.title, cls: "is-red" };
      default:
        return { word: "Never connected", l1: "", l2: "Its computer is set up, but it has never signalled.", cls: "" };
    }
  }

  function principalHTML() {
    var a = B.agent("vesper");
    var s = agentLine(a);
    var t = B.task(a.taskId);
    var n = needFor(t.id);
    var r = n && st.resolved[n.id];
    return '<div class="principal' + (st.agent === "vesper" ? " is-target" : "") + '" id="agent-vesper" tabindex="-1">' +
      '<p class="lbl">Head of roster · the one officer who holds your keys</p>' +
      '<h3 class="p-name">Vesper</h3>' +
      '<p class="p-rule">Takes orders from you alone, given by name. Never draws from the open queue.</p>' +
      '<ul class="keys" aria-label="Keys Vesper holds">' + a.access.map(function (k) {
        return '<li><span class="box is-x" aria-hidden="true"></span>' + esc(k) + "</li>";
      }).join("") + "</ul>" +
      '<dl class="p-fields">' +
      '<div><dt>Status</dt><dd><span class="st ' + s.cls + '">' + s.word + "</span> " + esc(s.l1) + "</dd></div>" +
      '<div><dt>On file</dt><dd>' + (r ? esc(consequence(n, r.choice)) : esc(a.now)) +
      ' <a href="#task=' + t.id + '">File ' + t.id + "</a>" + (n && !r ? ' · <a href="#needs">slip ' + slipNo(n) + " in your tray</a>" : "") + "</dd></div>" +
      '<div class="half"><dt>Last signal</dt><dd>' + at(a.lastCheckIn) + "</dd></div>" +
      '<div class="half"><dt>Closed today</dt><dd>' + a.doneToday + "</dd></div>" +
      "</dl></div>";
  }

  function rosterRow(a) {
    var s = agentLine(a);
    var open = st.agent === a.id;
    var t = a.taskId ? B.task(a.taskId) : null;
    var n = t ? needFor(t.id) : null;
    var r = n && st.resolved[n.id];
    var dl = [["Now", esc(r ? consequence(n, r.choice) : a.now)]];
    if (t) dl.push(["File", '<a href="#task=' + t.id + '">' + t.id + ", " + esc(t.title) + "</a>"]);
    if (a.state === "working") dl.push(["Held until", B.clock(t.leaseUntil) + ", " + B.until(t.leaseUntil) + (t.attempt > 1 ? ". Attempt " + t.attempt + " of 3" : "")]);
    if (a.state === "waiting" && n && !r) dl.push(["Asked you", B.clock(n.since) + ' · <a href="#needs">slip ' + slipNo(n) + " in your tray</a>"]);
    if (a.state === "asleep") dl.push(["Wakes", B.clock(a.nextWake) + ", " + B.until(a.nextWake)]);
    dl.push(["Last signal", a.lastCheckIn ? at(a.lastCheckIn) : "Never"]);
    dl.push(["Closed today", a.doneToday ? String(a.doneToday) : "None"]);
    var more = '<dl class="r-more" id="more-' + a.id + '"' + (open ? "" : " hidden") + ">" +
      dl.map(function (p) { return "<div><dt>" + p[0] + "</dt><dd>" + p[1] + "</dd></div>"; }).join("") + "</dl>";
    return '<li class="r-row s-' + a.state + (open ? " is-open" : "") + '" id="agent-' + a.id + '">' +
      '<button type="button" class="r-btn" data-agent="' + a.id + '" aria-expanded="' + open + '" aria-controls="more-' + a.id + '">' +
      '<span class="r-no"><span class="sr-only">Agent </span>' + a.id + "</span>" +
      '<span class="r-text">' +
      '<span class="r-l1"><span class="st ' + s.cls + '">' + s.word + "</span>" + (s.l1 ? " " + esc(s.l1) : "") + "</span>" +
      '<span class="r-l2">' + esc(s.l2) + "</span>" +
      (a.state === "offline" ? stamp("Not yet reported", "", "r-stamp") : "") + "</span>" +
      '<span class="r-caret" aria-hidden="true"></span>' +
      "</button>" +
      more + "</li>";
  }

  function renderRoster() {
    var workers = B.agents.filter(function (a) { return a.kind === "worker"; });
    var c = { working: 0, asleep: 0, waiting: 0, offline: 0 };
    workers.forEach(function (a) { c[a.state]++; });
    var h = '<div class="sheet roster stacked">' + formcode("Form R-8 · Duty roster", "As at " + NOW) +
      '<h2 id="h-roster" tabindex="-1">Duty roster</h2>' +
      (st.agentMissing ? '<p class="notice" role="status">There is no agent called “' + esc(st.agentMissing) + '” on this roster. The roster has Vesper and 001 to 007.</p>' : "") +
      principalHTML() +
      '<h3 class="r-head">Field agents <span>001 to 007</span></h3>' +
      '<p class="sheet-sub">Any of them takes the next file in the queue. ' + WORDS[c.working] + " on duty, " + WORDS[c.asleep].toLowerCase() + " asleep, " +
      WORDS[c.waiting].toLowerCase() + " waiting on you, " + WORDS[c.offline].toLowerCase() + " never connected.</p>" +
      '<ol class="r-rows">' + workers.map(rosterRow).join("") + "</ol></div>";
    $("#doc-roster").innerHTML = h;
  }

  /* ---------- the tray: slips for signature ---------- */
  function choicesHTML(n) {
    return '<div class="choices" role="group" aria-label="Mark one: ' + esc(n.title) + '">' +
      '<p class="lbl" aria-hidden="true">Mark one</p>' +
      n.options.map(function (o, k) {
        return '<button type="button" class="tick" data-choose="' + n.id + '" data-k="' + k + '">' +
          '<span class="box" aria-hidden="true"></span><span class="tick-l">' + esc(o) + "</span></button>";
      }).join("") + "</div>";
  }
  function slipHead(n) {
    return '<div class="slip-grid">' +
      '<div><span class="lbl">Slip</span><span class="v">' + slipNo(n) + " of " + B.needsMe.length + "</span></div>" +
      '<div><span class="lbl">Kind</span><span class="v">' + KIND[n.kind] + "</span></div>" +
      '<div><span class="lbl">Raised by</span><span class="v">' + esc(n.from) + "</span></div>" +
      '<div><span class="lbl">File</span><span class="v"><a href="#task=' + n.taskId + '">' + n.taskId + "</a></span></div>" +
      '<div class="wide"><span class="lbl">Raised</span><span class="v">' + at(n.since) + "</span></div>" +
      "</div>";
  }
  function slipHTML(n) {
    return '<li class="slip k-' + n.kind + '" id="slip-' + n.id + '">' +
      slipHead(n) +
      '<h3 class="slip-q">' + esc(n.title) + "</h3>" +
      '<p class="typed">' + esc(n.body) + "</p>" +
      choicesHTML(n) + "</li>";
  }
  function signedHTML(n) {
    var r = st.resolved[n.id];
    return '<li class="signed' + (st.fresh === n.id ? " is-fresh" : "") + '" id="slip-' + n.id + '">' +
      '<p class="lbl">Slip ' + slipNo(n) + " · " + KIND[n.kind] + " · from " + esc(n.from) + ' · <a href="#task=' + n.taskId + '">' + n.taskId + "</a></p>" +
      '<p class="signed-q">' + esc(n.title) + "</p>" +
      '<p class="signed-a"><span class="box is-x" aria-hidden="true"></span><span class="sr-only">You marked: </span>' + esc(r.choice) + "</p>" +
      '<p class="signed-c">' + esc(consequence(n, r.choice)) + ' <span class="when">Signed ' + r.at + ".</span></p>" +
      '<button type="button" class="undo" data-undo="' + n.id + '">Undo<span class="sr-only">: ' + esc(n.title) + "</span></button>" +
      stamp(stampWord(r.choice), r.at + " · 9 Dec", "signed-stamp") + "</li>";
  }

  function renderTray() {
    var open = openNeeds();
    var done = B.needsMe.filter(function (n) { return st.resolved[n.id]; })
      .sort(function (a, b) { return st.resolved[b.id].seq - st.resolved[a.id].seq; });
    var w03 = B.watch("W-03");
    var h = '<div class="tray">' +
      '<div class="tray-plate">' + formcode("Form S-1 · For signature", "9 Dec") +
      '<div class="plate-row"><div><h2 id="h-tray" tabindex="-1">For your signature</h2>' +
      '<p class="sheet-sub">' + (open.length
        ? WORDS[open.length] + (open.length === 1 ? " slip. Nothing moves on it" : " slips. Nothing moves on them") + " until you mark a box."
        : "Nothing waits on you.") + "</p></div>" +
      '<p class="tally' + (open.length ? "" : " is-nil") + '"><span class="lbl">Outstanding</span><span class="tally-n">' + (open.length || "Nil") + "</span></p></div></div>";

    if (open.length) {
      h += '<ol class="slips">' + open.map(slipHTML).join("") + "</ol>";
    } else {
      h += '<div class="tray-empty">' + TRAY +
        '<p class="empty-line">The tray is empty.</p>' +
        '<p class="empty-sub">All five slips are signed and gone to the agents. A new slip lands here the moment one of them needs your word. Until then the work goes on without you.</p></div>';
    }
    if (done.length) {
      h += '<div class="out-pile"><h3 class="pile-head">Signed and sent out <span>' + done.length + "</span></h3>" +
        '<ol class="signed-list">' + done.map(signedHTML).join("") + "</ol></div>";
    }
    h += '<p class="tray-foot"><span class="lbl red">Not a slip, but late</span> Standing order ' + w03.id + ", " + esc(w03.name) +
      ": the " + B.clock(w03.waitingSince) + " return has not been collected. " + '<a href="#watch=W-03">See the order</a></p>';
    h += "</div>";
    $("#doc-tray").innerHTML = h;
    $("#tab-count").textContent = open.length || "Nil";
    $("#tab-count").classList.toggle("is-nil", !open.length);
  }

  /* ---------- the index of case files ---------- */
  var GROUPS = [
    { name: "In hand", note: "held by an agent", states: ["working"] },
    { name: "Awaiting you", note: "an agent or the board asked you", states: ["waiting", "confirm"] },
    { name: "In the queue", note: "no agent yet", states: ["queued"] },
    { name: "Trouble", note: "failed or refused", states: ["retrying", "refused"] },
    { name: "Closed", note: "with a result, or without", states: ["done", "gave_up"] }
  ];
  function fileState(t) {
    var n = needFor(t.id), r = n && st.resolved[n.id];
    switch (t.state) {
      case "working": return { w: "Held by " + nm(t.agent), d: "until " + B.clock(t.leaseUntil) + (t.attempt > 1 ? " · attempt " + t.attempt : "") };
      case "waiting": return r ? { w: "Answered", d: "you signed " + r.at, cls: "is-blue" } : { w: "Asked you", d: B.clock(n.since) + " · " + nm(t.agent), cls: "is-red" };
      case "confirm": return r ? { w: r.choice === "Confirm" ? "Confirmed" : "Discarded", d: "you signed " + r.at, cls: "is-blue" } : { w: "Unconfirmed", d: "typed " + B.clock(t.created), cls: "is-red" };
      case "queued": return { w: "Unassigned", d: "since " + B.clock(t.created) };
      case "retrying": return { w: "Attempt " + t.attempt + " of 3 failed", d: "next try " + B.clock(t.retryAt) + ", " + B.until(t.retryAt), cls: "is-red" };
      case "refused": return r ? { w: "Refused", d: "you signed " + r.at, cls: "is-blue" } : { w: "Refused", d: "by the research notebook", cls: "is-red" };
      case "done": return { w: "Result filed", d: "closed " + B.clock(t.finished) };
      case "gave_up": return { w: "No result", d: "3 attempts used", cls: "is-red" };
    }
    return { w: t.state, d: "" };
  }
  function indexRow(t) {
    var s = fileState(t);
    var line = t.state === "retrying" ? t.error : t.progress;
    return '<li class="ix-row s-' + t.state + '"><a class="ix-link" href="#task=' + t.id + '">' +
      '<span class="ix-no">' + t.id + "</span>" +
      '<span class="ix-subj"><span class="ix-title">' + esc(t.title) + "</span>" +
      '<span class="ix-part">' + esc(line) + "</span></span>" +
      '<span class="ix-state"><span class="st ' + (s.cls || "") + '">' + esc(s.w) + '</span><span class="ix-sd">' + esc(s.d) + "</span></span>" +
      "</a></li>";
  }
  function renderFiles() {
    var h = '<div class="sheet index stacked">' + formcode("Form L-2 · Index of case files", "Folio 41") +
      '<h2 id="h-files" tabindex="-1">Case files</h2>' +
      '<p class="sheet-sub">' + B.tasks.length + " files on the index today, filed by where they stand. Open any line for the file.</p>";
    GROUPS.forEach(function (g) {
      var rows = B.tasks.filter(function (t) { return g.states.indexOf(t.state) >= 0; })
        .sort(function (a, b) { return g.states.indexOf(a.state) - g.states.indexOf(b.state) || (a.id < b.id ? 1 : -1); });
      h += '<section class="ix-group" aria-label="' + g.name + '">' +
        '<h3 class="ix-head"><span class="ix-tab">' + g.name + ' <span class="num">' + rows.length + '</span></span><span class="ix-note">' + g.note + "</span></h3>" +
        '<ol class="ix">' + rows.map(indexRow).join("") + "</ol></section>";
    });
    h += "</div>";
    $("#doc-files").innerHTML = h;
  }

  /* ---------- one file, opened ---------- */
  function fieldsDL(pairs, cls) {
    return '<dl class="' + cls + '">' + pairs.map(function (p) {
      return "<div" + (p[2] ? ' class="' + p[2] + '"' : "") + "><dt>" + p[0] + "</dt><dd>" + p[1] + "</dd></div>";
    }).join("") + "</dl>";
  }

  function reportHTML(t) {
    var res = t.result;
    var h = "";
    if (res.kind === "company") {
      h += '<table class="rep-fields"><caption class="sr-only">Fields</caption><tbody>' + res.fields.map(function (f) {
        if (!f.problem) return '<tr><th scope="row">' + esc(f.label) + "</th><td>" + esc(f.value) + "</td></tr>";
        return '<tr class="is-problem"><th scope="row">' + esc(f.label) + '</th><td><del><span class="sr-only">Refused: </span>' + esc(f.value) + "</del>" +
          '<span class="flag">Refused here. The research notebook wants a number.</span></td></tr>';
      }).join("") + "</tbody></table>";
      h += '<h4 class="sub-head">Facts, each with the passage it rests on</h4><ol class="facts">' +
        res.facts.map(function (f) {
          return '<li><p class="fact-claim">' + esc(f.claim) + '</p><blockquote class="extract"><p>“' + esc(f.quote) + "”</p></blockquote>" +
            '<p class="fact-ref"><span class="lbl">Source</span> ' + esc(f.source) + "</p></li>";
        }).join("") + "</ol>";
    } else {
      h += '<h4 class="rep-title">' + esc(res.title) + "</h4>" +
        res.paragraphs.map(function (p) { return '<p class="typed">' + esc(p) + "</p>"; }).join("");
      h += res.sources.length
        ? '<p class="fact-ref"><span class="lbl">Sources</span> ' + res.sources.map(esc).join("<br>") + "</p>"
        : '<p class="fact-ref"><span class="lbl">Sources</span> None cited.</p>';
    }
    return h;
  }

  function actionSlip(n) {
    if (!n) return "";
    var r = st.resolved[n.id];
    var h = '<div class="sheet act-slip' + (r ? " is-done" : "") + '">' + CLIP +
      formcode("Slip " + slipNo(n) + " of " + B.needsMe.length + " · " + KIND[n.kind], r ? "Signed " + r.at : "For your signature") +
      '<h3 class="slip-q">' + esc(n.title) + "</h3>";
    if (r) {
      h += '<p class="signed-a"><span class="box is-x" aria-hidden="true"></span><span class="sr-only">You marked: </span>' + esc(r.choice) + "</p>" +
        '<p class="signed-c">' + esc(consequence(n, r.choice)) + "</p>" +
        '<button type="button" class="undo" data-undo="' + n.id + '">Undo</button>' +
        stamp(stampWord(r.choice), r.at + " · 9 Dec", "signed-stamp" + (st.fresh === n.id ? " is-fresh" : ""));
    } else {
      h += '<p class="typed">' + esc(n.body) + "</p>" + choicesHTML(n);
    }
    return h + "</div>";
  }

  function renderTask() {
    var t = B.task(st.task);
    if (!t) {
      $("#doc-task").innerHTML = '<a class="back" href="#files">Back to the index</a>' +
        '<div class="sheet notfound">' + formcode("Form L-2 · Enquiry", "") +
        '<h2 id="h-task" tabindex="-1">Not on the board</h2>' +
        '<p class="typed">There is no file ' + esc(st.task) + " on the index. Today’s files run from T-0409 to T-0423.</p>" +
        stamp("No trace", "", "nf-stamp") +
        '<p class="typed"><a href="#files">Go to the index of case files</a></p></div>';
      return;
    }
    var D = B.detail.taskId === t.id ? B.detail : B.detailFailed.taskId === t.id ? B.detailFailed : null;
    var s = fileState(t);
    var n = needFor(t.id);
    var who = t.agent ? nm(t.agent) : t.lastAgent ? nm(t.lastAgent) + " (last)" : "None yet";
    var cover = [
      ["Stands", '<span class="st ' + (s.cls || "") + '">' + esc(s.w) + "</span> " + esc(s.d)],
      ["Agent", esc(who)],
      ["Opened", B.clock(t.created) + ", " + esc(t.from)],
      ["Open to", t["for"] === "vesper" ? "Vesper only, by your name" : "Any field agent, 001 to 007"],
      ["Attempts", t.attempt ? t.attempt + " of 3" : "None yet"]
    ];
    if (t.finished) cover.push([t.state === "refused" ? "Returned" : "Closed", B.clock(t.finished)]);
    var coverStamp = t.state === "gave_up" ? stamp("No result", "Closed " + B.clock(D ? D.timeline[D.timeline.length - 1].at : t.created), "cover-stamp")
      : t.state === "refused" ? stamp("Refused", "at delivery " + B.clock(t.finished), "cover-stamp")
      : "";

    var h = '<a class="back" href="#files">Back to the index</a>' +
      '<div class="folder">' +
      '<div class="folder-cover">' + TAG +
      '<p class="folder-tab" aria-hidden="true">' + t.id + "</p>" +
      formcode("File cover F-2", "Folio 41") +
      '<h2 id="h-task" tabindex="-1"><span class="file-no">File ' + t.id + '</span><span class="file-title">' + esc(t.title) + "</span></h2>" +
      fieldsDL(cover, "cover-fields") + coverStamp + "</div>";

    h += actionSlip(n);

    /* I. Instruction sheet */
    if (D) {
      h += '<div class="sheet instr">' + formcode("Enclosure 1 · Instruction sheet", t.id) +
        '<h3 class="enc-head">Instructions</h3><p class="typed instr-text">' + esc(D.instructions) + "</p>" +
        fieldsDL([
          ["Came from", esc(D.origin.item) + (D.origin.watch ? ' (<a href="#watch=' + D.origin.watch + '">' + D.origin.watch + "</a>)" : "") + (D.origin.url ? '<span class="ref">' + esc(D.origin.url) + "</span>" : "")],
          ["Deliver to", esc(D.delivery)]
        ], "instr-fields") + "</div>";
    } else {
      h += '<div class="sheet instr">' + formcode("Enclosure 1 · Particulars", t.id) +
        '<h3 class="enc-head">Where it stands</h3><p class="typed">' + esc(t.progress) + "</p>" +
        (t.error ? '<p class="typed fault"><span class="lbl red">Fault</span> ' + esc(t.error) + "</p>" : "") +
        '<p class="small-print">No instruction sheet or minute sheet is kept on this file in the demo. Two files carry them in full: <a href="#task=T-0416">T-0416</a> and <a href="#task=T-0409">T-0409</a>.</p></div>';
    }

    /* II. Minute sheet */
    if (D) {
      var fails = D.timeline.filter(function (e) { return e.what === "Failed"; });
      h += '<div class="sheet minutes">' + formcode("Enclosure 2 · Minute sheet", "Times in the margin") +
        '<h3 class="enc-head">Minutes</h3>';
      if (fails.length) {
        h += '<ol class="attempts" aria-label="Attempts">' + fails.map(function (e, k) {
          return '<li><span class="att-box" aria-hidden="true"></span><span class="att-n">Attempt ' + (k + 1) + '</span><span class="att-who">' + esc(e.who) + " · " + B.clock(e.at) + '</span><span class="att-r">Failed</span></li>';
        }).join("") + "</ol>";
      }
      h += '<ol class="mins">' + D.timeline.map(function (e) {
        var bad = e.what === "Failed" || e.what === "Gave up";
        return '<li class="' + (bad ? "is-bad" : "") + '"><span class="m-t">' + B.clock(e.at) + "</span>" +
          '<p class="m-body"><span class="m-who">' + esc(e.who) + '</span> <span class="m-what">' + esc(e.what) + ".</span> " + esc(e.text) + "</p></li>";
      }).join("") + "</ol></div>";
    }

    /* III. The report */
    h += '<div class="sheet report' + (t.result ? " attached" : "") + '">' + (t.result ? CLIP : "") +
      formcode("Enclosure " + (D ? 3 : 2) + " · Report", t.result ? (t.state === "refused" ? "Returned " + B.clock(t.finished) : "Filed " + B.clock(t.finished)) : "Not filed") +
      '<h3 class="enc-head">Report</h3>';
    if (t.result) {
      if (t.state === "refused") h += '<p class="refusal"><span class="lbl red">Refused at delivery</span> ' + esc(t.error) + "</p>";
      h += reportHTML(t);
    } else if (t.state === "gave_up") {
      h += '<p class="typed">None. ' + esc(t.error) + "</p>" + stamp("No result", "", "rep-stamp");
    } else if (t.state === "working") {
      h += '<p class="typed nil">Not yet. ' + nm(t.agent) + " holds the file until " + B.clock(t.leaseUntil) + ", " + B.until(t.leaseUntil) + ".</p>";
    } else if (t.state === "retrying") {
      h += '<p class="typed nil">Not yet. Offered to the field agents again at ' + B.clock(t.retryAt) + ", " + B.until(t.retryAt) + ". That will be the last of three attempts.</p>";
    } else if (t.state === "queued") {
      h += '<p class="typed nil">Not yet. No agent has taken the file.</p>';
    } else {
      h += '<p class="typed nil">Not yet. ' + esc(t.progress) + "</p>";
    }
    h += "</div></div>";
    $("#doc-task").innerHTML = h;
  }

  /* ---------- standing orders ---------- */
  function renderOrders() {
    var n5 = st.resolved["N-5"];
    var h = '<div class="orders">' +
      '<div class="sheet orders-head">' + formcode("Form W-4 · Standing orders", "As at " + NOW) +
      '<h2 id="h-orders" tabindex="-1">Standing orders</h2>' +
      '<p class="sheet-sub">Four orders on file. Each runs on its own schedule; whichever field agent is awake collects the return.</p></div>';
    B.watches.forEach(function (w, i) {
      var late = w.health === "late", paused = w.health === "paused";
      var issued = paused && n5 && n5.choice === "Confirm";
      var next = w.nextRun ? B.clock(w.nextRun) + (B.day(w.nextRun) === "today" ? "" : " " + B.day(w.nextRun)) + ", " + B.until(w.nextRun)
        : late ? '<span class="st is-red">Overdue</span>'
        : issued ? "18:00, after your signature"
        : paused ? "None until you sign" : "Not set";
      var cls = "sheet order" + (late ? " is-late" : "") + (paused && !issued ? " is-draft" : "") + (st.watch === w.id ? " is-target" : "");
      h += '<article class="' + cls + '" id="watch-' + w.id + '" tabindex="-1" aria-labelledby="o-' + w.id + '">';
      if (late) {
        var gap = B.dur(NOWMS - Date.parse(w.waitingSince));
        h += '<div class="overdue" role="note">' + CLIP +
          '<p class="od-head">Overdue</p>' +
          '<p class="od-big">' + B.clock(w.waitingSince) + " return not collected, " + gap + "</p>" +
          '<p class="od-text">' + esc(w.warning) + "</p></div>";
      }
      h += formcode("Standing order No. " + (i + 1), "Ref. " + w.id) +
        '<h3 class="o-head" id="o-' + w.id + '">' + esc(w.name) + "</h3>" +
        '<p class="typed o-what">' + esc(w.what) + '<span class="ref">' + esc(w.target) + "</span></p>" +
        '<dl class="sched">' +
        '<div><dt>Every</dt><dd>' + esc(w.every) + "</dd></div>" +
        '<div><dt>Last return</dt><dd>' + (w.lastRun ? B.clock(w.lastRun) + ", " + B.ago(w.lastRun) : "None yet") + "</dd></div>" +
        '<div><dt>Next due</dt><dd>' + next + "</dd></div>" +
        '<div><dt>Today</dt><dd>' + w.today.runs + (w.today.runs === 1 ? " run" : " runs") + ", " + w.today.found + " found</dd></div>" +
        "</dl>" +
        '<p class="o-line"><span class="lbl">Last return said</span> ' + esc(issued ? "Not run yet. First run at 18:00." : w.lastFound) + "</p>" +
        '<p class="o-line"><span class="lbl">On a find</span> ' + esc(w.then) + "</p>";
      if (paused) {
        if (issued) {
          h += '<p class="o-sign"><span class="sig-line">Signed, ' + n5.at + '</span> <a href="#compose">See the order as issued</a></p>' + stamp("Issued", n5.at + " · 9 Dec", "o-stamp");
        } else if (n5) {
          h += '<p class="o-sign"><span class="sig-line">Discarded at ' + n5.at + '</span> <a href="#needs">Undo it from the tray</a></p>' + stamp("Withdrawn", n5.at, "o-stamp");
        } else {
          h += '<p class="o-sign"><span class="sig-line is-empty" aria-label="Signature: blank"></span> <span>Drafted, unsigned. It will not run until you sign. <a href="#compose">Read the draft and sign</a> or use <a href="#needs">slip 5 in your tray</a>.</span></p>' +
            stamp("Draft · unsigned", "", "o-stamp is-draft-stamp");
        }
      }
      h += "</article>";
    });
    h += "</div>";
    $("#doc-orders").innerHTML = h;
  }

  /* ---------- drafting an order ---------- */
  function renderDraft() {
    var C = B.compose;
    var h;
    if (!st.sent) {
      h = '<div class="sheet pad">' + formcode("Form O-1 · Order pad", "Unsigned") +
        '<h2 id="h-draft" tabindex="-1">Draft an order</h2>' +
        (st.padNote ? '<p class="notice" role="status">' + esc(st.padNote) + "</p>" : "") +
        '<form id="pad-form" novalidate>' +
        '<label class="lbl" for="pad-text">In plain words, what needs doing</label>' +
        '<textarea id="pad-text" rows="4" placeholder="' + esc(C.placeholder) + '" aria-describedby="pad-hint' + (st.draftError ? " pad-err" : "") + '"' + (st.draftError ? ' aria-invalid="true"' : "") + ">" + esc(st.typed) + "</textarea>" +
        (st.draftError ? '<p class="pad-err" id="pad-err">The pad is blank. Write what needs doing, in your own words, then type it up.</p>' : "") +
        '<p class="hint" id="pad-hint">Begin with “Vesper:” to give it to Vesper by name. Anything else goes to the field agents. The board types your words back as a formal order; nothing starts until you sign it.</p>' +
        '<div class="pad-actions"><button type="submit" class="btn btn-ink">Type it up</button></div>' +
        "</form>" +
        '<div class="examples"><p class="lbl">Forms of words that work</p><ul>' +
        C.examples.map(function (e, k) { return '<li><button type="button" class="ex" data-ex="' + k + '">' + esc(e) + "</button></li>"; }).join("") +
        "</ul></div></div>";
      $("#doc-draft").innerHTML = h;
      return;
    }

    var U = C.understood;
    var n5 = st.resolved["N-5"];
    var typed = st.typed || C.typed;
    var rows = [
      ["Kind of order", esc(U.type)],
      ["Name", esc(U.name)],
      ["Watches", esc(U.watches).replace(/\//g, "/<wbr>")],
      ["Looking for", esc(U.lookingFor), true],
      ["Every", esc(U.every)],
      ["Instructions", esc(U.instructions)],
      ["Return on a find", '<ol class="rf">' + U.resultFields.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ol>"],
      ["Who may take it", esc(U.whoCanTakeIt)],
      ["Deliver to", esc(U.delivery)]
    ];
    h = '<a class="back" href="#draft">Back to the pad</a>' +
      '<div class="sheet order-form' + (n5 ? " is-signed" : "") + '">' +
      formcode("Form O-1 · Order", n5 ? (n5.choice === "Confirm" ? "Issued " + n5.at : "Withdrawn " + n5.at) : "Unsigned") +
      '<h2 id="h-draft" tabindex="-1">The order, as the board reads it</h2>' +
      '<div class="your-words"><p class="lbl">Your words</p><p class="carbon">' + esc(typed).replace(/\//g, "/<wbr>") + "</p></div>" +
      (typed.trim() !== C.typed ? '<p class="notice">Your words differ from the reading below. This demo has only one reading to show.</p>' : "") +
      '<dl class="of">' + rows.map(function (r) {
        return '<div class="of-row' + (r[2] ? " has-q" : "") + '"><dt>' + r[0] + "</dt><dd>" + r[1] +
          (r[2] ? '<span class="sr-only"> (see the query)</span>' : "") + "</dd>" +
          (r[2] ? '<p class="margin-q"><span class="q-mark" aria-hidden="true">?</span><span class="lbl red">Query</span> ' + esc(U.unsure) + "</p>" : "") + "</div>";
      }).join("") + "</dl>" +
      '<p class="small-print">This demo always types back the same reading, whatever you write.</p>';
    if (n5) {
      h += '<div class="signed-block"><p class="signed-c">' + esc(consequence(B.needsMe[4], n5.choice)) + " Signed " + n5.at + ".</p>" +
        '<button type="button" class="undo" data-undo="N-5">Undo</button>' +
        stamp(stampWord(n5.choice), n5.at + " · 9 Dec", "of-stamp" + (st.fresh === "N-5" ? " is-fresh" : "")) + "</div>";
    } else {
      h += '<div class="sign-row">' +
        '<div class="sig-wrap"><button type="button" class="btn btn-ink" data-issue>Sign and issue</button><span class="sig-cap">Signature of the section head</span></div>' +
        '<button type="button" class="btn btn-quiet" data-amend>Amend</button>' +
        '<button type="button" class="btn btn-quiet btn-tear" data-tear>Tear up</button></div>';
    }
    h += "</div>";
    $("#doc-draft").innerHTML = h;
  }

  /* ---------- the day log ---------- */
  function renderLog() {
    var mine = B.needsMe.filter(function (n) { return st.resolved[n.id]; })
      .sort(function (a, b) { return st.resolved[b.id].seq - st.resolved[a.id].seq; })
      .map(function (n) {
        var r = st.resolved[n.id];
        return '<li class="is-mine"><span class="l-t">' + r.at + '</span><p><b>You</b> signed slip ' + slipNo(n) + ", " + esc(n.title.replace(/\?$/, "")) + ": " + esc(r.choice) + ".</p></li>";
      });
    var h = '<div class="sheet daylog stacked punched">' + formcode("Form D-1 · Day log", "Carbon copy") +
      '<h2 id="h-log" tabindex="-1">Day log</h2>' +
      '<p class="sheet-sub">' + longDate(B.now) + ". Newest first. What you sign is entered in blue.</p>" +
      '<ol class="log">' + mine.join("") + B.events.map(function (e) {
        return '<li><span class="l-t">' + B.clock(e.at) + "</span><p><b>" + esc(e.who) + "</b> " + esc(e.text) + "</p></li>";
      }).join("") + "</ol>" +
      '<p class="log-end">Earlier entries are not kept on this sheet.</p></div>';
    $("#doc-log").innerHTML = h;
  }

  /* ---------- routing ---------- */
  var CENTER = { tray: 1, files: 1, task: 1, orders: 1, draft: 1 };
  function route() {
    var hs = decodeURIComponent(location.hash.replace(/^#/, ""));
    var m;
    st.agent = null; st.watch = null; st.agentMissing = null;
    if (!hs || hs === "needs" || hs === "tray") st.view = "tray";
    else if (hs === "roster" || hs === "agents") st.view = "roster";
    else if ((m = hs.match(/^agent=(.*)$/))) {
      var id = m[1].trim().toLowerCase();
      st.view = "roster";
      if (B.agent(id)) st.agent = id; else st.agentMissing = m[1];
    }
    else if (hs === "files" || hs === "tasks") st.view = "files";
    else if ((m = hs.match(/^task=(.*)$/))) { st.view = "task"; st.task = m[1].trim().toUpperCase(); }
    else if (hs === "orders" || hs === "watches") st.view = "orders";
    else if ((m = hs.match(/^watch=(.*)$/))) { st.view = "orders"; st.watch = m[1].trim().toUpperCase(); }
    else if (hs === "draft") { st.view = "draft"; st.sent = false; }
    else if (hs === "compose") { st.view = "draft"; if (!st.typed.trim()) st.typed = B.compose.typed; st.sent = true; st.padNote = ""; }
    else if (hs === "log" || hs === "cable") st.view = "log";
    else st.view = "tray";
    if (CENTER[st.view]) st.center = st.view;
    render();
  }
  function centerHash() {
    switch (st.center) {
      case "files": return "files";
      case "task": return "task=" + st.task;
      case "orders": return "orders";
      case "draft": return st.sent ? "compose" : "draft";
      default: return "needs";
    }
  }

  var mqWide = window.matchMedia("(min-width: 1180px)");
  var mqMid = window.matchMedia("(min-width: 820px)");
  function layout() { return mqWide.matches ? "wide" : mqMid.matches ? "mid" : "phone"; }
  function shown() {
    var L = layout();
    if (L === "phone") return st.view;
    if (L === "mid") return st.view === "roster" ? st.center : st.view;
    return st.view === "roster" || st.view === "log" ? st.center : st.view;
  }
  function applyView() {
    var s = shown();
    document.body.setAttribute("data-view", st.view);
    document.body.setAttribute("data-show", s);
    var tab = s === "task" ? "files" : s;
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (a) {
      if (a.getAttribute("data-tab") === tab) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function render() {
    renderTray(); renderRoster(); renderFiles(); renderOrders(); renderDraft(); renderLog();
    if (st.view === "task") renderTask(); else $("#doc-task").innerHTML = "";
    applyView();
    var L = layout();
    var target = null;
    if (st.agent) target = document.getElementById("agent-" + st.agent);
    else if (st.watch) target = document.getElementById("watch-" + st.watch);
    if (target) {
      target.scrollIntoView({ block: L === "phone" || st.watch ? "start" : "nearest" });
      if (L === "phone" || st.watch) window.scrollBy(0, -64);
    } else if (st.navigated) {
      window.scrollTo(0, 0);
      var colC = $(".col-center"); if (colC) colC.scrollTop = 0;
    }
    if (st.navigated) {
      var f = null;
      if (st.agent) f = st.agent === "vesper" ? $("#agent-vesper") : $('[data-agent="' + st.agent + '"]');
      else if (st.watch && document.getElementById("watch-" + st.watch)) f = document.getElementById("watch-" + st.watch);
      else f = $("#h-" + (st.view === "task" ? "task" : st.view));
      if (f) f.focus({ preventScroll: true });
    }
    if (st.focus) { var g = $(st.focus); if (g) g.focus({ preventScroll: true }); st.focus = null; }
    st.navigated = false;
    st.fresh = null;
  }

  function say(t) { var a = $("#announce"); a.textContent = ""; setTimeout(function () { a.textContent = t; }, 30); }
  function go(hash) {
    st.navigated = true;
    if (location.hash === "#" + hash) route(); else location.hash = hash;
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button, a");
    if (!b) return;
    if (b.matches("a[href^='#']")) { st.navigated = true; if (b.getAttribute("href") === location.hash) { e.preventDefault(); route(); } return; }

    if (b.hasAttribute("data-choose")) {
      var n = B.needsMe.filter(function (x) { return x.id === b.getAttribute("data-choose"); })[0];
      var choice = n.options[+b.getAttribute("data-k")];
      if (n.id === "N-5" && choice === "Edit") {   /* editing is not a decision: put the words back on the pad */
        st.typed = B.compose.typed; st.sent = false; st.padNote = ""; st.draftError = false;
        go("draft");
        setTimeout(function () { var ta = $("#pad-text"); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 0);
        return;
      }
      st.resolved[n.id] = { choice: choice, at: NOW, seq: ++st.seq };
      st.fresh = n.id;
      var left = openNeeds().length;
      st.focus = left && st.view === "tray" ? '#slip-' + openNeeds()[0].id + " .tick" : '[data-undo="' + n.id + '"]';
      render();
      say(stampWord(choice) + ": " + n.title + ". You marked " + choice + ". " + (left ? WORDS[left] + " still in the tray." : "The tray is empty."));
      return;
    }
    if (b.hasAttribute("data-undo")) {
      var id = b.getAttribute("data-undo");
      delete st.resolved[id];
      st.focus = '[data-choose="' + id + '"]';
      render();
      if (!$(st.focus || "x")) st.focus = null;
      say("Undone. The slip is back in the tray. " + openNeeds().length + " outstanding.");
      return;
    }
    if (b.hasAttribute("data-agent")) {
      var aid = b.getAttribute("data-agent");
      if (st.agent === aid) go(layout() === "phone" ? "roster" : (st.view === "roster" ? centerHash() : centerHash()));
      else go("agent=" + aid);
      return;
    }
    if (b.hasAttribute("data-ex")) {
      st.typed = B.compose.examples[+b.getAttribute("data-ex")];
      st.draftError = false;
      var ta = $("#pad-text"); ta.value = st.typed; ta.removeAttribute("aria-invalid");
      var err = $("#pad-err"); if (err) err.remove();
      ta.focus();
      return;
    }
    if (b.hasAttribute("data-issue")) {
      st.resolved["N-5"] = { choice: "Confirm", at: NOW, seq: ++st.seq };
      st.fresh = "N-5"; st.focus = '[data-undo="N-5"]';
      render(); say("Signed and issued. Standing order W-04 starts at 18:00.");
      return;
    }
    if (b.hasAttribute("data-amend")) {
      st.sent = false;
      go("draft");
      setTimeout(function () { var ta = $("#pad-text"); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 0);
      return;
    }
    if (b.hasAttribute("data-tear")) {
      st.typed = ""; st.sent = false; st.padNote = "Torn up. Nothing was issued, and the pad is clean.";
      go("draft");
      return;
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "pad-text") st.typed = e.target.value;
  });

  document.addEventListener("submit", function (e) {
    if (e.target.id !== "pad-form") return;
    e.preventDefault();
    st.typed = $("#pad-text").value.trim();
    st.padNote = "";
    if (!st.typed) { st.draftError = true; renderDraft(); $("#pad-text").focus(); say("The pad is blank."); return; }
    st.draftError = false;
    go("compose");
  });

  window.addEventListener("hashchange", function () { st.navigated = true; route(); });
  function onLayout() { applyView(); }
  if (mqWide.addEventListener) { mqWide.addEventListener("change", onLayout); mqMid.addEventListener("change", onLayout); }

  $("#deskclock").textContent = "Section head’s desk · " + longDate(B.now) + " · " + NOW;
  route();
})();
