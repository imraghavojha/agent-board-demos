/* Main titles: the agent board as the opening titles of a sixties picture.
   Everything comes from window.BOARD (../shared/data.js). The clock is held at BOARD.now. */
(function () {
  'use strict';

  var B = window.BOARD;
  var NOW = Date.parse(B.now);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- small helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function at(iso) { var d = B.day(iso); return d === 'today' ? B.clock(iso) : d + ' ' + B.clock(iso); }
  function rel(iso) { return Date.parse(iso) > NOW ? B.until(iso) : B.ago(iso); }
  function when(iso) { return iso ? at(iso) + ', ' + rel(iso) : ''; }
  function left(iso) { return B.dur(Date.parse(iso) - NOW) + ' left'; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function who(id) {
    if (!id) return '';
    if (id === 'vesper') return '<span class="v">Vesper</span>';
    if (/^\d{3}$/.test(id)) return '<span class="d">' + esc(id) + '</span>';
    return esc(id);
  }
  function plainWho(id) { var a = B.agent(id); return a ? a.name : id; }
  function quote(s) { return '“' + s + '”'; }
  function find(list, fn) { for (var i = 0; i < list.length; i++) if (fn(list[i])) return list[i]; return null; }
  var live = $('#live');
  function say(msg) { live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 30); }

  /* ---------- cut-paper artwork, drawn by hand ---------- */
  var ART = {
    /* lease clock: an ink disc, the bone wedge is the part of the hold already used */
    lease: function (frac) {
      frac = Math.max(0.02, Math.min(0.98, frac));
      var a = frac * 2 * Math.PI, x = 50 + 46 * Math.sin(a), y = 50 - 46 * Math.cos(a);
      return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="f-ink" cx="50" cy="50" r="46"/>' +
        '<path class="f-bone" d="M50 50 L50 4 A46 46 0 ' + (frac > 0.5 ? 1 : 0) + ' 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Z"/></svg>';
    },
    shut: function (cls) {
      return '<svg viewBox="0 0 120 40" aria-hidden="true"><path class="' + (cls || 'f-bone') + '" d="M4 10 Q28 38 52 10 Q28 24 4 10Z"/>' +
        '<path class="' + (cls || 'f-bone') + '" d="M68 10 Q92 38 116 10 Q92 24 68 10Z"/></svg>';
    },
    eye: function () {
      return '<svg viewBox="0 0 120 64" aria-hidden="true"><path class="f-ink" d="M2 32 Q60 -14 118 32 Q60 78 2 32Z"/>' +
        '<circle class="f-bone" cx="60" cy="32" r="18"/><circle class="f-ink" cx="60" cy="32" r="8"/></svg>';
    },
    plug: function () {
      return '<svg viewBox="0 0 130 70" aria-hidden="true" class="s-soft"><path d="M4 56 C34 58 30 22 62 22 H72"/>' +
        '<rect x="72" y="8" width="28" height="28"/><path d="M100 15 H120 M100 29 H120"/></svg>';
    },
    key: function () {
      return '<svg viewBox="0 0 400 400" aria-hidden="true"><circle class="f-orange" cx="230" cy="170" r="170"/>' +
        '<circle class="f-ink" cx="150" cy="250" r="56"/><circle class="f-orange" cx="150" cy="250" r="21"/>' +
        '<rect class="f-ink" x="196" y="238" width="204" height="24"/>' +
        '<rect class="f-ink" x="322" y="262" width="20" height="34"/><rect class="f-ink" x="358" y="262" width="20" height="48"/></svg>';
    },
    phone: function () {
      return '<svg viewBox="0 0 200 150" aria-hidden="true">' +
        '<path class="f-bone" d="M14 44 Q14 12 48 12 H152 Q186 12 186 44 V54 H142 V38 H58 V54 H14Z"/>' +
        '<path class="f-bone" d="M52 64 H148 L178 144 H22Z"/>' +
        '<circle class="f-teal" cx="100" cy="104" r="27"/><circle class="f-bone" cx="100" cy="104" r="10"/></svg>';
    },
    clock: function () {
      return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="f-mustard" cx="50" cy="50" r="47"/>' +
        '<rect class="f-ink" x="47" y="10" width="6" height="42"/>' +
        '<rect class="f-ink" x="46" y="22" width="8" height="30" transform="rotate(-60 50 50)"/>' +
        '<circle class="f-ink" cx="50" cy="50" r="7"/></svg>';
    },
    keyhole: function () {
      return '<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="f-bone" cx="100" cy="100" r="98"/>' +
        '<circle class="f-ink" cx="100" cy="82" r="26"/><path class="f-ink" d="M87 96 L78 158 H122 L113 96Z"/></svg>';
    },
    sheet: function () {
      return '<svg viewBox="0 0 200 200" aria-hidden="true"><path class="f-ink" d="M30 10 H140 L180 50 V190 H30Z"/>' +
        '<rect class="f-bone" x="52" y="70" width="104" height="12"/><rect class="f-bone" x="52" y="96" width="80" height="12"/>' +
        '<rect class="f-orange" x="44" y="124" width="122" height="26"/></svg>';
    },
    disc: function () {
      return '<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="f-bone" cx="110" cy="100" r="90"/>' +
        '<rect class="f-ink" x="0" y="120" width="200" height="22"/></svg>';
    },
    ring: function () {
      return '<svg viewBox="0 0 200 200" aria-hidden="true" class="s-ink"><circle cx="100" cy="100" r="86"/>' +
        '<path d="M100 40 V100 H146"/></svg>';
    },
    retry: function () {
      var frac = 0.85, a = frac * 2 * Math.PI, x = 100 + 92 * Math.sin(a), y = 100 - 92 * Math.cos(a);
      return '<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="f-ink" cx="100" cy="100" r="92"/>' +
        '<path class="f-bone" d="M100 100 L100 8 A92 92 0 1 1 ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Z"/></svg>';
    }
  };

  /* ---------- state ---------- */
  var answered = {};          // need id -> chosen option
  var answerOrder = [];
  var compose = { shown: false, confirmed: false };

  function needById(id) { return find(B.needsMe, function (n) { return n.id === id; }); }
  function needForTask(taskId) { return taskId ? find(B.needsMe, function (n) { return n.taskId === taskId; }) : null; }
  function openNeeds() { return B.needsMe.filter(function (n) { return !answered[n.id]; }); }
  function agentState(a) {
    if (a.state === 'waiting') { var n = needForTask(a.taskId); if (n && answered[n.id]) return 'answered'; }
    return a.state;
  }
  var STATE_WORD = {
    working: 'Working', asleep: 'Asleep', waiting: 'Waiting for you',
    offline: 'Not in the picture yet', answered: 'You answered'
  };
  var NEED_NO = {};
  B.needsMe.forEach(function (n, i) { NEED_NO[n.id] = i + 1; });

  function needCredit(n) {
    if (n.kind === 'question') return 'Question from ' + plainWho(n.from === 'Vesper' ? 'vesper' : n.from);
    if (n.kind === 'gave_up') return 'Gave up';
    if (n.kind === 'refused') return 'Refused by the ' + n.from.toLowerCase();
    if (n.kind === 'confirm') return 'Waiting for your go-ahead';
    return cap(n.kind);
  }
  function choicesHtml(n) {
    return '<div class="choices">' + n.options.map(function (o) {
      return '<button class="btn" type="button" data-need="' + n.id + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  function answeredLine(n) {
    return '<p class="was">You chose <b>' + esc(quote(answered[n.id])) + '</b>. ' +
      '<button class="linkish" type="button" data-undo="' + n.id + '">Undo</button></p>';
  }

  /* ---------- the bar ---------- */
  function renderBar() {
    var n = openNeeds().length;
    $('#bar-num').textContent = n;
    $('#bar-word').textContent = n === 1 ? 'needs you' : 'need you';
    $('#bar-count').classList.toggle('is-clear', n === 0);
    $('#bar-count').setAttribute('aria-label', n === 0 ? 'Nothing needs you' : n + (n === 1 ? ' needs you' : ' need you'));
    $('#bar-time').textContent = 'Wed 9 Dec · ' + B.clock(B.now);
  }

  /* ---------- 1. The cast: billing, title, with ---------- */
  function vesperBill() {
    var v = B.agent('vesper'), s = agentState(v), n = needForTask(v.taskId), task = B.task(v.taskId);
    var strip;
    if (s === 'waiting' && n) {
      strip = '<a class="vesper-asks" href="#need-' + n.id + '"><span class="credit">Waiting for you</span>' +
        '<strong>' + esc(n.title) + '</strong><span class="when">Asked ' + B.ago(n.since) + '. Answer it</span></a>';
    } else if (s === 'answered') {
      strip = '<p class="vesper-asks is-answered"><span class="credit">You answered</span>' +
        '<strong>' + esc(quote(answered[n.id])) + '</strong><span class="when">It carries on at its next check-in.</span></p>';
    } else strip = '';
    return '<article class="vesper" aria-labelledby="vesper-name">' +
      '<div class="vesper-art">' + ART.key() + '</div>' +
      '<p class="credit vesper-star">Starring</p>' +
      '<h2 class="vesper-name" id="vesper-name"><a href="#agent=vesper" aria-label="Vesper. Open its card">Vesper</a></h2>' +
      '<p class="vesper-rule">Takes only the work<br>you give it by name</p>' +
      '<dl class="vesper-credits">' +
        '<div><dt>Holds your</dt><dd class="accts">' + v.access.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</dd></div>' +
        '<div><dt>Now</dt><dd>' + esc(s === 'answered' ? 'Sending the reply to Ines Marchetti for the time you chose.' : v.now) +
          (task ? ' <a href="#task=' + task.id + '">' + task.id + '</a>' : '') + '</dd></div>' +
        '<div><dt>Checked in</dt><dd>' + when(v.lastCheckIn) + '. Done today: ' + v.doneToday + '</dd></div>' +
      '</dl>' + strip + '</article>';
  }

  function workerCard(a, i) {
    var s = agentState(a), task = a.taskId ? B.task(a.taskId) : null, n = needForTask(a.taskId);
    var right = '', art = '', now = esc(a.now), foot = '';
    if (s === 'working') {
      var frac = (NOW - Date.parse(a.since)) / (Date.parse(task.leaseUntil) - Date.parse(a.since));
      right = 'since ' + B.clock(a.since);
      art = ART.lease(frac);
      foot = 'Held until ' + B.clock(task.leaseUntil) + ' · ' + left(task.leaseUntil);
    } else if (s === 'asleep') {
      right = 'wakes ' + B.clock(a.nextWake);
      art = ART.shut();
      now = 'Asleep. Wakes at ' + B.clock(a.nextWake) + ', ' + B.until(a.nextWake) + ', to check for work.';
      foot = 'Checked in ' + B.ago(a.lastCheckIn);
    } else if (s === 'waiting') {
      right = B.dur(NOW - Date.parse(n.since));
      art = ART.eye();
      foot = '<a href="#need-' + n.id + '">Answer: ' + esc(n.title) + '</a>';
    } else if (s === 'answered') {
      right = 'just now';
      art = ART.shut('f-orange');
      now = 'You chose ' + esc(quote(answered[n.id])) + '. It picks the task up again at its next check-in.';
      foot = 'Checked in ' + B.ago(a.lastCheckIn);
    } else {
      art = ART.plug();
      foot = 'Never checked in';
    }
    return '<article class="w w--' + s + '" style="--i:' + i + '">' +
      '<p class="w-top credit"><span>' + STATE_WORD[s] + '</span><span>' + right + '</span></p>' +
      '<div class="w-mid"><h3 class="w-num"><a href="#agent=' + a.id + '" aria-label="' + a.id + ', ' + STATE_WORD[s].toLowerCase() + '. Open its card">' + a.id + '</a></h3>' +
      '<div class="w-art">' + art + '</div></div>' +
      '<p class="w-now">' + now + '</p>' +
      (task ? '<p class="w-task"><a href="#task=' + task.id + '"><span class="credit">' + task.id + '</span> ' + esc(task.title) + '</a></p>' : '') +
      '<p class="w-foot credit">' + foot + '</p></article>';
  }

  function renderCast() {
    var workers = B.agents.filter(function (a) { return a.kind === 'worker'; });
    var counts = {};
    workers.forEach(function (a) { var s = agentState(a); counts[s] = (counts[s] || 0) + 1; });
    var legend = ['working', 'asleep', 'waiting', 'answered', 'offline'].filter(function (s) { return counts[s]; }).map(function (s) {
      return '<li><i class="sw sw--' + s + '"></i><span>' + STATE_WORD[s] + '</span><b>' + counts[s] + '</b></li>';
    }).join('');
    var open = openNeeds().length;
    var html =
      '<div class="wrap">' +
      '<p class="presents"><span class="credit">' + esc(B.owner.name) + ' presents</span>' +
        '<span class="credit">Wednesday 9 December · board time ' + B.clock(B.now) + '</span></p>' +
      vesperBill() +
      '<div class="billing">' +
        '<p class="in">in</p>' +
        '<h1 class="title"><span class="t1">The agent</span> <span class="t2">board</span></h1>' +
        '<a class="disc' + (open ? '' : ' is-clear') + '" href="#needs"><span class="disc-n">' + open + '</span>' +
          '<span class="disc-w">' + (open === 1 ? 'needs you' : 'need you') + '</span></a>' +
      '</div>' +
      '<div class="workers">' +
        '<div class="with"><p class="with-w">with</p><p class="with-sub">Seven plain workers. Any of them takes anything from the open queue.</p>' +
        '<ul class="legend">' + legend + '</ul></div>' +
        workers.map(workerCard).join('') +
      '</div></div>';
    $('#cast').innerHTML = html;
  }

  /* ---------- 2. Needs you ---------- */
  function renderNeeds() {
    var open = openNeeds(), n = open.length, sec = $('#needs');
    sec.classList.toggle('is-clear', n === 0);
    $('#needs-num').textContent = n;
    $('#needs-word').textContent = n === 0 ? 'Nothing needs you' : (n === 1 ? 'needs you' : 'need you');
    $('#tally').innerHTML = B.needsMe.map(function (x) { return '<i class="' + (answered[x.id] ? 'gone' : '') + '"></i>'; }).join('');
    var oldest = open.slice().sort(function (a, b) { return Date.parse(a.since) - Date.parse(b.since); })[0];
    $('#needs-oldest').textContent = oldest ? 'The oldest has waited ' + B.dur(NOW - Date.parse(oldest.since)) + ': ' + oldest.title + '.' : 'All five answered.';

    var main = '';
    if (n) {
      main += '<ol class="needs-list">' + open.map(function (x) {
        return '<li class="need" id="need-' + x.id + '" tabindex="-1">' +
          '<p class="need-n" aria-hidden="true">' + NEED_NO[x.id] + '</p><div class="need-in">' +
          '<p class="credit">' + esc(needCredit(x)) + ' · ' + B.ago(x.since) + ' · <a href="#task=' + x.taskId + '">' + x.taskId + '</a></p>' +
          '<h3>' + esc(x.title) + '</h3><p class="need-body">' + esc(x.body) + '</p>' + choicesHtml(x) + '</div></li>';
      }).join('') + '</ol>';
    } else {
      var wakes = B.agents.filter(function (a) { return a.nextWake; }).sort(function (a, b) { return Date.parse(a.nextWake) - Date.parse(b.nextWake); })[0];
      var runs = B.watches.filter(function (w) { return w.nextRun; }).sort(function (a, b) { return Date.parse(a.nextRun) - Date.parse(b.nextRun); })[0];
      main += '<div class="clear cut" id="clear" tabindex="-1"><div class="clear-art">' + ART.phone() + '</div>' +
        '<h3>The line is quiet</h3>' +
        '<p>All five are answered. The board carries on without you: ' + wakes.name + ' wakes at ' + B.clock(wakes.nextWake) +
        ', and ' + runs.id + ' runs next at ' + B.clock(runs.nextRun) + '.</p>' +
        '<p>One thing is still stuck, but it is not a question: <a href="#watch-W-03">W-03 has a run nobody has picked up</a>.</p></div>';
    }
    if (answerOrder.length) {
      main += '<div class="answered"><p class="credit">Answered</p><ul>' + answerOrder.slice().reverse().map(function (id) {
        var x = needById(id);
        return '<li><span class="ans-t">' + esc(x.title) + '</span><span>You chose <b>' + esc(quote(answered[id])) + '</b>.</span>' +
          '<button class="linkish" type="button" data-undo="' + id + '">Undo</button></li>';
      }).join('') + '</ul></div>';
    }
    $('#needs-main').innerHTML = main;
  }

  /* ---------- 3. The roll ---------- */
  var GROUPS = [
    ['confirm', 'Waiting for your go-ahead', 'A new job read back to you. It will not start until you confirm.'],
    ['waiting', 'Waiting on you', 'The agent stopped to ask you something.'],
    ['working', 'Being worked on', 'Held by one agent until the time shown.'],
    ['queued', 'Waiting for a worker', 'Open to any worker at its next check-in.'],
    ['retrying', 'Failed, trying again', 'Offered again at the time shown. Three attempts in all.'],
    ['refused', 'Refused', 'Done, but the place it was sent would not take it.'],
    ['gave_up', 'Gave up', 'Three attempts used. Nobody is on it.'],
    ['done', 'Done', 'With its result.']
  ];
  var GROUP_WORD = {};
  GROUPS.forEach(function (g) { GROUP_WORD[g[0]] = g[1]; });

  function resultSummary(r) {
    if (!r) return '';
    if (r.kind === 'company') return r.fields.length + ' fields and ' + r.facts.length + ' sourced facts';
    return r.title;
  }
  function rowNote(t) {
    var n = needForTask(t.id), bits = [];
    if (t.state === 'working') bits.push(esc(t.progress) + ' Held until ' + B.clock(t.leaseUntil) + ', ' + left(t.leaseUntil) + '.');
    else if (t.state === 'waiting') bits.push(esc(t.progress));
    else if (t.state === 'queued' || t.state === 'confirm') bits.push(esc(t.progress));
    else if (t.state === 'retrying') bits.push('Attempt ' + t.attempt + ' of 3 failed. ' + esc(t.error) + ' Next try at ' + B.clock(t.retryAt) + ', ' + B.until(t.retryAt) + '.');
    else if (t.state === 'gave_up') bits.push(esc(t.error));
    else if (t.state === 'refused') bits.push('<span class="is-bad">' + esc(t.error) + '</span>');
    else if (t.state === 'done') bits.push('Finished ' + B.clock(t.finished) + '. ' + esc(resultSummary(t.result)) + '.');
    if (n && answered[n.id]) bits.push('<b>You chose ' + esc(quote(answered[n.id])) + '.</b>');
    return bits.join(' ');
  }
  function rowWho(t) {
    if (t.state === 'queued') return '<span class="credit">Open</span>';
    if (t.state === 'confirm') return '<span class="credit">You</span>';
    if (t.agent) return who(t.agent);
    if (t.lastAgent) return '<span class="credit">last</span> ' + who(t.lastAgent);
    return '';
  }
  function renderRoll() {
    $('#roll-sub').textContent = B.tasks.length + ' tasks today, in order of what wants attention first. Open one for its title card.';
    $('#groups').innerHTML = GROUPS.map(function (g) {
      var rows = B.tasks.filter(function (t) { return t.state === g[0]; });
      if (!rows.length) return '';
      return '<section class="group group--' + g[0] + '" aria-labelledby="g-' + g[0] + '">' +
        '<header class="group-head"><h3 class="group-word" id="g-' + g[0] + '"><i class="mark" aria-hidden="true"></i>' +
        g[1].replace(/(\S+)$/, '<span class="nw">$1&nbsp;<span class="group-n">' + rows.length + '</span></span>') + '</h3><p class="group-gloss">' + g[2] + '</p></header>' +
        '<ul class="rows">' + rows.map(function (t) {
          return '<li><a class="row" href="#task=' + t.id + '">' +
            '<span class="row-l"><span class="row-id credit">' + t.id + '</span><span class="row-who">' + rowWho(t) + '</span></span>' +
            '<span class="row-r"><span class="row-title">' + esc(t.title) + '</span><span class="row-note">' + rowNote(t) + '</span></span></a></li>';
        }).join('') + '</ul></section>';
    }).join('');
  }

  /* ---------- 4. The watches ---------- */
  function renderWatches() {
    $('#watch-list').innerHTML = B.watches.map(function (w) {
      var n5 = needById('N-5');
      var next = w.nextRun ? when(w.nextRun) : (w.health === 'late' ? 'Stuck behind the 10:00 run' : 'Not until you confirm');
      var last = w.lastRun ? when(w.lastRun) : 'Never run';
      var inner =
        '<p class="watch-id" aria-hidden="true">' + w.id + '</p>' +
        '<div class="watch-main"><h3><span class="sr">' + w.id + ', </span>' + esc(w.name) + '</h3><p>' + esc(w.what) + '.</p>' +
          '<p class="watch-target">' + esc(w.target) + '</p><p class="watch-then">Then: ' + esc(w.then) + '</p></div>' +
        '<dl class="watch-when"><div><dt>Every</dt><dd>' + esc(w.every) + '</dd></div>' +
          '<div><dt>Last run</dt><dd>' + last + '</dd></div><div><dt>Next run</dt><dd>' + next + '</dd></div></dl>' +
        '<div class="watch-found"><p class="credit">Last found</p><p class="found">' + esc(w.lastFound) + '</p>' +
          '<p class="credit">Today: ' + w.today.runs + ' runs, ' + w.today.found + ' found</p>' +
          (w.health === 'paused' ? (answered['N-5'] ? '<p class="found">You chose <b>' + esc(quote(answered['N-5'])) + '</b>.</p>'
            : '<p><a href="#need-N-5">Confirm it in Needs you</a></p>') : '') + '</div>';
      if (w.health === 'late') {
        return '<li class="watch-late" id="watch-' + w.id + '"><div class="late-in">' +
          '<div class="late-head"><div class="late-clock">' + ART.clock() + '</div><div><p class="credit late-word">Unclaimed for ' +
          B.dur(NOW - Date.parse(w.waitingSince)) + '</p><p class="late-say">' + esc(w.warning) + '</p></div></div>' +
          '<div class="watch">' + inner + '</div></div></li>';
      }
      return '<li class="watch watch--' + w.health + '" id="watch-' + w.id + '">' + inner + '</li>';
    }).join('');
  }

  /* ---------- 5. The next picture ---------- */
  function renderExamples() {
    $('#examples').innerHTML = '<span class="credit">Or start from</span>' + B.compose.examples.map(function (e) {
      return '<button class="linkish ex" type="button" data-example="' + esc(e) + '">' + esc(quote(e)) + '</button>';
    }).join('');
  }
  function callSheet() {
    var u = B.compose.understood, typed = $('#ask').value.trim();
    var rows = [
      ['Watches', esc(u.watches)], ['Looking for', esc(u.lookingFor)], ['Every', esc(u.every)],
      ['Instructions', esc(u.instructions)],
      ['Result fields', '<ol>' + u.resultFields.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>'],
      ['Who can take it', esc(u.whoCanTakeIt)], ['Delivered as', esc(u.delivery)]
    ];
    var actions = compose.confirmed
      ? '<div class="cs-done" tabindex="-1" id="cs-done"><strong>Confirmed</strong><p>It is on the board. The first run is at 18:00, as the sheet says.</p>' +
        '<button class="btn" type="button" data-cs="again">Give another job</button></div>'
      : '<div class="cs-actions"><button class="btn" type="button" data-cs="confirm">Confirm</button>' +
        '<button class="btn btn--line" type="button" data-cs="edit">Edit</button>' +
        '<button class="btn btn--line" type="button" data-cs="cancel">Cancel</button></div>';
    return '<article class="cs cut" aria-labelledby="cs-title" id="cs">' +
      '<div class="cs-slate"><div class="cs-cell cs-cell--wide"><span class="credit">Production</span><strong id="cs-title">' + esc(u.name) + '</strong></div>' +
        '<div class="cs-cell"><span class="credit">Type</span><strong>' + esc(u.type) + '</strong></div>' +
        '<div class="cs-cell"><span class="credit">Take</span><strong>1</strong></div></div>' +
      '<div class="cs-typed"><p class="credit">What you typed</p><p class="v">' + esc(quote(typed)) + '</p></div>' +
      '<dl class="cs-rows">' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="cs-side"><div class="cs-unsure"><p class="credit">Not sure about</p><p>' + esc(u.unsure) + '</p></div>' + actions +
      '<p class="cs-small">This demo always shows the same reading, whatever you type.</p></div></article>';
  }
  function renderCompose() {
    $('#callsheet').innerHTML = compose.shown ? callSheet() : '';
  }
  function grow() { var a = $('#ask'); a.style.height = 'auto'; a.style.height = a.scrollHeight + 'px'; }
  function readBack() {
    var a = $('#ask'), msg = $('#ask-msg');
    if (!a.value.trim()) {
      compose.shown = false; renderCompose();
      a.setAttribute('aria-invalid', 'true');
      msg.textContent = 'Type a job first, or pick one of the examples below.';
      a.focus();
      return;
    }
    a.removeAttribute('aria-invalid'); msg.textContent = '';
    compose.shown = true; compose.confirmed = false; renderCompose();
    say('The board read it back. Check the sheet, then confirm, edit or cancel.');
  }

  /* ---------- the title card (task, agent, not found) ---------- */
  function part(title, sub, body) {
    return '<section class="tc-part"><h3>' + title + (sub ? '<small>' + sub + '</small>' : '') + '</h3><div class="tc-in">' + body + '</div></section>';
  }
  function dl(rows, cls) {
    return '<dl class="' + (cls || 'plain') + '">' + rows.filter(function (r) { return r && r[1]; }).map(function (r) {
      return '<div' + (r[2] ? ' class="' + r[2] + '"' : '') + '><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>';
    }).join('') + '</dl>';
  }
  function resultHtml(t) {
    var r = t.result;
    if (r.kind === 'company') {
      var fields = dl(r.fields.map(function (f) {
        return [esc(f.label), esc(f.value) + (f.problem ? '<small>Refused here: the research notebook wants a number.</small>' : ''), f.problem ? 'is-problem' : ''];
      }), 'fields');
      var facts = '<ol class="facts">' + r.facts.map(function (f, i) {
        return '<li class="fact"><span class="fact-n" aria-hidden="true">' + (i + 1) + '</span><div><p class="fact-claim">' + esc(f.claim) + '</p>' +
          '<blockquote class="fact-q">' + esc(quote(f.quote)) + '</blockquote><p class="fact-src"><span class="credit">Source</span> ' + esc(f.source) + '</p></div></li>';
      }).join('') + '</ol>';
      return fields + facts;
    }
    return '<div class="report"><h4>' + esc(r.title) + '</h4>' + r.paragraphs.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
      (r.sources.length ? '<p class="fact-src"><span class="credit">Sources</span> ' + r.sources.map(esc).join(', ') + '</p>' : '') + '</div>';
  }
  function needPart(n) {
    if (!n) return '';
    var body = '<p class="credit">' + esc(needCredit(n)) + ' · ' + B.ago(n.since) + '</p><h4 class="np-title">' + esc(n.title) + '</h4>' +
      '<p class="np-body">' + esc(n.body) + '</p>' + (answered[n.id] ? answeredLine(n) : choicesHtml(n));
    return part('Your call', 'Item ' + NEED_NO[n.id] + ' of Needs you', '<div class="np" id="np">' + body + '</div>');
  }

  var FIELD = { done: 'f-teal', working: 'f-teal', waiting: 'f-orange', confirm: 'f-orange', refused: 'f-orange', retrying: 'f-mustard', gave_up: 'f-ink', queued: 'f-bone' };
  var TASK_ART = { done: 'disc', working: 'lease', waiting: 'eye', confirm: 'eye', refused: 'sheet', retrying: 'retry', gave_up: 'keyhole', queued: 'ring' };

  function verdict(t) {
    var a = t.agent ? plainWho(t.agent) : '';
    switch (t.state) {
      case 'done': return 'Done at ' + B.clock(t.finished) + ' by ' + a + '. ' + t.progress;
      case 'working': return a + ' has it until ' + B.clock(t.leaseUntil) + ', ' + left(t.leaseUntil) + '. ' + t.progress;
      case 'waiting': return a + ' is waiting for you. ' + t.progress;
      case 'queued': return t.progress;
      case 'retrying': return 'Attempt ' + t.attempt + ' of 3 failed. Offered again at ' + B.clock(t.retryAt) + ', ' + B.until(t.retryAt) + '.';
      case 'gave_up': return 'Gave up after three attempts. A worker cannot sign in as you.';
      case 'refused': return 'Done at ' + B.clock(t.finished) + ' by ' + a + ', but the research notebook refused it. One field is the problem.';
      case 'confirm': return t.progress;
    }
    return t.progress;
  }

  function taskCard(t) {
    var d = B.detail.taskId === t.id ? B.detail : (B.detailFailed.taskId === t.id ? B.detailFailed : null);
    var n = needForTask(t.id), art = TASK_ART[t.state];
    var artHtml = art === 'lease' ? ART.lease((NOW - Date.parse(B.agent(t.agent).since)) / (Date.parse(t.leaseUntil) - Date.parse(B.agent(t.agent).since))) : ART[art]();
    var head = '<div class="tc-head ' + FIELD[t.state] + (t.state === 'gave_up' ? ' is-failed' : '') + '">' +
      topRow('Title card · ' + t.id + ' · ' + GROUP_WORD[t.state]) +
      '<div class="tc-art">' + artHtml + '</div>' +
      '<div class="tc-titles"><h2 class="tc-title" id="tc-title" tabindex="-1">' + esc(t.title) + '</h2>' +
      '<p class="tc-verdict">' + esc(verdict(t)) + '</p></div></div>';
    var body = '';
    if (d) {
      var origin = d.origin.watch ? esc(d.origin.watch + ': ' + d.origin.item) + '<br><span class="mono">' + esc(d.origin.url) + '</span>' : esc(d.origin.item);
      body += part('The brief', 'What the agent was told', '<p class="brief">' + esc(d.instructions) + '</p>' +
        dl([['Came from', origin], ['Goes to', esc(d.delivery)], ['Created', when(t.created)]], 'brief-meta'));
      body += part('The scenes', d.timeline.length + ' scenes, ' + B.clock(d.timeline[0].at) + ' to ' + B.clock(d.timeline[d.timeline.length - 1].at),
        '<ol class="scenes">' + d.timeline.map(function (s, i) {
          var cls = s.what === 'Failed' ? ' is-bad' : (s.what === 'Gave up' || s.what === 'Delivered' ? ' is-end' : '');
          return '<li class="scene' + cls + '"><p class="sc-l"><span class="credit">Scene ' + (i + 1) + '</span><span class="sc-t">' + B.clock(s.at) + '</span></p>' +
            '<div class="sc-r"><p class="credit sc-what">' + esc(s.what) + ' · ' + who(s.who === 'Board' || s.who === 'You' ? s.who : s.who) + '</p><p>' + esc(s.text) + '</p></div></li>';
        }).join('') + '</ol>');
    } else {
      var rows = [
        ['State', esc(GROUP_WORD[t.state])],
        [t.agent ? 'Taken by' : (t.lastAgent ? 'Last taken by' : 'Taken by'), t.agent ? who(t.agent) : (t.lastAgent ? who(t.lastAgent) : (t.state === 'queued' ? 'Nobody yet' : ''))],
        ['For', t['for'] === 'vesper' ? 'Vesper only' : 'Any worker, 001 to 007'],
        ['Came from', esc(t.from)], ['Created', when(t.created)],
        t.leaseUntil ? ['Held until', when(t.leaseUntil)] : null,
        t.retryAt ? ['Next try', when(t.retryAt)] : null,
        t.finished ? ['Finished', when(t.finished)] : null,
        t.attempt ? ['Attempt', t.attempt + (t.state === 'retrying' || t.state === 'gave_up' ? ' of 3' : '')] : null,
        ['Progress', esc(t.progress)]
      ];
      body += part('The record', 'What the board holds for this task. Only T-0416 and T-0409 keep a full timeline in this demo.', dl(rows));
    }
    if (t.error) body += part(t.state === 'refused' ? 'Why it was refused' : 'What went wrong', '', '<p class="err">' + esc(t.error) + '</p>');
    if (t.result) body += part('The result', resultSummary(t.result), resultHtml(t));
    if (t.id === 'T-0423') {
      var u = B.compose.understood;
      body += part('The reading', 'What the board understood from your words', dl([['Type', esc(u.type)], ['Watches', esc(u.watches)], ['Every', esc(u.every)], ['Delivered as', esc(u.delivery)], ['Not sure about', esc(u.unsure), 'is-problem']]));
    }
    body += needPart(n);
    return head + '<div class="tc-body">' + body + '</div>';
  }

  function agentCard(a) {
    var s = agentState(a), task = a.taskId ? B.task(a.taskId) : null, n = needForTask(a.taskId);
    var field = { working: 'f-teal', asleep: 'f-ink', waiting: 'f-orange', answered: 'f-ink', offline: 'f-ink' }[s];
    var art = { working: task ? ART.lease((NOW - Date.parse(a.since)) / (Date.parse(task.leaseUntil) - Date.parse(a.since))) : '', asleep: ART.shut(), waiting: ART.eye(), answered: ART.shut('f-orange'), offline: ART.plug() }[s];
    if (a.kind === 'principal') { field = 'f-bone'; art = ART.key(); }
    var name = a.kind === 'principal' ? '<span class="v">Vesper</span>' : a.id;
    var head = '<div class="tc-head tc-head--agent ' + field + ' a-' + s + '">' +
      topRow('The cast · ' + (a.kind === 'principal' ? 'Starring' : 'Worker') + ' · ' + STATE_WORD[s]) +
      '<div class="tc-art">' + art + '</div>' +
      '<div class="tc-titles"><h2 class="tc-title tc-num" id="tc-title" tabindex="-1">' + name + '</h2>' +
      '<p class="tc-verdict">' + esc(s === 'answered' ? 'You chose ' + quote(answered[n.id]) + '. It carries on at its next check-in.' : a.now) + '</p></div></div>';
    var body = '';
    if (a.kind === 'principal') {
      body += part('Its rule', 'Why Vesper is billed apart', '<p class="brief">' + esc(a.note.replace("Raghav's", 'your').replace('he assigns', 'you assign').replace('himself', 'yourself')) + '</p>' +
        dl([['Holds your', a.access.map(esc).join(', ')], ['Takes', 'Only work you give it by name. Never from the open queue.']], 'brief-meta'));
    }
    var on;
    if (task) {
      on = '<p class="brief"><a href="#task=' + task.id + '">' + task.id + ': ' + esc(task.title) + '</a></p>' +
        dl([['Since', when(a.since)], task.leaseUntil ? ['Held until', when(task.leaseUntil)] : null, ['Progress', esc(task.progress)]], 'brief-meta');
    } else if (s === 'asleep') {
      on = '<p class="brief">Nothing. It found no work it could take at its last check-in, and went back to sleep.</p>';
    } else {
      on = '<p class="brief">Nothing yet. Its computer is set up, but it has never checked in, so the board cannot give it work.</p>';
    }
    body += part('On now', '', on);
    body += part('Check-ins', '', dl([
      ['Last check-in', a.lastCheckIn ? when(a.lastCheckIn) : 'Never'],
      ['Next wake', a.nextWake ? when(a.nextWake) : (s === 'offline' ? 'Unknown until it connects' : 'Awake now')],
      ['Done today', a.doneToday + (a.doneToday === 1 ? ' task' : ' tasks')]
    ]));
    var mine = B.tasks.filter(function (t) { return t.agent === a.id || t.lastAgent === a.id; });
    if (mine.length) {
      body += part('On the roll', 'Tasks on the board today with its name on them', '<ul class="mini">' + mine.map(function (t) {
        return '<li><a href="#task=' + t.id + '"><span class="credit">' + t.id + ' · ' + GROUP_WORD[t.state] + '</span> ' + esc(t.title) + '</a></li>';
      }).join('') + '</ul>');
    }
    body += needPart(s === 'waiting' || s === 'answered' ? n : null);
    return head + '<div class="tc-body">' + body + '</div>';
  }

  function missingCard(kind, id) {
    return '<div class="tc-head f-ink">' + topRow('Title card · not found') +
      '<div class="tc-titles"><h2 class="tc-title" id="tc-title" tabindex="-1">Not on the board</h2>' +
      '<p class="tc-verdict">' + (kind === 'task' ? 'There is no task called ' : 'There is no agent called ') + esc(id) +
      ' on the board. Check the number, or look through the ' + (kind === 'task' ? 'roll' : 'cast') + '.</p>' +
      '<p class="tc-what"><a class="btn btn--bone" href="#' + (kind === 'task' ? 'roll' : 'cast') + '" data-close>See the ' + (kind === 'task' ? 'roll' : 'cast') + '</a></p></div></div>';
  }
  function topRow(label) {
    return '<div class="tc-top"><p class="credit">' + esc(label) + '</p><button class="btn btn--line tc-close" type="button" data-close>Close</button></div>';
  }

  /* ---------- routing ---------- */
  var tc = $('#tc'), current = null, lastFocus = null;
  function cardKey() {
    var h = decodeURIComponent(location.hash.slice(1)), m = h.match(/^(task|agent)=(.*)$/);
    return m ? { kind: m[1], id: m[2], key: h } : null;
  }
  function renderCard(c) {
    if (c.kind === 'task') { var t = B.task(c.id); tc.innerHTML = t ? taskCard(t) : missingCard('task', c.id); }
    else { var a = B.agent(c.id); tc.innerHTML = a ? agentCard(a) : missingCard('agent', c.id); }
  }
  function openCard(c) {
    if (current && current.key === c.key) return;
    var first = !current;
    current = c;
    renderCard(c);
    tc.hidden = false;
    tc.scrollTop = 0;
    document.documentElement.classList.add('has-card');
    ['#main', '#bar', '#foot'].forEach(function (s) { $(s).inert = true; });
    if (!reduce) { tc.classList.remove('cut-in'); void tc.offsetWidth; tc.classList.add('cut-in'); }
    if (first && !lastFocus) lastFocus = document.activeElement;
    var h = $('#tc-title'); if (h) h.focus({ preventScroll: true });
  }
  function closeCard() {
    if (!current) return;
    var was = current;
    current = null;
    tc.hidden = true; tc.innerHTML = '';
    document.documentElement.classList.remove('has-card');
    ['#main', '#bar', '#foot'].forEach(function (s) { $(s).inert = false; });
    var back = lastFocus && document.contains(lastFocus) ? lastFocus : $('a[href="#' + was.key + '"]');
    lastFocus = null;
    if (back && back.focus) back.focus({ preventScroll: true });
  }
  function depth() { return (history.state && history.state.d) || 0; }
  function requestClose(toHash) {
    if (depth() > 0) { history.go(-depth()); return; }
    history.replaceState(null, '', toHash ? '#' + toHash : location.pathname + location.search);
    route();
  }
  function scrollToId(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
    if (el.tabIndex < 0 || el.hasAttribute('tabindex')) el.focus({ preventScroll: true });
  }
  function route(initial) {
    var c = cardKey();
    if (c) { openCard(c); return; }
    closeCard();
    var h = decodeURIComponent(location.hash.slice(1));
    if (h === 'compose') {
      if (!compose.shown) {
        $('#ask').value = B.compose.typed; grow();
        compose.shown = true; compose.confirmed = false; renderCompose();
      }
      if (initial) scrollToId('compose');
    } else if (initial && h) {
      scrollToId(h);
    }
  }
  window.addEventListener('hashchange', function () { route(false); });
  window.addEventListener('popstate', function () { route(false); });

  /* ---------- events ---------- */
  function resolve(id, opt, btn) {
    var inCard = btn && btn.closest('.tc');
    var li = document.getElementById('need-' + id);
    var openBefore = openNeeds();
    var idx = openBefore.indexOf(needById(id));
    function finish() {
      answered[id] = opt; answerOrder.push(id);
      renderAll();
      var left = openNeeds().length;
      say('Answered: ' + needById(id).title + ' You chose ' + opt + '. ' + (left ? left + ' left.' : 'Nothing else needs you.'));
      if (inCard) { var np = $('#np .linkish'); if (np) np.focus(); return; }
      var rest = openNeeds();
      var next = rest[Math.min(idx, rest.length - 1)];
      var el = next ? document.getElementById('need-' + next.id) : $('#clear');
      if (el) el.focus({ preventScroll: !!next });
    }
    if (li && !inCard && !reduce) { li.classList.add('is-cutting'); setTimeout(finish, 200); } else finish();
  }
  function undo(id) {
    delete answered[id];
    answerOrder = answerOrder.filter(function (x) { return x !== id; });
    renderAll();
    say('Put back: ' + needById(id).title);
    var el = current ? $('#np .btn') : document.getElementById('need-' + id);
    if (el) el.focus();
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('button, a');
    if (!el) return;
    if (el.dataset.need) { resolve(el.dataset.need, el.dataset.opt, el); return; }
    if (el.dataset.undo) { undo(el.dataset.undo); return; }
    if (el.hasAttribute('data-close')) {
      e.preventDefault();
      var to = el.getAttribute('href');
      requestClose(to ? to.slice(1) : '');
      if (to) setTimeout(function () { scrollToId(to.slice(1)); }, 0);
      return;
    }
    if (el.dataset.example) {
      var a = $('#ask'); a.value = el.dataset.example; grow(); a.removeAttribute('aria-invalid'); $('#ask-msg').textContent = '';
      compose.shown = false; renderCompose(); a.focus(); return;
    }
    if (el.dataset.cs) {
      var act = el.dataset.cs, ask = $('#ask');
      if (act === 'confirm') { compose.confirmed = true; renderCompose(); $('#cs-done').focus(); say('Confirmed. It is on the board.'); }
      else if (act === 'edit') { compose.shown = false; renderCompose(); ask.focus(); ask.setSelectionRange(ask.value.length, ask.value.length); $('#ask-msg').textContent = 'Change the wording, then read it back again.'; }
      else if (act === 'cancel') { compose.shown = false; renderCompose(); ask.value = ''; grow(); ask.focus(); $('#ask-msg').textContent = 'Cancelled. Nothing was added to the board.'; }
      else if (act === 'again') { compose.shown = false; compose.confirmed = false; renderCompose(); ask.value = ''; grow(); ask.focus(); $('#ask-msg').textContent = ''; }
      return;
    }
    /* in-page links to a card: push our own entry so Close can go back the right number of steps */
    var href = el.getAttribute && el.getAttribute('href');
    if (el.tagName === 'A' && href && /^#(task|agent)=/.test(href)) {
      e.preventDefault();
      if ('#' + (current && current.key) === href) return;
      if (!current) lastFocus = el;
      history.pushState({ d: current ? depth() + 1 : 1 }, '', href);
      route(false);
      return;
    }
    /* section links while a card is open: close it, then go there */
    if (current && el.tagName === 'A' && href && href.charAt(0) === '#') {
      e.preventDefault();
      requestClose(href.slice(1));
      setTimeout(function () { scrollToId(href.slice(1)); }, 0);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (!current) return;
    if (e.key === 'Escape') { e.preventDefault(); requestClose(''); return; }
    if (e.key === 'Tab') {
      var f = $$('a[href], button:not([disabled]), [tabindex="-1"]#tc-title', tc).filter(function (x) { return x.offsetParent !== null || x.id === 'tc-title'; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  $('#ask-form').addEventListener('submit', function (e) { e.preventDefault(); readBack(); });
  $('#ask').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); readBack(); }
  });
  $('#ask').addEventListener('input', function () {
    grow();
    if (this.value.trim()) { this.removeAttribute('aria-invalid'); if (/^Type a job/.test($('#ask-msg').textContent)) $('#ask-msg').textContent = ''; }
  });
  window.addEventListener('resize', grow);

  function renderAll() {
    renderBar(); renderCast(); renderNeeds(); renderRoll(); renderWatches();
    if (current) { var y = tc.scrollTop; renderCard(current); tc.scrollTop = y; }
  }

  /* ---------- the opening titles: once, short, skippable ---------- */
  function intro() {
    if (reduce || location.hash) return;
    var body = document.body, skip = $('#skip-titles'), done = false;
    function end() {
      if (done) return; done = true;
      body.classList.remove('intro'); skip.hidden = true;
      ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (t) { window.removeEventListener(t, end); });
    }
    body.classList.add('intro'); skip.hidden = false;
    skip.addEventListener('click', end);
    ['keydown', 'pointerdown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, end, { passive: true }); });
    setTimeout(end, 1450);
  }

  /* ---------- start ---------- */
  $('#foot-note').textContent = 'Board time is held at ' + B.clock(B.now) + ' on Wednesday 9 December. Every name and number here is made up.';
  renderExamples();
  renderAll();
  intro();
  route(true);
})();
