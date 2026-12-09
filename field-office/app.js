/* Field office: the agent board drawn as one room. Everything here is made up and connected to nothing. */
(function () {
  'use strict';
  var B = window.BOARD;

  /* ------------------------------------------------------------ helpers */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  var clock = B.clock, ago = B.ago, until = B.until;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = window.matchMedia('(max-width: 760px)');

  /* ------------------------------------------------------------ live state (answers change the room) */
  var answered = {};          /* N-id -> chosen option */
  var answerOrder = [];       /* most recent first */
  var compose = { text: '', stage: 'type', error: '', fromSlip: false };

  function agentNow(id) {
    var a = B.agent(id);
    if (!a) return null;
    var v = Object.assign({}, a);
    var n = B.needsMe.filter(function (x) { return x.taskId === a.taskId && x.kind === 'question'; })[0];
    if (n && answered[n.id] && a.state === 'waiting') {
      v.state = 'working';
      v.now = 'Back on it with your answer: “' + answered[n.id] + '”.';
      v.since = B.now;
      v.lastCheckIn = B.now;
      v.answeredFrom = n.id;
    }
    return v;
  }
  /* What each answer does to its task. Everything in the room reads tasks through taskNow, so an answer
     moves the drawers, the ledger, the pigeonholes, the desks and the noticeboard at once, and undo puts them back. */
  var TIMES = { 'Tuesday 10:00': 'Tuesday 15 December at 10:00', 'Thursday 15:30': 'Thursday 17 December at 15:30' };
  function outcome(t, opt) {
    var o = {};
    if (t.state === 'waiting') {
      o.state = 'working';
      o.since = B.now;
      o.progress = t.id === 'T-0412'
        ? 'Filling in ' + TIMES[opt] + ' and sending the reply from your account.'
        : 'Back on it with your answer: “' + opt + '”.';
    } else if (t.id === 'T-0409') {
      if (opt === 'Give it to Vesper') { o.state = 'queued'; o['for'] = 'vesper'; o.progress = 'Given to Vesper, which can sign in as you. It takes it when it is free.'; }
      else if (opt === 'Try again') { o.state = 'queued'; o.progress = 'Offered to the workers again, as you asked. Waiting for a worker.'; }
      else { o.state = 'dropped'; o.progress = 'Dropped by you at 14:32. Nobody will try it again.'; }
    } else if (t.id === 'T-0414') {
      if (opt === 'Send it back to 003') { o.state = 'queued'; o.progress = 'Sent back to 003 to find a number. Waiting until a worker is free.'; }
      else {
        o.state = 'done'; o.finished = B.now;
        var fields = t.result.fields.filter(function (f) { return !(f.problem && opt === 'Send it without headcount'); })
          .map(function (f) { return f.problem ? { label: f.label, value: '50', note: 'Your choice. The page says “about 40 to 60”.' } : f; });
        o.result = Object.assign({}, t.result, { fields: fields });
        o.progress = opt === 'Send it as 50' ? 'Sent again with headcount 50, as you chose.' : 'Sent again without the headcount, as you chose.';
      }
    } else if (t.id === 'T-0423') {
      if (opt === 'Confirm') { o.state = 'done'; o.finished = B.now; o.progress = 'Confirmed by you at 14:32. It is now the standing watch W-04, first run at 18:00.'; }
      else { o.state = 'dropped'; o.progress = 'Discarded by you at 14:32. It will not run.'; }
    }
    return o;
  }
  function taskNow(id) {
    var t = B.task(id);
    if (!t) return null;
    var v = Object.assign({}, t);
    var n = B.needsMe.filter(function (x) { return x.taskId === t.id; })[0];
    if (n && answered[n.id]) {
      v.answer = answered[n.id];
      v.answerOf = n;
      v.before = t.state;
      Object.assign(v, outcome(t, answered[n.id]));
    }
    return v;
  }
  function watchNow(id) {
    var w = B.watch(id);
    if (!w) return null;
    var v = Object.assign({}, w);
    if (id === 'W-04' && answered['N-5'] === 'Confirm') {
      v.health = 'ok'; v.nextRun = '2026-12-09T18:00:00-06:00';
      v.lastFound = 'Not run yet. You confirmed it at 14:32; the first run is at 18:00.';
    } else if (id === 'W-04' && answered['N-5'] === 'Discard') {
      v.health = 'discarded'; v.lastFound = 'Discarded by you at 14:32. It will not run.';
    }
    return v;
  }
  function openNeeds() { return B.needsMe.filter(function (n) { return !answered[n.id]; }); }
  function tasksNow() { return B.tasks.map(function (t) { return taskNow(t.id); }); }
  var draftOpen = false;
  function draftHTML(t) {
    var d = B.task('T-0412').draft;
    var chosen = t && t.answer && TIMES[t.answer];
    var blank = chosen ? '<mark class="filled">' + esc(chosen) + '</mark>'
      : '<span class="blank">Tuesday 10:00 or Thursday 15:30, your choice</span>';
    return '<div class="letter"><p class="letter-h"><span>To</span> ' + esc(d.to) + '<br><span>Subject</span> ' + esc(d.subject) + '</p>' +
      d.paragraphs.map(function (p) { return '<p>' + esc(p).replace('[time]', blank) + '</p>'; }).join('') +
      '</div><p class="letter-note">' + (chosen ? 'You chose ' + esc(t.answer) + '. Vesper fills it in and sends it from your account.' : esc(d.note)) + '</p>';
  }

  var ASTATE = { working: 'Working', asleep: 'Asleep', waiting: 'Waiting for you', offline: 'Not connected' };
  var TSTATE = {
    confirm: 'Waiting for your confirmation', waiting: 'Waiting on you', working: 'Being worked on',
    queued: 'Waiting for a worker', retrying: 'Failed, trying again', gave_up: 'Given up',
    refused: 'Refused where it was sent', done: 'Done', dropped: 'Dropped by you'
  };
  var TORDER = ['confirm', 'waiting', 'working', 'queued', 'retrying', 'gave_up', 'refused', 'done', 'dropped'];
  var SHORT = { 'T-0409': 'Fennel Gym' };
  function agentName(id) { return id === 'vesper' ? 'Vesper' : id; }
  function minsAgo(iso) { return ago(iso).replace(' ago', ''); }

  /* ================================================================== THE DRAWING
   * Every part is drawn in its own little coordinate system and placed twice: once in the wide room
   * (laptop) and once in the tall room (phone). One line weight (2), five colours, no gradients
   * except the lamps. Desk units: x = 0 is the desk's left edge, y = 0 the floor, desk top at -80.
   */
  function T(x, y, s, cls, extra) {
    return '<text x="' + x + '" y="' + y + '" class="' + cls + '"' + (extra || '') + '>' + esc(s) + '</text>';
  }
  function wrap(s, max) {
    var out = [], line = '';
    String(s).split(' ').forEach(function (word) {
      if (line && (line + ' ' + word).length > max) { out.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    });
    if (line) out.push(line);
    return out;
  }

  function chair(turned) {
    var back = turned ? '<rect x="-17" y="-106" width="8" height="62" rx="3" class="f-ink"/>'
                      : '<rect x="-63" y="-106" width="8" height="62" rx="3" class="f-ink"/>';
    return '<g class="chair">' + back +
      '<rect x="-62" y="-50" width="50" height="8" rx="3" class="f-ink"/>' +
      '<rect x="-39" y="-42" width="5" height="30" class="f-ink"/>' +
      '<path d="M-58 -11 L-15 -11" class="ln3"/>' +
      '<circle cx="-56" cy="-5" r="4" class="f-ink"/><circle cx="-17" cy="-5" r="4" class="f-ink"/></g>';
  }
  /* tucked right in: drawn before the desk, so the desk top and front leg cross in front of it */
  function chairPushedIn() {
    return '<g class="chair"><rect x="12" y="-98" width="8" height="54" rx="3" class="f-ink"/>' +
      '<rect x="14" y="-50" width="50" height="8" rx="3" class="f-ink"/>' +
      '<rect x="37" y="-42" width="5" height="30" class="f-ink"/>' +
      '<path d="M18 -11 L61 -11" class="ln3"/>' +
      '<circle cx="20" cy="-5" r="4" class="f-ink"/><circle cx="59" cy="-5" r="4" class="f-ink"/></g>';
  }

  /* the seated figure, facing right; legs, then torso and head */
  function legs() {
    return '<path class="f-trou" d="M2 -50 L15 -50 L17 -9 L5 -9 Z"/>' +
      '<path class="f-ink" d="M3 -10 L19 -10 Q28 -9 28 -2 L28 0 L3 0 Z"/>' +
      '<path class="f-trou" d="M-56 -46 C-57 -56 -50 -60 -40 -60 L10 -58 C18 -57 18 -45 10 -44 L-46 -40 C-52 -40 -56 -42 -56 -46 Z"/>';
  }
  var HEAD = 'M-38 -127 C-46 -135 -44 -151 -32 -154 C-23 -156 -17 -149 -18 -142 L-14 -137 L-18.5 -135 C-18 -129 -22 -126 -28 -126 Z';
  var HAIR_W = 'M-38 -128 C-46 -137 -44 -153 -31 -155 C-23 -156 -18 -151 -17.5 -146 C-24 -147 -28 -144 -31 -140 C-32 -135 -34 -131 -38 -128 Z';
  var HAIR_V = 'M-40 -122 C-49 -132 -46 -156 -30 -157 C-21 -157 -16 -151 -16.5 -145 C-23 -147 -27 -144 -29 -138 C-30 -131 -32 -124 -40 -122 Z';
  function upper(cls) {
    return '<path class="f-skin" d="M-37 -129 L-28 -129 L-28 -116 L-37 -116 Z"/>' +
      '<path class="' + cls + '" d="M-56 -44 C-60 -76 -54 -106 -42 -119 L-25 -119 C-17 -100 -16 -70 -21 -44 Z"/>' +
      '<path class="f-skin" d="' + HEAD + '"/>';
  }
  function hair(kind) { return '<path class="f-ink" d="' + (kind === 'v' ? HAIR_V : HAIR_W) + '"/><ellipse cx="-30" cy="-139" rx="2.6" ry="3.6" class="f-skin"/>'; }
  function tube(d, w, cls) {
    return '<path d="' + d + '" class="tube-o" style="stroke-width:' + (w + 4) + '"/>' +
           '<path d="' + d + '" class="' + cls + '" style="stroke-width:' + w + '"/>';
  }

  function deskParts(w, plate, lamp, screen, extra) {
    /* returns [behind, front] so the figure can sit between the leg and the top */
    var px = w - 46;
    var behind =
      '<rect x="' + px + '" y="-76" width="42" height="76" class="f-desk"/>' +
      '<path d="M' + px + ' -51 H' + (w - 4) + ' M' + px + ' -26 H' + (w - 4) + '" class="ln"/>' +
      '<path d="M' + (px + 14) + ' -38 H' + (px + 28) + ' M' + (px + 14) + ' -14 H' + (px + 28) + '" class="ln3"/>' +
      '<rect x="' + (px + 6) + '" y="-71" width="30" height="16" class="f-paper"/>' +
      T(px + 21, -59, plate, 'plate', ' text-anchor="middle"');
    var front = '<rect x="3" y="-76" width="6" height="76" class="f-desk"/>' +
      '<rect x="-4" y="-84" width="' + (w + 8) + '" height="8" rx="1.5" class="f-desk"/>';
    var lx = w - 10;
    var lampOn = lamp === 'on';
    var lampG =
      (lampOn ? '<circle cx="' + (w - 37) + '" cy="-147" r="58" fill="url(#glow)" class="ns glow"/>' +
                '<ellipse cx="' + (w - 30) + '" cy="-85" rx="34" ry="5" fill="url(#pool)" class="ns"/>' : '') +
      '<path d="M' + lx + ' -86 L' + (lx + 6) + ' -130 L' + (lx - 14) + ' -166" class="ln-lamp"/>' +
      '<ellipse cx="' + lx + '" cy="-86" rx="11" ry="3.5" class="f-ink"/>' +
      '<path d="M' + (w - 28) + ' -174 L' + (w - 13) + ' -168 L' + (w - 28) + ' -146 L' + (w - 47) + ' -156 Z" class="' + (lampOn ? 'f-ink' : 'f-ink') + '"/>' +
      (lampOn ? '<path d="M' + (w - 47) + ' -156 L' + (w - 28) + ' -146 L' + (w - 31) + ' -144 L' + (w - 50) + ' -153 Z" class="f-lamp"/>' : '');
    var tx = 30;
    var term =
      '<rect x="' + (tx + 21) + '" y="-92" width="20" height="9" class="f-paper"/>' +
      '<rect x="' + tx + '" y="-140" width="62" height="50" rx="8" class="f-paper"/>' +
      '<rect x="' + (tx + 7) + '" y="-134" width="48" height="36" rx="6" class="' + (screen === 'off' ? 'f-scroff' : 'f-scr') + '"/>' +
      (screen === 'off' ? '' :
        '<g class="lines' + (screen === 'busy' ? ' busy' : '') + '">' +
        '<path d="M' + (tx + 14) + ' -125 H' + (tx + 40) + '" class="ln-scr"/>' +
        '<path d="M' + (tx + 14) + ' -118 H' + (tx + 46) + '" class="ln-scr l2"/>' +
        '<path d="M' + (tx + 14) + ' -111 H' + (tx + 32) + '" class="ln-scr l3"/>' +
        '<path d="M' + (tx + 14) + ' -104 H' + (tx + 20) + '" class="ln-scr cur"/></g>') +
      '<path d="M2 -84 L40 -84 L37 -89 L6 -89 Z" class="f-paper"/>';
    return [behind, front, term, lampG, extra || ''];
  }

  /* one worker or Vesper at a desk, by state */
  function deskUnit(a, opts) {
    opts = opts || {};
    var w = opts.w || 128;
    var st = a.state;
    var plate = a.id === 'vesper' ? 'V' : a.id;
    var lamp = (st === 'working' || st === 'waiting') ? 'on' : 'off';
    var screen = st === 'working' ? 'busy' : (st === 'waiting' ? 'on' : 'off');
    var shirt = a.id === 'vesper' ? 'f-jacket' : 'f-shirt';
    var sleeve = a.id === 'vesper' ? 'tube-jacket' : 'tube-shirt';
    var hk = a.id === 'vesper' ? 'v' : 'w';
    var p = deskParts(w, plate, lamp, screen);
    var s = '';
    if (st === 'offline') {
      var sheet = '<path class="f-paper" d="M24 -84 C21 -112 24 -146 61 -148 C98 -146 101 -112 98 -84 L90 -87 L82 -83 L72 -87 L61 -83 L50 -87 L40 -83 L31 -87 Z"/>' +
        '<path d="M44 -140 C40 -120 41 -100 44 -88 M76 -142 C82 -122 82 -104 80 -89 M60 -146 C58 -126 61 -104 61 -88" class="ln-fold"/>';
      /* the dust sheet hides the terminal; the keyboard is left out */
      s = chairPushedIn() + p[0] + p[1] + '<path d="M2 -84 L40 -84 L37 -89 L6 -89 Z" class="f-paper"/>' + sheet + p[3];
      return s;
    }
    if (st === 'working') {
      s = chair(false) + legs() + p[0] + p[1] + p[2] + p[3] +
        upper(shirt) + hair(hk) +
        '<g class="arm-type">' + tube('M-27 -85 L12 -91', 7, 'tube-skin') +
        '<ellipse cx="15" cy="-91" rx="5.5" ry="3.8" class="f-skin"/></g>' +
        tube('M-33 -113 L-27 -86', 10, sleeve);
      return s;
    }
    if (st === 'asleep') {
      var wake = a.nextWake ? clock(a.nextWake) : '';
      s = chair(false) + legs() + p[0] + p[1] + p[2] + p[3] +
        '<g transform="translate(58 -80) rotate(4)"><path d="M-21 -4 H21 V22 H-21 Z" class="f-paper"/>' +
        '<circle cx="0" cy="0" r="2.2" class="f-ink"/>' +
        T(0, 14, wake, 'slip-t', ' text-anchor="middle"') + '</g>' +
        '<g class="breath">' +
        '<path class="' + shirt + '" d="M-56 -44 C-60 -72 -46 -98 -20 -106 L-6 -92 C-20 -82 -24 -64 -22 -44 Z"/>' +
        '<path class="f-skin" d="M-14 -102 C-16 -112 -4 -118 6 -112 C14 -107 14 -96 6 -92 C-2 -89 -12 -94 -14 -102 Z"/>' +
        '<path class="f-ink" d="M-14 -102 C-17 -113 -4 -119 7 -112 C3 -108 -1 -104 -2 -99 C-6 -96 -12 -97 -14 -102 Z"/>' +
        '<path class="' + shirt + '" d="M-16 -84 C-17 -93 -4 -97 16 -96 C30 -95 35 -89 31 -84 Z"/>' +
        '<ellipse cx="32" cy="-87" rx="5" ry="3.4" class="f-skin"/>' +
        '</g>';
      return s;
    }
    /* waiting: turned away from the desk, holding up a slip */
    /* swivelled round to face the room, head up, one hand on the knee and the other raised with the slip */
    s = chair(true) + p[0] + p[1] + p[2] + p[3] +
      '<g transform="translate(-74 0) scale(-1 1)">' + legs() +
      '<path class="f-skin" d="M-37 -129 L-28 -129 L-28 -116 L-37 -116 Z"/>' +
      '<path class="' + shirt + '" d="M-56 -44 C-60 -76 -54 -106 -42 -119 L-25 -119 C-17 -100 -16 -70 -21 -44 Z"/>' +
      '<g transform="rotate(-10 -32 -126)"><path class="f-skin" d="' + HEAD + '"/>' + hair(hk) + '</g></g>' +
      tube('M-40 -110 C-44 -92 -52 -76 -64 -68', 10, sleeve) +
      '<ellipse cx="-69" cy="-65" rx="5.5" ry="4" class="f-skin"/>' +
      '<g class="raise">' +
      tube('M-46 -112 L-64 -124', 10, sleeve) +
      tube('M-64 -124 L-63 -154', 7, 'tube-skin') +
      '<g transform="translate(-63 -172) rotate(-7)"><rect x="-18" y="-13" width="36" height="25" class="f-sig"/>' +
      '<path d="M-11 -5 H11 M-11 1 H8" class="ln-slip"/></g>' +
      '<ellipse cx="-63" cy="-157" rx="4.6" ry="5.4" class="f-skin"/>' +
      '</g>';
    return s;
  }

  /* place a desk unit; returns the group with its label and a hit area */
  function placeDesk(a, cx, floor, s, opts) {
    opts = opts || {};
    var ox = 16;
    var tx = cx - ox * s;
    var L = -104, R = (opts.w || 128) + 12, Tp = -200;
    var x0 = tx + L * s, x1 = tx + R * s, y0 = floor + Tp * s, y1 = floor + (opts.labelGap || 46);
    var hl = '<rect class="hl" x="' + (x0 - 4) + '" y="' + (y0 - 4) + '" width="' + (x1 - x0 + 8) + '" height="' + (y1 - y0 + 8) + '" rx="6"/>';
    var lab = deskLabel(a, cx, floor + 22, opts.labelW);
    return '<g class="hit desk st-' + a.state + '" data-agent="' + a.id + '" tabindex="0" role="button" aria-label="' + esc(deskAria(a)) + '">' +
      hl +
      '<rect class="hitbox" x="' + x0 + '" y="' + y0 + '" width="' + (x1 - x0) + '" height="' + (y1 - y0) + '"/>' +
      '<g transform="translate(' + tx + ' ' + floor + ') scale(' + s + ')">' + deskUnit(a, opts) + '</g>' +
      lab + '</g>';
  }
  function deskLine2(a) {
    if (a.state === 'working') return 'On ' + a.taskId + ' since ' + clock(a.since);
    if (a.state === 'asleep') return 'Wakes ' + clock(a.nextWake) + ', ' + until(a.nextWake);
    if (a.state === 'waiting') {
      var n = B.needsMe.filter(function (x) { return x.taskId === a.taskId; })[0];
      return n ? 'Asks: ' + n.title.replace(' for Ines Marchetti', ', for Ines') : 'On ' + a.taskId;
    }
    return 'Never checked in';
  }
  function deskLabel(a, cx, y) {
    return '<g class="dlabel">' +
      '<text x="' + cx + '" y="' + y + '" text-anchor="middle" class="lab1"><tspan class="lab-id">' + esc(agentName(a.id)) + '</tspan>' +
      '<tspan dx="8" class="lab-st' + (a.state === 'waiting' ? ' sig' : '') + '">' + esc(ASTATE[a.state]) + '</tspan></text>' +
      T(cx, y + 18, deskLine2(a), 'lab2', ' text-anchor="middle"') + '</g>';
  }
  function deskAria(a) {
    return agentName(a.id) + ', ' + ASTATE[a.state].toLowerCase() + '. ' + deskLine2(a) + '. Show what it is doing.';
  }

  /* ---------- wall clock ---------- */
  function wallClock(cx, cy, r) {
    var ticks = '';
    for (var i = 0; i < 12; i++) {
      var ang = i * 30 * Math.PI / 180, r1 = r - (i % 3 === 0 ? 13 : 8), r2 = r - 4;
      ticks += '<path d="M' + (cx + Math.sin(ang) * r1).toFixed(1) + ' ' + (cy - Math.cos(ang) * r1).toFixed(1) +
        ' L' + (cx + Math.sin(ang) * r2).toFixed(1) + ' ' + (cy - Math.cos(ang) * r2).toFixed(1) + '" class="' + (i % 3 === 0 ? 'ln3' : 'ln') + '"/>';
    }
    var hr = (2 + 32 / 60) * 30, mn = 32 * 6;
    return '<g class="hit clock" data-go="#day" tabindex="0" role="button" aria-label="Wall clock, 14:32. Open the day book: what happened today.">' +
      '<rect class="hitbox" x="' + (cx - r - 6) + '" y="' + (cy - r - 6) + '" width="' + (2 * r + 12) + '" height="' + (2 * r + 34) + '"/>' +
      '<rect class="hl" x="' + (cx - r - 8) + '" y="' + (cy - r - 8) + '" width="' + (2 * r + 16) + '" height="' + (2 * r + 38) + '" rx="6"/>' +
      '<path d="M' + cx + ' ' + (cy - r - 14) + ' V' + (cy - r) + '" class="ln"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 5) + '" class="f-ink"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" class="f-paper"/>' + ticks +
      '<path d="M' + cx + ' ' + (cy + 6) + ' V' + (cy - r * 0.5) + '" class="hand-h" transform="rotate(' + hr + ' ' + cx + ' ' + cy + ')"/>' +
      '<path d="M' + cx + ' ' + (cy + 8) + ' V' + (cy - r * 0.78) + '" class="hand-m" transform="rotate(' + mn + ' ' + cx + ' ' + cy + ')"/>' +
      '<g transform="translate(' + cx + ' ' + cy + ')"><path d="M0 ' + (r * 0.18) + ' V' + (-r * 0.84) + '" class="hand-s"/></g>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="3.5" class="f-ink"/>' +
      T(cx, cy + r + 24, 'Wed 9 Dec', 'sign sm on-wall', ' text-anchor="middle"') +
      '</g>';
  }

  /* ---------- noticeboard: one card per watch ---------- */
  function noticeboard(x, y, cw, ch, cols, gap) {
    var rows = Math.ceil(B.watches.length / cols);
    var w = cols * cw + (cols + 1) * gap, h = rows * ch + (rows + 1) * gap;
    var s = T(x, y - 12, 'Standing watches', 'sign on-wall') +
      '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="' + (w + 12) + '" height="' + (h + 12) + '" class="f-ink"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="f-cork ns"/>';
    var maxCh = Math.floor((cw - 22) / 7.4);   /* the card's name wraps rather than running off the card */
    B.watches.forEach(function (w0, i) {
      var wt = watchNow(w0.id);
      var c = i % cols, r = Math.floor(i / cols);
      var cx = x + gap + c * (cw + gap), cy = y + gap + r * (ch + gap);
      var late = wt.health === 'late', paused = wt.health === 'paused', gone = wt.health === 'discarded';
      var rot = late ? -6 : (i === 1 ? 1.5 : (i === 3 ? -1 : 0));
      var every = 'Every ' + wt.every;
      var next = wt.nextRun ? 'Next ' + (B.day(wt.nextRun) === 'today' ? '' : B.day(wt.nextRun) + ' ') + clock(wt.nextRun) : '';
      var aria = wt.id + ', ' + wt.name + '. ' + every + '. ' +
        (late ? 'Late: the 10:00 run has sat unclaimed for 4 h 32 min.' : paused ? 'Not started, waiting for you to confirm.' :
         gone ? 'Discarded, it will not run.' : (wt.lastRun ? '' : 'Confirmed. ') + next + '.') + ' Open the watch card.';
      var lines = wrap(wt.name, maxCh);
      var ny = 41;
      var inner =
        '<rect x="0" y="0" width="' + cw + '" height="' + ch + '" class="f-paper"/>' +
        '<circle cx="' + (cw / 2) + '" cy="7" r="3.6" class="f-ink"/>' +
        T(10, 24, wt.id, 'card-id') +
        lines.map(function (l, k) { return T(10, ny + k * 15, l, 'card-name'); }).join('');
      var ty = ny + (lines.length - 1) * 15 + 16;
      inner += T(10, ty, every, 'card-t') +
        (next && !late ? T(10, ty + 15, next, 'card-t') : '');
      if (late) {
        inner += '<g transform="translate(' + (cw - 8) + ' ' + (ch - 10) + ') rotate(8)">' +
          '<path d="M-4 -6 L-30 12" class="ln"/>' +
          '<rect x="-' + (cw - 6) + '" y="10" width="' + (cw - 6) + '" height="22" class="f-sig"/>' +
          T(-(cw - 6) / 2, 25, 'Unclaimed 4 h 32 min', 'tag-t', ' text-anchor="middle"') + '</g>';
      }
      if (paused || gone) {
        inner += '<g transform="translate(' + (cw - 12) + ' ' + (ch - 12) + ') rotate(-8)"><rect x="-96" y="-15" width="96" height="21" class="stamp"/>' +
          T(-48, 0, gone ? 'Discarded' : 'Not started', 'stamp-t', ' text-anchor="middle"') + '</g>';
      }
      s += '<g class="hit wcard' + (late ? ' late' : '') + '" data-go="#watch=' + wt.id + '" tabindex="0" role="button" aria-label="' + esc(aria) + '">' +
        '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + rot + ' ' + (cw / 2) + ' 7)">' +
        '<rect class="hl" x="-5" y="-5" width="' + (cw + 10) + '" height="' + (ch + 10) + '" rx="4"/>' + inner + '</g></g>';
    });
    return s;
  }

  /* ---------- pigeonholes: tasks waiting for a worker ---------- */
  function pigeonholes(x, y, hw, hh) {
    var q = tasksNow().filter(function (t) { return t.state === 'queued' && t['for'] === 'workers'; }).slice(0, 4);
    var w = hw * 2 + 30, h = hh * 2 + 30;
    var s = T(x, y - 12, 'Waiting for a worker', 'sign on-wall') +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="f-wood"/>';
    for (var r = 0; r < 2; r++) for (var c = 0; c < 2; c++) {
      var hx = x + 10 + c * (hw + 10), hy = y + 10 + r * (hh + 10);
      s += '<rect x="' + hx + '" y="' + hy + '" width="' + hw + '" height="' + hh + '" class="f-hole"/>';
      if (r * 2 + c >= q.length) s += T(hx + hw / 2, hy + hh / 2 + 5, 'empty', 'hole-t', ' text-anchor="middle"');
    }
    q.forEach(function (t, i) {
      var hx = x + 10 + (i % 2) * (hw + 10), hy = y + 10 + Math.floor(i / 2) * (hh + 10);
      var name = SHORT[t.id] || t.title.replace(/^Research /, '');
      s += '<g class="hit qslip" data-go="#task=' + t.id + '" tabindex="0" role="button" aria-label="' + esc(t.id + ', ' + t.title + ', waiting for a worker. Open the folder.') + '">' +
        '<rect class="hl" x="' + (hx + 2) + '" y="' + (hy - 16) + '" width="' + (hw - 4) + '" height="' + (hh + 18) + '" rx="4"/>' +
        '<path d="M' + (hx + 7) + ' ' + (hy + hh - 2) + ' L' + (hx + 9) + ' ' + (hy - 10) + ' L' + (hx + hw - 7) + ' ' + (hy - 12) + ' L' + (hx + hw - 6) + ' ' + (hy + hh - 2) + ' Z" class="f-paper"/>' +
        T(hx + 12, hy + 8, t.id, 'card-id') +
        T(hx + 12, hy + 25, name, 'card-t') +
        T(hx + 12, hy + 40, t.answer ? 'again, 14:32' : 'since ' + clock(t.created), 'card-t dim') +
        '</g>';
    });
    return s;
  }

  /* ---------- the hatch where he gives work ---------- */
  /* the most used thing in the room: a lit counter window with a hanging sign, a slip and a pencil */
  function hatch(x, y, w, h) {
    var slats = '';
    for (var i = 1; i < 6; i++) slats += '<path d="M' + (x + 4) + ' ' + (y + i * 9) + ' H' + (x + w - 4) + '" class="ln"/>';
    var sy = 22, sh = 42, sw = w + 12, sx = x - 6;   /* the sign hangs from the ceiling rail */
    var ly = y + h;                                  /* the ledge */
    return '<g class="hit hatch" data-go="#compose" tabindex="0" role="button" aria-label="The hatch: give work. Type a job in plain words and the board reads it back to you.">' +
      '<rect class="hitbox" x="' + (x - 18) + '" y="' + (sy - 4) + '" width="' + (w + 36) + '" height="' + (ly + 44 - sy) + '"/>' +
      '<rect class="hl" x="' + (x - 20) + '" y="' + (sy - 8) + '" width="' + (w + 40) + '" height="' + (ly + 50 - sy) + '" rx="6"/>' +
      '<path d="M' + (sx + 14) + ' 16 V' + sy + ' M' + (sx + sw - 14) + ' 16 V' + sy + '" class="ln-chain"/>' +
      '<rect x="' + sx + '" y="' + sy + '" width="' + sw + '" height="' + sh + '" class="f-ink"/>' +
      '<rect x="' + (sx + 4) + '" y="' + (sy + 4) + '" width="' + (sw - 8) + '" height="' + (sh - 8) + '" class="f-lamp-sign"/>' +
      T(x + w / 2, sy + 27, 'Give work', 'sign hatch-t', ' text-anchor="middle"') +
      '<rect x="' + (x - 8) + '" y="' + (y - 8) + '" width="' + (w + 16) + '" height="' + (h + 8) + '" class="f-ink"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="f-lit"/>' +
      '<path d="M' + (x + 10) + ' ' + (ly - 6) + ' H' + (x + w - 10) + '" class="ln-lit"/>' +
      '<clipPath id="hatch-clip"><rect x="' + (x - 1) + '" y="' + (y - 1) + '" width="' + (w + 2) + '" height="' + (h + 2) + '"/></clipPath>' +
      '<g clip-path="url(#hatch-clip)"><g class="shutter"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="56" class="f-wood"/>' + slats +
      '<path d="M' + (x + w / 2 - 9) + ' ' + (y + 56) + ' v7 h18 v-7" class="ln"/></g></g>' +
      '<rect x="' + (x - 18) + '" y="' + ly + '" width="' + (w + 36) + '" height="10" class="f-desk"/>' +
      '<path d="M' + (x - 6) + ' ' + (ly + 10) + ' l10 18 M' + (x + w + 6) + ' ' + (ly + 10) + ' l-10 18" class="ln3"/>' +
      '<g transform="translate(' + (x + 8) + ' ' + ly + ') rotate(-4)"><path d="M0 0 L5 -9 L58 -9 L56 0 Z" class="f-paper"/>' +
      '<path d="M12 -5 H44" class="ln-faint"/></g>' +
      '<path d="M' + (x + 74) + ' ' + (ly - 3) + ' L' + (x + w + 4) + ' ' + (ly - 12) + '" class="pencil"/>' +
      '<path d="M' + (x + 74) + ' ' + (ly - 3) + ' l-6 2" class="ln3"/>' +
      '</g>';
  }

  /* ---------- the in-tray by the door, marked for him ---------- */
  function inTray(x, floor, w) {
    var n = openNeeds().length;
    var top = floor - 112;
    var slips = '';
    for (var i = 0; i < n; i++) {
      slips += '<path d="M' + (x + 16 + i * 2) + ' ' + (top - 14 - i * 5) + ' l' + (w - 34) + ' ' + (i % 2 ? -3 : 2) + ' l0 6 l-' + (w - 34) + ' ' + (i % 2 ? 3 : -2) + ' Z" class="f-sig"/>';
    }
    var label = n ? n + (n === 1 ? ' slip' : ' slips') : 'Empty';
    return '<g class="hit tray" data-go="#needs" tabindex="0" role="button" aria-label="' + esc('In-tray for Raghav: ' + (n ? n + ' need you' : 'empty, nothing needs you') + '. Open the slips.') + '">' +
      '<rect class="hitbox" x="' + (x - 6) + '" y="' + (top - 92) + '" width="' + (w + 12) + '" height="' + (floor - top + 120) + '"/>' +
      '<rect class="hl" x="' + (x - 8) + '" y="' + (top - 96) + '" width="' + (w + 16) + '" height="' + (floor - top + 128) + '" rx="6"/>' +
      T(x + w / 2, top - 68, 'For Raghav', 'sign on-floor', ' text-anchor="middle"') +
      '<g transform="translate(' + (x + w / 2) + ' ' + (top - 50) + ')"><circle r="15" class="' + (n ? 'f-sig' : 'f-paper') + '"/>' +
      T(0, 6, String(n), 'count-t', ' text-anchor="middle"') + '</g>' +
      '<path d="M' + (x + w / 2) + ' ' + (top - 35) + ' V' + (top - 24) + '" class="ln"/>' +
      slips +
      '<path d="M' + (x + 6) + ' ' + (top - 24) + ' L' + (x + 12) + ' ' + top + ' L' + (x + w - 12) + ' ' + top + ' L' + (x + w - 6) + ' ' + (top - 24) + '" class="wire"/>' +
      '<path d="M' + (x + 9) + ' ' + (top - 12) + ' H' + (x + w - 9) + '" class="wire thin"/>' +
      '<path d="M' + (x + 30) + ' ' + (top - 24) + ' L' + (x + 32) + ' ' + top + ' M' + (x + w / 2) + ' ' + (top - 24) + ' V' + top + ' M' + (x + w - 30) + ' ' + (top - 24) + ' L' + (x + w - 32) + ' ' + top + '" class="wire thin"/>' +
      '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="8" class="f-desk"/>' +
      '<path d="M' + (x + 10) + ' ' + (top + 8) + ' L' + (x + 4) + ' ' + floor + ' M' + (x + w - 10) + ' ' + (top + 8) + ' L' + (x + w - 4) + ' ' + floor + '" class="ln-leg"/>' +
      '<path d="M' + (x + 8) + ' ' + (top + 62) + ' H' + (x + w - 8) + '" class="ln"/>' +
      T(x + w / 2, floor + 22, label, 'lab2', ' text-anchor="middle"') +
      '</g>';
  }

  /* ---------- filing cabinet for finished and failed work, with the ledger on top ---------- */
  function cabinet(x, floor, w) {
    var drawers = [
      { st: 'done', name: 'Done' }, { st: 'retrying', name: 'Trying again' },
      { st: 'gave_up', name: 'Given up' }, { st: 'refused', name: 'Refused' }
    ];
    var dh = 46, h = dh * 4 + 10, top = floor - h;
    var s = '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + (h - 6) + '" class="f-desk"/>' +
      '<rect x="' + (x + 4) + '" y="' + (floor - 6) + '" width="' + (w - 8) + '" height="6" class="f-ink"/>';
    drawers.forEach(function (d, i) {
      var n = tasksNow().filter(function (t) { return t.state === d.st; }).length;
      var dy = top + 5 + i * dh;
      s += '<g class="hit drawer" data-go="#ledger=' + d.st + '" tabindex="0" role="button" aria-label="' + esc('Filing cabinet drawer: ' + d.name + ', ' + n + '. Open the ledger at this page.') + '">' +
        '<rect class="hl" x="' + (x - 3) + '" y="' + (dy - 2) + '" width="' + (w + 6) + '" height="' + (dh + 1) + '" rx="3"/>' +
        '<rect x="' + (x + 5) + '" y="' + dy + '" width="' + (w - 10) + '" height="' + (dh - 5) + '" class="f-desk"/>' +
        '<rect x="' + (x + 14) + '" y="' + (dy + 6) + '" width="' + (w - 28) + '" height="16" class="f-paper"/>' +
        T(x + w / 2, dy + 18, d.name + ' ' + n, 'drawer-t', ' text-anchor="middle"') +
        '<rect x="' + (x + w / 2 - 12) + '" y="' + (dy + 28) + '" width="24" height="6" rx="2" class="f-ink"/></g>';
    });
    /* the ledger lying on top */
    s += '<g class="hit ledger" data-go="#ledger" tabindex="0" role="button" aria-label="The ledger: the 15 tasks on the board now, by state.">' +
      '<rect class="hitbox" x="' + x + '" y="' + (top - 44) + '" width="' + w + '" height="44"/>' +
      '<rect class="hl" x="' + (x + 2) + '" y="' + (top - 30) + '" width="' + (w - 4) + '" height="30" rx="3"/>' +
      '<rect x="' + (x + 8) + '" y="' + (top - 22) + '" width="' + (w - 16) + '" height="22" rx="2" class="f-ink"/>' +
      '<rect x="' + (x + 12) + '" y="' + (top - 18) + '" width="' + (w - 24) + '" height="14" class="f-paper"/>' +
      T(x + w / 2, top - 7, 'Ledger · 15', 'drawer-t', ' text-anchor="middle"') + '</g>';
    return s;
  }

  /* ---------- the door out ---------- */
  function door(x, y, w, floor) {
    return '<a class="hit door" href="../index.html" aria-label="The door: back to all demos">' +
      '<rect class="hl" x="' + (x - 12) + '" y="' + (y - 12) + '" width="' + (w + 24) + '" height="' + (floor - y + 16) + '" rx="6"/>' +
      '<rect x="' + (x - 8) + '" y="' + (y - 8) + '" width="' + (w + 16) + '" height="' + (floor - y + 8) + '" class="f-ink"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + (floor - y) + '" class="f-door"/>' +
      '<rect x="' + (x + 14) + '" y="' + (y + 16) + '" width="' + (w - 28) + '" height="' + 120 + '" class="f-glass"/>' +
      '<path d="M' + (x + 22) + ' ' + (y + 40) + ' l18 -16 M' + (x + 22) + ' ' + (y + 54) + ' l30 -26" class="ln-glint"/>' +
      T(x + w / 2, y + 62, 'All', 'sign sm on-glass', ' text-anchor="middle"') + T(x + w / 2, y + 80, 'demos', 'sign sm on-glass', ' text-anchor="middle"') +
      '<rect x="' + (x + 14) + '" y="' + (y + 156) + '" width="' + (w - 28) + '" height="' + (floor - y - 180) + '" class="f-door ln-only"/>' +
      '<rect x="' + (x + w - 18) + '" y="' + (y + 146) + '" width="10" height="4" rx="2" class="f-ink"/>' +
      '</a>';
  }

  /* ---------- Vesper's glazed office ---------- */
  function keyCabinet(x, y, w) {
    var acc = (B.agent('vesper').access || []);
    var dh = 30, h = acc.length * dh + 14;
    var pw = Math.max(w, 156);
    var s = '<rect x="' + x + '" y="' + (y - 30) + '" width="' + pw + '" height="22" class="f-ink"/>' +
      '<rect x="' + (x + 3) + '" y="' + (y - 27) + '" width="' + (pw - 6) + '" height="16" class="f-paper"/>' +
      T(x + pw / 2, y - 15, 'Raghav’s accounts', 'sign tiny on-paper', ' text-anchor="middle"') +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="f-wood"/>';
    acc.forEach(function (name, i) {
      var dy = y + 7 + i * dh;
      s += '<rect x="' + (x + 7) + '" y="' + dy + '" width="' + (w - 14) + '" height="' + (dh - 4) + '" class="f-paper"/>' +
        T(x + 14, dy + 17, name, 'drawer-t') +
        '<circle cx="' + (x + w - 22) + '" cy="' + (dy + 12) + '" r="2.4" class="f-ink"/>' +
        '<g transform="translate(' + (x + w - 22) + ' ' + (dy + 12) + ') rotate(' + (i === 1 ? 12 : -6) + ')">' +
        '<path d="M0 0 V10 M0 6 h3 M0 9 h3" class="ln"/><circle cx="0" cy="13.5" r="3.5" class="f-paper"/></g>';
    });
    return s;
  }
  function office(o) {
    /* o: x, y, w, h, floorY (inside floor line), deskCx, deskFloor, s, cab {x,y,w}, transom */
    var v = agentNow('vesper');
    var x = o.x, y = o.y, w = o.w, h = o.h;
    var tr = o.transom;
    var s = '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="' + (w + 12) + '" height="' + (h + 6) + '" class="f-ink"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + (o.floorY - y) + '" class="f-paper ns"/>' +
      '<rect x="' + x + '" y="' + o.floorY + '" width="' + w + '" height="' + (y + h - o.floorY) + '" class="f-rug ns"/>' +
      '<path d="M' + x + ' ' + o.floorY + ' H' + (x + w) + '" class="ln"/>';
    for (var px = x + 34; px < x + w - 10; px += 46) s += '<path d="M' + px + ' ' + (y + tr + 8) + ' V' + o.floorY + '" class="ln-panel"/>';
    /* transom glass with the name on it */
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + tr + '" class="f-glass2 ns"/>' +
      '<path d="M' + x + ' ' + (y + tr) + ' H' + (x + w) + '" class="ln-frame"/>' +
      T(x + 16, y + tr * 0.5 + 4, 'Vesper', 'sign big on-paper') +
      T(x + 16, y + tr * 0.5 + 24, o.sub || 'Takes work from Raghav, by name only', 'sign xs on-paper') +
      '<path d="M' + (x + w - 52) + ' ' + (y + 12) + ' l20 -0 M' + (x + w - 60) + ' ' + (y + 22) + ' l34 0" class="ln-glint2"/>';
    s += keyCabinet(o.cab.x, o.cab.y, o.cab.w);
    if (o.win) {
      var wx = o.win.x, wy = o.win.y, ww = o.win.w, wh = o.win.h, bl = '';
      for (var by = wy + 12; by < wy + wh * 0.62; by += 9) bl += '<path d="M' + (wx + 3) + ' ' + by + ' H' + (wx + ww - 3) + '" class="ln-blind"/>';
      s += '<rect x="' + (wx - 5) + '" y="' + (wy - 5) + '" width="' + (ww + 10) + '" height="' + (wh + 10) + '" class="f-ink"/>' +
        '<rect x="' + wx + '" y="' + wy + '" width="' + ww + '" height="' + wh + '" class="f-sky"/>' +
        '<path d="M' + (wx + 6) + ' ' + (wy + wh) + ' L' + (wx + 6) + ' ' + (wy + wh - 26) + ' L' + (wx + 30) + ' ' + (wy + wh - 26) + ' L' + (wx + 30) + ' ' + (wy + wh - 44) + ' L' + (wx + 52) + ' ' + (wy + wh - 44) + ' L' + (wx + 52) + ' ' + (wy + wh - 18) + ' L' + (wx + 76) + ' ' + (wy + wh - 18) + ' L' + (wx + 76) + ' ' + (wy + wh - 36) + ' L' + (wx + 100) + ' ' + (wy + wh - 36) + ' L' + (wx + 100) + ' ' + (wy + wh - 22) + ' L' + (wx + ww) + ' ' + (wy + wh - 22) + ' L' + (wx + ww) + ' ' + (wy + wh) + ' Z" class="f-town ns"/>' +
        '<rect x="' + wx + '" y="' + wy + '" width="' + ww + '" height="' + (wh * 0.62) + '" class="f-paper ns"/>' + bl +
        '<path d="M' + (wx + ww / 2) + ' ' + wy + ' V' + (wy + wh) + '" class="ln"/>' +
        '<path d="M' + (wx + ww - 18) + ' ' + (wy + wh * 0.62) + ' v22" class="ln"/>' +
        '<rect x="' + (wx - 10) + '" y="' + (wy + wh + 4) + '" width="' + (ww + 20) + '" height="7" class="f-desk"/>';
    }
    /* glazing: two glints and a slim bar, so it reads as glass */
    s += '<path d="M' + (x + w - 14) + ' ' + (y + tr + 26) + ' l-26 26 M' + (x + w - 14) + ' ' + (y + tr + 44) + ' l-16 16" class="ln-glint2"/>';
    s += '<g class="vesper-desk">' + placeDesk(v, o.deskCx, o.deskFloor, o.s, { w: 168, labelGap: o.labelGap || 46 }) + '</g>';
    return '<g class="office">' + s + '</g>';
  }

  function workersAt(list) { return list.map(function (id) { return agentNow(id); }); }

  /* ================================================================== wide room (laptop, 1440 x 840) */
  function wideH() {
    var vw = window.innerWidth || 1440, vh = (window.innerHeight || 900) - 52;
    return Math.max(840, Math.round(1440 * vh / vw));
  }
  function wideScene() {
    var W = 1440, H = wideH(), FL = 500, FR = 770;
    var s = '<svg class="room" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="The office, seen from the side">';
    /* wall, dado, floor */
    s += '<rect x="0" y="0" width="' + W + '" height="' + FL + '" class="f-wall ns"/>' +
      '<rect x="0" y="410" width="' + W + '" height="' + (FL - 410) + '" class="f-wall-lo ns"/>' +
      '<path d="M0 410 H' + W + '" class="ln-rail"/>' +
      '<rect x="0" y="0" width="' + W + '" height="16" class="f-ink ns"/>' +
      '<rect x="0" y="' + FL + '" width="' + W + '" height="' + (H - FL) + '" class="f-floor ns"/>' +
      '<rect x="0" y="' + (FL - 8) + '" width="' + W + '" height="8" class="f-ink ns"/>';


    /* wall furniture */
    /* wall furniture is drawn after the desks so the keyboard meets the agents first */
    var wall = noticeboard(398, 66, 172, 100, 2, 12) + wallClock(846, 150, 44) +
      pigeonholes(912, 66, 104, 72) + hatch(1180, 98, 112, 120);

    /* Vesper, apart from the bank */
    s += office({ x: 22, y: 36, w: 340, h: H - 64, floorY: 600, transom: 92,
      deskCx: 214, deskFloor: 726, s: 1.0, cab: { x: 46, y: 196, w: 140 }, labelGap: 52, win: { x: 214, y: 168, w: 124, h: 150 } });

    /* the bank: 001 to 004 at the back, 005 to 007 in front */
    var back = workersAt(['001', '002', '003', '004']);
    back.forEach(function (a, i) { s += placeDesk(a, 486 + i * 200, FL, 0.88); });
    var front = workersAt(['005', '006', '007']);
    front.forEach(function (a, i) { s += placeDesk(a, 560 + i * 232, FR, 1); });

    s += wall;
    s += inTray(1318, FR, 104);
    s += cabinet(1170, FR, 124);
    s += door(1322, 150, 100, FL);
    s += '</svg>';
    return s;
  }

  /* ================================================================== tall room (phone, 390 wide) */
  function tallScene() {
    var W = 390;
    var s = '';
    var y = 0;
    /* Vesper's office at the top */
    s += '<rect x="0" y="0" width="' + W + '" height="400" class="f-wall ns"/>';
    s += office({ x: 12, y: 14, w: 366, h: 372, floorY: 262, transom: 68, sub: 'Takes work from Raghav, by name only',
      deskCx: 236, deskFloor: 312, s: 0.8, cab: { x: 26, y: 118, w: 128 }, labelGap: 60, labelW: true });
    y = 400;
    /* the wall: clock and pigeonholes, then the noticeboard */
    var WALL = 520;
    s += '<rect x="0" y="' + y + '" width="' + W + '" height="' + WALL + '" class="f-wall ns"/>';
    s += wallClock(68, y + 92, 44);
    s += pigeonholes(138, y + 40, 104, 64);
    s += noticeboard(18, y + 256, 166, 100, 2, 10);
    y += WALL;
    s += '<rect x="0" y="' + y + '" width="' + W + '" height="12" class="f-ink ns"/>';
    y += 12;
    var rows = [['001', '002'], ['003', '004'], ['005', '006'], ['007', null]];
    var RH = 236;
    s += '<rect x="0" y="' + y + '" width="' + W + '" height="' + (rows.length * RH + 74) + '" class="f-floor ns"/>';
    rows.forEach(function (r, i) {
      var fl = y + 184 + i * RH + (r[1] ? 0 : 44);   /* the cabinet in the last row is taller than a desk */
      s += '<path d="M0 ' + (fl + 1) + ' H' + W + '" class="ln-floor"/>';
      s += placeDesk(agentNow(r[0]), 96, fl, 0.76, { labelGap: 50 });
      if (r[1]) s += placeDesk(agentNow(r[1]), 291, fl, 0.76, { labelGap: 50 });
      else s += cabinet(240, fl, 124);
    });
    var H = y + rows.length * RH + 74;
    return '<svg class="room" viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="The office, from the top of the room down">' + s + '</svg>';
  }

  /* ================================================================== painting and the dock */
  function paint() {
    var focusKey = document.activeElement && document.activeElement.closest && document.activeElement.closest('.hit');
    var key = focusKey ? (focusKey.getAttribute('data-agent') || focusKey.getAttribute('data-go')) : null;
    $('#wide').innerHTML = wideScene();
    $('#tall').innerHTML = tallScene();
    paintDock();
    markHighlight();
    if (key) {
      var again = $$('.scene .hit').filter(function (g) {
        return g.offsetParent !== null || g.getBoundingClientRect().width;
      }).filter(function (g) { return (g.getAttribute('data-agent') || g.getAttribute('data-go')) === key; })[0];
      if (again) again.focus({ preventScroll: true });
    }
  }
  function paintDock() {
    var n = openNeeds().length;
    $('#dock-tray').innerHTML =
      '<svg viewBox="0 0 44 32" aria-hidden="true" class="dock-art"><path d="M4 10 L8 28 H36 L40 10" class="wire"/>' +
      (n ? '<path d="M9 16 H35 V20 H9 Z M10 11 H34 V15 H10 Z" class="f-sig"/>' : '') + '<path d="M6 19 H38" class="wire thin"/></svg>' +
      '<span class="dock-l"><span class="dock-k">For you</span><span class="dock-n' + (n ? ' sig' : '') + '">' + (n ? n + (n === 1 ? ' slip' : ' slips') : 'None') + '</span></span>';
    $('#dock-tray').setAttribute('aria-label', 'Your tray: ' + (n ? n + (n === 1 ? ' thing needs you' : ' things need you') : 'nothing needs you'));
    $('#dock-hatch').innerHTML =
      '<svg viewBox="0 0 44 32" aria-hidden="true" class="dock-art"><rect x="6" y="4" width="32" height="20" class="f-hole"/><rect x="6" y="4" width="32" height="9" class="f-wood"/>' +
      '<rect x="2" y="24" width="40" height="5" class="f-desk"/><path d="M12 24 l3 -4 h14 l-2 4 Z" class="f-paper"/></svg>' +
      '<span class="dock-l"><span class="dock-k">The hatch</span><span class="dock-n">Give work</span></span>';
  }

  /* ================================================================== the hover / pinned card */
  var card = $('#card');
  var cardFor = null, cardPinned = false;
  function cardHTML(a, pinned) {
    var t = a.taskId ? taskNow(a.taskId) : null;
    var rows = [];
    if (a.state === 'working' || a.state === 'waiting') rows.push(['Since', clock(a.since) + ', ' + minsAgo(a.since)]);
    if (t) rows.push(['Task', t.id + ' · ' + t.title]);
    if (a.state === 'asleep') rows.push(['Wakes', clock(a.nextWake) + ', ' + until(a.nextWake)]);
    rows.push(['Checked in', a.lastCheckIn ? clock(a.lastCheckIn) + ', ' + ago(a.lastCheckIn) : 'Never']);
    if (a.kind === 'principal') rows.push(['Holds', a.access.join(', ')]);
    var h = '<p class="card-kicker"><span class="card-who">' + esc(agentName(a.id)) + '</span> <span class="card-st st-' + a.state + '">' + esc(ASTATE[a.state]) + '</span></p>' +
      '<p class="card-now">' + esc(a.now) + '</p>' +
      '<dl class="card-dl">' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>';
    if (a.kind === 'principal') h += '<p class="card-note">' + esc(a.note) + '</p>';
    if (pinned) {
      h += '<div class="card-acts">' +
        (t ? '<a class="btn" href="#task=' + t.id + '">Open the task</a>' : '') +
        '<a class="btn' + (t ? ' btn-quiet' : '') + '" href="#file=' + a.id + '">Open this agent</a>' +
        '<button type="button" class="btn-x" data-close>Close</button></div>';
    } else {
      h += '<p class="card-hint">Click the desk to keep this open.</p>';
    }
    return h;
  }
  function deskEl(id) {
    var root = narrow.matches ? $('#tall') : $('#wide');
    return root.querySelector('.desk[data-agent="' + id + '"]');
  }
  function showCard(id, pinned) {
    var a = agentNow(id);
    if (!a) return;
    cardFor = id; cardPinned = !!pinned;
    card.innerHTML = cardHTML(a, pinned);
    card.className = 'card' + (pinned ? ' pinned' : '') + (id === 'vesper' ? ' card-v' : '');
    card.setAttribute('role', pinned ? 'dialog' : 'tooltip');
    card.setAttribute('aria-label', agentName(id) + ': what it is doing');
    card.hidden = false;
    placeCard(id);
    markHighlight();
  }
  function placeCard(id) {
    var el = deskEl(id);
    if (!el || card.hidden) return;
    var box = el.querySelector('.hitbox').getBoundingClientRect();
    var host = $('#office').getBoundingClientRect();
    var room = el.ownerSVGElement.getBoundingClientRect();
    var k = room.width / 1440;
    var cw = card.offsetWidth;
    /* hung on the wall, above the desks: the card covers wall furniture, never another desk.
       Workers' cards sit over the wall above their own desk; Vesper's beside its glass office. */
    var mid = (box.left + box.right) / 2 - host.left;
    var left, top;
    if (id === 'vesper') {   /* inside its own glass room, over the transom, above its desk */
      left = room.left - host.left + 192 * k - cw / 2;
      top = room.top - host.top + 44 * k;
    } else {
      left = Math.max(room.left - host.left + 376 * k, Math.min(mid - cw / 2, room.right - host.left - cw - 150 * k));
      top = room.top - host.top + 22 * k;
    }
    card.style.left = left + 'px';
    card.style.top = top + 'px';
    card.style.setProperty('--nx', Math.max(18, Math.min(cw - 18, mid - left)) + 'px');
  }
  function hideCard() {
    card.hidden = true; cardFor = null; cardPinned = false; markHighlight();
  }
  var highlighted = null;
  function markHighlight() {
    $$('.scene .desk').forEach(function (g) {
      g.classList.toggle('is-on', g.getAttribute('data-agent') === (cardFor || highlighted));
    });
  }

  /* ================================================================== paper objects (the sheets) */
  var layer = $('#layer'), paper = $('#paper');
  var lastInvoker = null;
  function sheet(kind, title, body, opts) {
    opts = opts || {};
    paper.className = 'paper paper-' + (opts.cls || 'plain');
    paper.innerHTML =
      '<div class="paper-head"><span class="paper-kind">' + esc(kind) + '</span>' +
      '<button type="button" class="btn-x" data-close>Close</button></div>' +
      '<h2 id="paper-title" class="paper-title" tabindex="-1">' + esc(title) + '</h2>' + body;
    layer.hidden = false;
    document.body.classList.add('has-sheet');
    paper.scrollTop = 0;
    if (!opts.keep) requestAnimationFrame(function () { var h = $('#paper-title'); if (h) h.focus({ preventScroll: true }); });
  }
  function closeSheet() {
    layer.hidden = true;
    document.body.classList.remove('has-sheet');
    paper.innerHTML = '';
  }

  function dl(rows) {
    return '<dl class="facts">' + rows.filter(function (r) { return r && r[1] != null && r[1] !== ''; }).map(function (r) {
      return '<div class="fact' + (r[2] ? ' ' + r[2] : '') + '"><dt>' + esc(r[0]) + '</dt><dd>' + (r[3] ? r[1] : esc(r[1])) + '</dd></div>';
    }).join('') + '</dl>';
  }
  function taskLink(t) { return '<a class="tlink" href="#task=' + t.id + '"><span class="tid">' + t.id + '</span> ' + esc(t.title) + '</a>'; }
  function taskSentence(t) {
    if (t.answer) return t.progress;
    switch (t.state) {
      case 'queued': return 'In the pigeonholes since ' + clock(t.created) + '. ' + t.progress;
      case 'working': return (t.leaseUntil ? agentName(t.agent) + ' has it, held until ' + clock(t.leaseUntil) + ' (' + until(t.leaseUntil) + '). Attempt ' + t.attempt + '.' : agentName(t.agent) + ' has it again.') + ' ' + t.progress;
      case 'waiting': return agentName(t.agent) + ' stopped to ask you something. ' + t.progress;
      case 'done': return 'Done by ' + agentName(t.agent) + ' at ' + clock(t.finished) + '. ' + t.progress;
      case 'retrying': return 'Attempt ' + t.attempt + ' of 3 failed (last tried by ' + t.lastAgent + '). Next try at ' + clock(t.retryAt) + ', ' + until(t.retryAt) + '.';
      case 'gave_up': return 'Gave up after three attempts. Last tried by ' + t.lastAgent + '.';
      case 'refused': return 'Finished by ' + agentName(t.agent) + ' at ' + clock(t.finished) + ', then refused by the research notebook.';
      case 'confirm': return 'Typed by you at ' + clock(t.created) + '. It will not start until you confirm the reading.';
    }
    return t.progress;
  }

  /* ---- the ledger: every task by state ---- */
  function openLedger(focus) {
    var all = tasksNow();
    var pages = TORDER.filter(function (st) { return st !== 'dropped' || all.some(function (t) { return t.state === st; }); });
    var body = '<p class="lede">' + all.length + ' tasks on the board now, by where they stand. Open any line for its folder.</p>';
    body += '<nav class="ledger-tabs" aria-label="Pages of the ledger">' + pages.map(function (st) {
      var n = all.filter(function (t) { return t.state === st; }).length;
      return '<a href="#ledger=' + st + '" class="' + (focus === st ? 'on' : '') + '">' + esc(TSTATE[st]) + ' <span>' + n + '</span></a>';
    }).join('') + '</nav>';
    pages.forEach(function (st) {
      var list = all.filter(function (t) { return t.state === st; });
      body += '<section class="ledger-page" id="lp-' + st + '"><h3 class="rule-h">' + esc(TSTATE[st]) + ' <span class="n">' + list.length + '</span></h3>';
      if (!list.length) body += '<p class="quiet">Nothing here now.</p>';
      body += '<ol class="ledger-list">' + list.map(function (t) {
        return '<li>' + taskLink(t) + '<p class="ledger-line">' + esc(ledgerLine(t)) + '</p></li>';
      }).join('') + '</ol></section>';
    });
    sheet('The ledger', 'Every task, by state', body, { cls: 'ledger' });
    if (focus) {
      var el = $('#lp-' + focus);
      if (el) requestAnimationFrame(function () { el.scrollIntoView({ block: 'start' }); });
    }
  }
  function ledgerLine(t) {
    if (t.answer) return 'You chose “' + t.answer + '”. ' + t.progress;
    switch (t.state) {
      case 'queued': return 'Waiting since ' + clock(t.created) + '. From ' + t.from + '.';
      case 'working': return t.leaseUntil ? agentName(t.agent) + ', held until ' + clock(t.leaseUntil) + '. ' + t.progress : agentName(t.agent) + '. ' + t.progress;
      case 'waiting': return agentName(t.agent) + ' asked you. ' + t.progress;
      case 'done': return agentName(t.agent) + ', finished ' + clock(t.finished) + '. ' + resultGist(t);
      case 'retrying': return 'Attempt 2 of 3 failed. Next try at ' + clock(t.retryAt) + '.';
      case 'gave_up': return 'Three attempts, by 002, 003 and 005. In your tray.';
      case 'refused': return 'Headcount must be a number. In your tray.';
      case 'confirm': return 'Typed at ' + clock(t.created) + '. In your tray.';
    }
    return t.progress;
  }
  function resultGist(t) {
    if (!t.result) return t.progress;
    if (t.result.kind === 'report') return t.result.title + '.';
    return t.result.fields.length + ' fields, ' + t.result.facts.length + ' sourced facts.';
  }

  /* ---- a task's folder ---- */
  function openTask(id) {
    var t = taskNow(id);
    if (!t) return notFound('task', id);
    var d = B.detail.taskId === id ? B.detail : (B.detailFailed.taskId === id ? B.detailFailed : null);
    var lede = taskSentence(t);
    var body = '<p class="state-line"><span class="stamp-h st-' + t.state + '">' + esc(TSTATE[t.state]) + '</span></p>' +
      '<p class="lede">' + esc(lede) + '</p>';
    var n = B.needsMe.filter(function (x) { return x.taskId === id; })[0];
    if (n && !answered[n.id]) body += '<p class="callout"><a href="#needs">This is in your tray: ' + esc(n.title) + '</a></p>';
    if (n && answered[n.id]) body += '<p class="callout quietc">You answered “' + esc(answered[n.id]) + '” in <a href="#needs">your tray</a>, where you can undo it.</p>';
    body += dl([
      ['For', t['for'] === 'vesper' ? 'Vesper only' : 'Any worker, 001 to 007'],
      ['Who', t.state === 'queued' || t.state === 'dropped' ? (t.lastAgent || t.agent ? 'Nobody now. Last: ' + agentName(t.lastAgent || t.agent) : 'Nobody yet') :
        t.agent ? agentName(t.agent) : (t.lastAgent ? 'Nobody now. Last: ' + t.lastAgent : 'Nobody yet')],
      ['From', t.from],
      ['Created', clock(t.created) + ', ' + ago(t.created)],
      t.leaseUntil ? ['Held until', clock(t.leaseUntil) + ', ' + until(t.leaseUntil)] : null,
      t.finished ? [t.answer ? 'Sent' : 'Finished', clock(t.finished)] : null,
      t.retryAt && t.state === 'retrying' ? ['Next try', clock(t.retryAt) + ', ' + until(t.retryAt)] : null,
      ['Attempt', t.attempt ? t.attempt + ' of 3' : 'Not started'],
      d ? ['Delivered to', d.delivery] : null
    ]);
    if (d) {
      body += '<h3 class="rule-h">Instructions</h3><p class="instr">' + esc(d.instructions) + '</p>';
      body += '<h3 class="rule-h">Where it came from</h3><p>' + esc(d.origin.item) + (d.origin.watch ? ', found by watch <a href="#watch=' + d.origin.watch + '">' + d.origin.watch + '</a>' : '') + '.' +
        (d.origin.url ? '<br><span class="src">' + esc(d.origin.url) + '</span>' : '') + '</p>';
      var events = d.timeline.slice();
      if (t.answer) events.push({ at: B.now, who: 'You', what: 'Answered', text: '“' + t.answer + '”. ' + t.progress });
      body += '<h3 class="rule-h">Timeline</h3><ol class="timeline">' + events.map(function (e) {
        var bad = e.what === 'Failed' || e.what === 'Gave up';
        return '<li class="' + (bad ? 'bad' : '') + '"><span class="tl-at">' + clock(e.at) + '</span><span class="tl-who">' + esc(e.who) + '</span>' +
          '<span class="tl-what">' + esc(e.what) + '</span><span class="tl-text">' + esc(e.text.replace('Moved to Needs me.', 'Moved to your tray.')) + '</span></li>';
      }).join('') + '</ol>';
    } else {
      if (lede.indexOf(t.progress) < 0) body += '<h3 class="rule-h">Where it stands</h3><p>' + esc(t.progress) + '</p>';
      body += '<p class="quiet small">The real board keeps a timeline for every task; this mock-up has one only for T-0416 and T-0409.</p>';
    }
    if (id === 'T-0412') body += '<h3 class="rule-h">The draft reply</h3>' + draftHTML(t);
    if (id === 'T-0423') body += '<h3 class="rule-h">What the board understood</h3>' + readingDL() +
      '<div class="unsure"><p class="unsure-h">Not sure about</p><p>' + esc(B.compose.understood.unsure) + '</p></div>' +
      '<p class="quiet small">You typed: “' + esc(B.compose.typed) + '”</p>';
    if (t.error) body += '<h3 class="rule-h">' + (t.answer ? 'What went wrong before your answer' : 'What went wrong') + '</h3><p class="err">' + esc(t.error) + '</p>';
    if (t.result) body += resultHTML(t);
    sheet('Folder · ' + t.id, t.title, body, { cls: 'folder' });
  }
  function resultHTML(t) {
    var r = t.result, h = '<h3 class="rule-h">Result</h3>';
    if (r.kind === 'report') {
      h += '<div class="report"><p class="report-t">' + esc(r.title) + '</p>' + r.paragraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
        (r.sources.length ? '<p class="src">Sources: ' + r.sources.map(esc).join(', ') + '</p>' : '') + '</div>';
      return h;
    }
    h += '<table class="rtable"><tbody>' + r.fields.map(function (f) {
      return '<tr class="' + (f.problem ? 'problem' : '') + '"><th scope="row">' + esc(f.label) + '</th><td>' + esc(f.value) +
        (f.problem ? '<span class="problem-note">Refused here: the notebook wants a number.</span>' : '') +
        (f.note ? '<span class="problem-note">' + esc(f.note) + '</span>' : '') + '</td></tr>';
    }).join('') + '</tbody></table>';
    h += '<h3 class="rule-h">Facts, with what the page says</h3><ul class="quotes">' + r.facts.map(function (f) {
      return '<li><p class="claim">' + esc(f.claim) + '</p><blockquote>' + esc(f.quote) + '</blockquote><p class="src">' + esc(f.source) + '</p></li>';
    }).join('') + '</ul>';
    return h;
  }

  /* ---- an agent's file ---- */
  function openAgentFile(id) {
    var a = agentNow(id);
    if (!a) return notFound('agent', id);
    var body = '<p class="state-line"><span class="stamp-h st-' + a.state + '">' + esc(ASTATE[a.state]) + '</span></p>' +
      '<p class="lede">' + esc(a.now) + '</p>';
    if (a.kind === 'principal') {
      body += '<div class="vnote"><p><strong>Vesper is not one of the workers.</strong> ' + esc(a.note) + '</p>' +
        '<p>It holds three of your accounts, kept in its own cabinet: ' + a.access.map(function (x) { return '<span class="keytag">' + esc(x) + '</span>'; }).join(' ') + '</p></div>';
    } else {
      body += '<p class="quiet">One of seven identical workers. Takes any job from the open queue that does not need your accounts.</p>';
    }
    var t = a.taskId ? taskNow(a.taskId) : null;
    body += dl([
      ['Task', t ? taskLink(t) : 'None', '', true],
      (a.state === 'working' || a.state === 'waiting') ? ['Since', clock(a.since) + ', ' + minsAgo(a.since)] : null,
      ['Last check-in', a.lastCheckIn ? clock(a.lastCheckIn) + ', ' + ago(a.lastCheckIn) : 'Never'],
      a.nextWake ? ['Next wake', clock(a.nextWake) + ', ' + until(a.nextWake)] : null,
      ['Finished today', a.doneToday ? a.doneToday + ' tasks, counting those that have since left the board' : 'None']
    ]);
    var touched = B.tasks.filter(function (x) { return (x.agent === id || x.lastAgent === id) && x.id !== a.taskId; });
    if (touched.length) body += '<h3 class="rule-h">Its other tasks still on the board</h3><ul class="plain">' + touched.map(function (x) { return '<li>' + taskLink(taskNow(x.id)) + ' <span class="quiet">' + esc(TSTATE[taskNow(x.id).state]) + '</span></li>'; }).join('') + '</ul>';
    var ev = B.events.filter(function (e) { return e.who.toLowerCase() === agentName(id).toLowerCase(); });
    if (ev.length) body += '<h3 class="rule-h">Recent</h3><ol class="daybook">' + ev.map(evLine).join('') + '</ol>';
    if (id === '007') body += '<p class="callout quietc">007 has a computer set up but has never checked in. Nothing will be given to it until it does.</p>';
    sheet(a.kind === 'principal' ? 'Personal file' : 'Agent file', agentName(id), body, { cls: 'file' });
  }
  function eventsNow() {
    return answerOrder.map(function (id) {
      var n = B.needsMe.filter(function (x) { return x.id === id; })[0];
      return { at: B.now, who: 'You', text: 'answered “' + n.title + '”: ' + answered[id] + '.' };
    }).concat(B.events);
  }
  function evLine(e) { return '<li><span class="tl-at">' + clock(e.at) + '</span><span><strong>' + esc(e.who) + '</strong> ' + esc(e.text) + '</span></li>'; }

  /* ---- a watch card ---- */
  function openWatch(id) {
    var w = watchNow(id);
    if (!w) return notFound('watch', id);
    var body = '';
    if (w.health === 'late') body += '<div class="warn"><p class="warn-h">Unclaimed for 4 h 32 min</p><p>' + esc(w.warning) + '</p></div>';
    if (w.health === 'paused') body += '<p class="callout"><a href="#needs">Not started. It waits for you to confirm it: it is in your tray.</a></p>';
    if (id === 'W-04' && answered['N-5']) body += '<p class="callout quietc">You chose “' + esc(answered['N-5']) + '” in <a href="#needs">your tray</a>, where you can undo it.</p>';
    body += dl([
      ['Watches', w.what],
      ['Where', w.target],
      ['How often', 'Every ' + w.every],
      ['Last run', w.lastRun ? clock(w.lastRun) + (B.day(w.lastRun) === 'today' ? ', ' + ago(w.lastRun) : ' ' + B.day(w.lastRun)) : 'Never'],
      ['Next run', w.nextRun ? clock(w.nextRun) + ' ' + B.day(w.nextRun) + (w.lastRun ? '' : ', the first run') : (w.health === 'late' ? 'Overdue: the 10:00, 12:00 and 14:00 runs are all waiting' : 'Not scheduled')],
      ['Last found', w.lastFound],
      ['Then', w.then],
      ['Today', w.today.runs + (w.today.runs === 1 ? ' run, ' : ' runs, ') + w.today.found + ' found']
    ]);
    sheet('Watch card · ' + w.id, w.name, body, { cls: 'watch' });
  }

  /* ---- the slips: what needs him ---- */
  var KIND = { question: 'Question', gave_up: 'Gave up', refused: 'Refused', confirm: 'Confirm', late: 'Late' };
  function openNeedsSheet(opts) {
    var open = openNeeds();
    var body = '';
    if (!open.length) {
      body += '<div class="empty"><svg viewBox="0 0 120 60" aria-hidden="true"><path d="M10 14 L20 50 H100 L110 14" class="wire"/><path d="M15 32 H105" class="wire thin"/></svg>' +
        '<p class="empty-h">The tray is empty.</p><p>Nothing needs you. When an agent asks you something, a task gives up, or a result is refused, a slip lands here and the desk that sent it holds it up.</p></div>';
    } else {
      body += '<p class="lede">' + open.length + ' ' + (open.length === 1 ? 'slip needs' : 'slips need') + ' you. Pick an answer on each; you can undo it.</p>';
      body += '<ul class="slips">' + open.map(function (n) {
        return '<li class="slip k-' + n.kind + '"><p class="slip-meta"><span class="slip-kind">' + esc(KIND[n.kind]) + '</span> from ' + esc(n.from) + ', ' + ago(n.since) +
          ' · <a href="#task=' + n.taskId + '">' + n.taskId + '</a></p>' +
          '<h3 class="slip-t">' + esc(n.title) + '</h3><p class="slip-b">' + esc(n.body) + '</p>' +
          (n.id === 'N-2' && draftOpen ? '<div class="slip-draft" id="draft-N-2">' + draftHTML(null) + '</div>' : '') +
          '<div class="slip-opts" role="group" aria-label="Answers">' + n.options.map(function (o) {
            if (o === 'Show me the draft') return '<button type="button" class="opt opt-aside" data-draft aria-expanded="' + draftOpen + '" aria-controls="draft-N-2">' + (draftOpen ? 'Hide the draft' : 'Show me the draft') + '</button>';
            if (n.id === 'N-5' && o === 'Edit') return '<button type="button" class="opt opt-aside" data-edit>Edit</button>';
            return '<button type="button" class="opt" data-answer="' + n.id + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>';
          }).join('') + '</div></li>';
      }).join('') + '</ul>';
    }
    if (answerOrder.length) {
      body += '<h3 class="rule-h">Answered just now <span class="n">' + answerOrder.length + '</span></h3><ul class="done-slips">' +
        answerOrder.map(function (id) {
          var n = B.needsMe.filter(function (x) { return x.id === id; })[0];
          return '<li><span><span class="quiet">' + esc(n.title) + '</span><br>You chose “' + esc(answered[id]) + '”.</span>' +
            '<button type="button" class="btn-x" data-undo="' + id + '">Undo</button></li>';
        }).join('') + '</ul>';
    }
    sheet('Your tray', open.length ? 'For you · ' + open.length : 'For you · none', body, { cls: 'tray', keep: opts && opts.keep });
  }
  /* an answer repaints the room and whatever sheet is open, keeping its scroll */
  function refreshSheet() {
    if (layer.hidden) return;
    var top = paper.scrollTop;
    current = null; route(true);
    paper.scrollTop = top;
  }
  function answer(id, opt) {
    answered[id] = opt;
    answerOrder = [id].concat(answerOrder.filter(function (x) { return x !== id; }));
    if (id === 'N-2') draftOpen = false;
    paint();
    refreshSheet();
    var left = openNeeds().length;
    say('Answered: ' + opt + '. ' + (left ? left + ' left in your tray.' : 'Your tray is empty.'));
  }
  function undo(id) {
    delete answered[id];
    answerOrder = answerOrder.filter(function (x) { return x !== id; });
    paint();
    if (id === 'N-5' && compose.stage === 'done' && current === 'compose') compose.stage = 'read';
    refreshSheet();
    say('Undone. ' + openNeeds().length + ' in your tray.');
  }

  /* ---- the work order (give work) ---- */
  function openCompose(fromLink) {
    if (fromLink) { compose.text = B.compose.typed; compose.stage = 'read'; compose.error = ''; }
    renderCompose();
  }
  function renderCompose() {
    var c = B.compose, u = c.understood, body = '';
    if (compose.stage === 'done') {
      body = '<div class="sent"><p class="empty-h">Confirmed.</p><p>The board has your job as a ' + esc(u.type.toLowerCase()) + ', “' + esc(u.name) + '”. ' +
        'Any worker from 001 to 007 can take it. It runs every 6 hours, starting at 18:00. Its card on the noticeboard now says so, and the slip asking you to confirm it has left your tray.</p>' +
        '<p class="quiet small">Nothing was really sent: this mock-up is connected to nothing.</p>' +
        '<div class="row-acts"><button type="button" class="btn" data-compose="again">Give more work</button><button type="button" class="btn btn-quiet" data-close>Back to the office</button>' +
        '<button type="button" class="btn-x" data-undo="N-5">Undo</button></div></div>';
      sheet('Work order', 'Given', body, { cls: 'order' });
      return;
    }
    var reading = compose.stage === 'read';
    var n5 = answered['N-5'];
    if (compose.fromSlip && !reading && !n5) body += '<p class="callout quietc">This is the job waiting in your tray to be confirmed. Change it, then have it read back; the slip stays in your tray until you confirm or discard it.</p>';
    body += '<form class="order-form" id="order" novalidate>' +
      '<label for="order-text" class="order-l">What needs doing? Say it as you would to a person.</label>' +
      '<textarea id="order-text" rows="3" placeholder="' + esc(c.placeholder) + '"' + (reading ? ' readonly' : '') + (compose.error ? ' aria-invalid="true" aria-describedby="order-err"' : '') + '>' + esc(compose.text) + '</textarea>' +
      (compose.error ? '<p class="order-err" id="order-err">' + esc(compose.error) + '</p>' : '');
    if (!reading) {
      body += '<div class="examples"><p class="quiet small">Or start from one of these:</p>' + c.examples.map(function (e) {
        return '<button type="button" class="ex" data-example="' + esc(e) + '">' + esc(e) + '</button>';
      }).join('') + '</div>' +
        '<div class="row-acts"><button type="submit" class="btn">Read it back to me</button><button type="button" class="btn btn-quiet" data-close>Cancel</button></div>';
    }
    body += '</form>';
    if (reading) {
      var same = compose.text.trim() === c.typed;
      body += '<div class="reading" aria-live="polite"><h3 class="rule-h">What the board understood</h3>' +
        (same ? '' : '<p class="mismatch"><strong>This is not a reading of your words.</strong> This mock-up has one prepared reading, the Pinecrest watch below. It shows it whatever you type, so it will not match what you wrote.</p>') +
        readingDL() +
        '<div class="unsure"><p class="unsure-h">Not sure about</p><p>' + esc(u.unsure) + '</p></div>' +
        (same ? '<p class="quiet small">This mock-up always shows the same reading, whatever you type.</p>' : '') +
        (n5 ? '<p class="callout quietc">You already chose “' + esc(n5) + '” for this job in <a href="#needs">your tray</a>. Confirming here confirms it.</p>' : '') +
        '<div class="row-acts"><button type="button" class="btn" data-compose="confirm">Confirm</button>' +
        '<button type="button" class="btn btn-quiet" data-compose="edit">Edit</button>' +
        '<button type="button" class="btn btn-quiet" data-compose="cancel">Cancel</button></div></div>';
    }
    sheet('Work order', reading ? 'Check the reading' : 'Give work', body, { cls: 'order' });
    requestAnimationFrame(function () { var ta = $('#order-text'); if (!ta) return; grow(ta); if (!reading) ta.focus(); });
  }
  function grow(ta) { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 4) + 'px'; }
  function readingDL() {
    var u = B.compose.understood;
    return dl([
      ['Type', u.type], ['Name', u.name], ['Watches', u.watches], ['Looking for', u.lookingFor], ['Every', u.every],
      ['Instructions', u.instructions],
      ['Result fields', '<ul class="fieldlist">' + u.resultFields.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>', '', true],
      ['Who can take it', u.whoCanTakeIt], ['Delivered as', u.delivery]
    ]);
  }

  /* ---- the day book (the clock) ---- */
  function openDay() {
    var body = '<p class="lede">What happened on the board this afternoon, newest first. The clock stands at 14:32.</p>' +
      '<ol class="daybook">' + eventsNow().map(evLine).join('') + '</ol>';
    sheet('Day book', 'Wednesday 9 December', body, { cls: 'day' });
  }

  /* ---- read as a list: everything, as text ---- */
  function openList() {
    var body = '<p class="lede">Everything in the room, as text. ' + B.now.slice(11, 16) + ', Wednesday 9 December.</p>';
    body += '<h3 class="rule-h">Agents <span class="n">8</span></h3><ul class="plain biglist">' +
      ['vesper', '001', '002', '003', '004', '005', '006', '007'].map(function (id) {
        var a = agentNow(id);
        return '<li><a href="#file=' + id + '"><strong>' + esc(agentName(id)) + '</strong></a> · ' + esc(ASTATE[a.state]) +
          (a.kind === 'principal' ? ' · holds Mail, Calendar and Documents, takes work only from you by name' : '') + '<br>' + esc(a.now.replace(/^Asleep\. /, '')) + '</li>';
      }).join('') + '</ul>';
    var open = openNeeds();
    body += '<h3 class="rule-h">Needs you <span class="n">' + open.length + '</span></h3>' +
      (open.length ? '<ul class="plain biglist">' + open.map(function (n) { return '<li><a href="#needs">' + esc(n.title) + '</a> · from ' + esc(n.from) + '</li>'; }).join('') + '</ul>' : '<p class="quiet">Nothing.</p>');
    body += '<h3 class="rule-h">Tasks on the board <span class="n">' + B.tasks.length + '</span></h3>';
    TORDER.forEach(function (st) {
      var list = B.tasks.map(function (t) { return taskNow(t.id); }).filter(function (t) { return t.state === st; });
      if (!list.length) return;
      body += '<p class="list-sub">' + esc(TSTATE[st]) + ', ' + list.length + '</p><ul class="plain biglist">' +
        list.map(function (t) { return '<li>' + taskLink(t) + '<br><span class="quiet">' + esc(ledgerLine(t)) + '</span></li>'; }).join('') + '</ul>';
    });
    body += '<h3 class="rule-h">Standing watches <span class="n">4</span></h3><ul class="plain biglist">' + B.watches.map(function (w0) {
      var w = watchNow(w0.id);
      return '<li><a href="#watch=' + w.id + '"><span class="tid">' + w.id + '</span> ' + esc(w.name) + '</a> · every ' + esc(w.every) + '<br>' +
        '<span class="' + (w.health === 'late' ? 'sigtext' : 'quiet') + '">' + esc(w.health === 'late' ? w.warning : w.lastFound) + '</span></li>';
    }).join('') + '</ul>';
    body += '<h3 class="rule-h">Today</h3><ol class="daybook">' + eventsNow().map(evLine).join('') + '</ol>';
    body += '<p class="row-acts"><a class="btn" href="#compose">Give work</a></p>';
    sheet('Read as a list', 'The whole board', body, { cls: 'list' });
  }

  function notFound(what, id) {
    var hint = what === 'task' ? 'The tasks on the board run from T-0409 to T-0423.' :
      what === 'agent' ? 'The agents are Vesper and 001 to 007.' :
      what === 'watch' ? 'The watches are W-01 to W-04.' : 'Try the in-tray, the ledger or the hatch.';
    sheet('Note', 'Not on the board', '<p class="lede">' + esc((what ? what.charAt(0).toUpperCase() + what.slice(1) + ' ' : '') + (id || '') + ' is not on the board.') + '</p><p>' + esc(hint) + '</p>' +
      '<p class="row-acts"><a class="btn" href="#ledger">Open the ledger</a><button type="button" class="btn btn-quiet" data-close>Back to the office</button></p>', { cls: 'note' });
  }

  /* ================================================================== routing */
  var current = null;
  function route(refresh) {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    if (h === current) return;
    var prev = current;
    current = h;
    var m = /^([a-z]+)(?:=(.*))?$/.exec(h) || [];
    var k = m[1], v = m[2];
    hideCard();
    highlighted = null;
    if (!h) { closeSheet(); markHighlight(); restoreFocus(); return; }
    if (k === 'agent' && v) {
      var a = agentNow(v);
      if (!a) { notFound('agent', v); return; }
      closeSheet();
      highlighted = v;
      if (narrow.matches) {
        var el = deskEl(v);
        if (el) el.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' });
        sheet(a.kind === 'principal' ? 'At the desk' : 'At desk ' + v, agentName(v), '<div class="card-in-sheet">' + cardHTML(a, true).replace('<button type="button" class="btn-x" data-close>Close</button>', '') + '</div>', { cls: 'atdesk' });
        markHighlight();
      } else {
        showCard(v, true);
        var d = deskEl(v);
        if (d) requestAnimationFrame(function () { d.focus({ preventScroll: true }); });
      }
      return;
    }
    if (k === 'needs') return openNeedsSheet();
    if (k === 'compose') {
      if (refresh === true || internalCompose || prev === 'compose') renderCompose();
      else openCompose(true);
      internalCompose = false;
      return;
    }
    if (k === 'task' && v) { highlightTaskAgent(v); return openTask(v); }
    if (k === 'file' && v) { highlighted = v; markHighlight(); return openAgentFile(v); }
    if (k === 'watch' && v) return openWatch(v);
    if (k === 'ledger') return openLedger(v);
    if (k === 'day') return openDay();
    if (k === 'list') return openList();
    notFound(null, '“' + h + '”');
  }
  var internalCompose = false;
  function highlightTaskAgent(id) { var t = taskNow(id); if (t && t.agent) { highlighted = t.agent; markHighlight(); } }

  function go(hash) {
    if (location.hash === hash) { current = null; route(); return; }
    history.pushState({ fo: true }, '', hash);
    route();
  }
  function closeAll() {
    if (history.state && history.state.fo) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); route(); }
  }
  function restoreFocus() {
    if (lastInvoker && document.contains(lastInvoker)) { try { lastInvoker.focus({ preventScroll: true }); } catch (e) {} }
  }
  function say(t) { var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); }

  /* ================================================================== events */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var a = t.closest('a[href^="#"]');
    if (a) {
      e.preventDefault();
      var href = a.getAttribute('href');
      if (!a.closest('.paper') && !a.closest('.card')) lastInvoker = a;
      if (href === '#compose') { internalCompose = true; compose.text = ''; compose.stage = 'type'; compose.error = ''; compose.fromSlip = false; }
      go(href);
      return;
    }
    if (t.closest('[data-close]')) { e.preventDefault(); closeAll(); return; }
    var ans = t.closest('[data-answer]');
    if (ans) { answer(ans.getAttribute('data-answer'), ans.getAttribute('data-opt')); return; }
    if (t.closest('[data-draft]')) {
      draftOpen = !draftOpen;
      var top = paper.scrollTop;
      openNeedsSheet();
      paper.scrollTop = top;
      requestAnimationFrame(function () { var b = $('[data-draft]', paper); if (b) b.focus({ preventScroll: true }); });
      return;
    }
    if (t.closest('[data-edit]')) {
      compose.text = B.compose.typed; compose.stage = 'type'; compose.error = ''; compose.fromSlip = true;
      internalCompose = true; go('#compose');
      return;
    }
    var un = t.closest('[data-undo]');
    if (un) { undo(un.getAttribute('data-undo')); return; }
    var ex = t.closest('[data-example]');
    if (ex) { compose.text = ex.getAttribute('data-example'); compose.error = ''; renderCompose(); return; }
    var cb = t.closest('[data-compose]');
    if (cb) {
      var act = cb.getAttribute('data-compose');
      if (act === 'confirm') {
        compose.stage = 'done';
        answered['N-5'] = 'Confirm';
        answerOrder = ['N-5'].concat(answerOrder.filter(function (x) { return x !== 'N-5'; }));
        paint(); renderCompose(); say('Confirmed. The Pinecrest watch starts at 18:00. ' + openNeeds().length + ' in your tray.');
      }
      else if (act === 'edit') { compose.stage = 'type'; renderCompose(); }
      else if (act === 'cancel') { compose.text = ''; compose.stage = 'type'; compose.fromSlip = false; closeAll(); }
      else if (act === 'again') { compose.text = ''; compose.stage = 'type'; compose.fromSlip = false; renderCompose(); }
      return;
    }
    var hit = t.closest('.scene .hit');
    if (hit && !hit.matches('a')) { activate(hit); return; }
    if (!card.hidden && cardPinned && !t.closest('.card')) closeAll();
  });
  function activate(hit) {
    lastInvoker = hit;
    var id = hit.getAttribute('data-agent');
    if (id && cardPinned && !card.hidden && history.state && history.state.fo) {
      /* another desk while a card is pinned: move the card, do not stack history */
      history.replaceState({ fo: true }, '', '#agent=' + id); route(); return;
    }
    if (id) { go('#agent=' + id); return; }
    var g = hit.getAttribute('data-go');
    if (g === '#compose') { internalCompose = true; compose.text = ''; compose.stage = 'type'; compose.error = ''; compose.fromSlip = false; }
    if (g) go(g);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!layer.hidden || (cardPinned && !card.hidden)) { e.preventDefault(); closeAll(); return; }
      if (!card.hidden) { hideCard(); return; }
    }
    var hit = e.target.closest && e.target.closest('.scene .hit');
    if (hit && !hit.matches('a') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); activate(hit); }
    if (e.key === 'Tab' && !layer.hidden) trapTab(e);
  });
  function trapTab(e) {
    var f = $$('a[href], button:not([disabled]), textarea, [tabindex="0"]', paper).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === paper || document.activeElement === $('#paper-title'))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'order') return;
    e.preventDefault();
    var v = $('#order-text').value.trim();
    compose.text = $('#order-text').value;
    if (!v) { compose.error = 'Nothing to read yet. Type the job first: one sentence is enough.'; renderCompose(); var ta = $('#order-text'); if (ta) ta.focus(); return; }
    compose.error = ''; compose.stage = 'read'; renderCompose();
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'order-text') { compose.text = e.target.value; grow(e.target); } });

  /* hover and focus on desks show the card (laptop) */
  function hoverTarget(e) { return e.target.closest && e.target.closest('#wide .desk'); }
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch' || narrow.matches) return;
    var d = hoverTarget(e);
    if (d && !cardPinned) showCard(d.getAttribute('data-agent'), false);
  });
  document.addEventListener('pointerout', function (e) {
    if (e.pointerType === 'touch' || narrow.matches) return;
    var d = hoverTarget(e);
    if (d && !cardPinned && !(e.relatedTarget && d.contains(e.relatedTarget))) hideCard();
  });
  document.addEventListener('focusin', function (e) {
    var d = e.target.closest && e.target.closest('#wide .desk');
    if (d && !cardPinned && !narrow.matches) showCard(d.getAttribute('data-agent'), false);
  });
  document.addEventListener('focusout', function (e) {
    var d = e.target.closest && e.target.closest('#wide .desk');
    if (d && !cardPinned) hideCard();
  });
  var lastH = wideH();
  window.addEventListener('resize', function () {
    if (wideH() !== lastH) { lastH = wideH(); $('#wide').innerHTML = wideScene(); markHighlight(); }
    if (cardFor) placeCard(cardFor);
  });
  narrow.addEventListener('change', function () { current = null; route(); });
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);

  paint();
  route();
})();
