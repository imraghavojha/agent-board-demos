/* The briefing: the board writes Raghav a letter, composed from window.BOARD, and he answers it. */
(function () {
  'use strict';
  var B = window.BOARD;
  var NOW = Date.parse(B.now);
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];

  var app = document.getElementById('app');
  var ground = document.getElementById('ground');
  var layer = document.getElementById('layer');
  var sheet2 = document.getElementById('sheet2');
  var form = document.getElementById('reply');
  var input = document.getElementById('reply-in');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var state = {
    view: 'letter',
    answers: {},        /* needs id -> { opt: index, via: 'letter' | 'reply' } */
    exchange: null,     /* { text, status: 'reading' | 'confirmed' | 'cancelled' | 'editing' | 'empty' } */
    sheet: null,        /* { kind, id } */
    sheetInPage: false,
    opener: null,
    booted: false
  };

  /* ---------- words ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function apos(s) { return s.replace(/(\w)'(\w)/g, '$1\u2019$2').replace(/'/g, '\u2019'); }
  /* straight quotes to curly; nested = the text will sit inside our own double quotes */
  function typo(s, nested) {
    s = String(s);
    s = nested ? s.replace(/"([^"]*)"/g, '\u2018$1\u2019') : s.replace(/"([^"]*)"/g, '\u201C$1\u201D');
    return esc(apos(s));
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function lc(s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
  function num(n, capital) { var w = n < WORDS.length ? WORDS[n] : String(n); return capital ? cap(w) : w; }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function list(items) {
    if (items.length < 2) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }
  function clock(iso) { return B.clock(iso); }
  function when(iso) { /* "at 15:00" | "tomorrow at 08:00" */
    var d = B.day(iso);
    return (d === 'today' ? '' : d + ' ') + 'at ' + clock(iso);
  }
  function stopAt(s) { return s.replace(/[.\s]+$/, ''); }
  function sentence(s) { s = s.trim(); return /[.?!]$/.test(s) ? s : s + '.'; }
  function leadNumber(s) { /* "2 new postings" -> "two new postings" */
    return s.replace(/^(\d+) /, function (m, d) { var n = +d; return n < WORDS.length ? WORDS[n] + ' ' : m; });
  }
  function dateline() {
    var y = +B.now.slice(0, 4), m = +B.now.slice(5, 7), d = +B.now.slice(8, 10);
    var wd = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    return wd + ' ' + d + ' ' + MONTHS[m - 1] + ', ' + clock(B.now);
  }
  function since(iso) { return B.dur(NOW - Date.parse(iso)); }

  /* ---------- links ---------- */
  function findAgent(key) {
    for (var i = 0; i < B.agents.length; i++) {
      var a = B.agents[i];
      if (a.id === key || a.name === key) return a;
    }
    return null;
  }
  function agentLink(key) {
    var a = findAgent(key);
    return a ? '<a class="ref" href="#agent=' + esc(a.id) + '">' + esc(a.name) + '</a>' : esc(key);
  }
  function taskLink(t, label) {
    return '<a class="ref" href="#task=' + esc(t.id) + '">' + (label == null ? esc(t.title) : label) + '</a>';
  }
  function watchLink(w, label) {
    return '<a class="ref" href="#watch=' + esc(w.id) + '">' + (label == null ? esc(w.name) : label) + '</a>';
  }
  function idLink(kind, id) { return '<a class="ref id" href="#' + kind + '=' + esc(id) + '">' + esc(id) + '</a>'; }
  function subject(t) { return t.title.replace(/^Research /, ''); }
  function watchOf(t) {
    var m = /Watch (W-\d+)/.exec(t.from || '');
    return m ? B.watch(m[1]) : null;
  }
  function needFor(taskId) {
    for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].taskId === taskId) return B.needsMe[i];
    return null;
  }
  /* wrap the first mention of a task's subject in a link */
  function linkSubject(text, t) {
    var subj = subject(t), safe = typo(text), at = safe.indexOf(esc(subj));
    if (at < 0) return safe;
    return safe.slice(0, at) + taskLink(t, esc(subj)) + safe.slice(at + esc(subj).length);
  }

  /* ---------- margin notes ---------- */
  function note(html, cls) { return '<span class="n' + (cls ? ' ' + cls : '') + '">' + html + '</span>'; }
  function mark(text) { return note(esc(text), 'mark'); }
  function row(text, margin, opts) {
    opts = opts || {};
    return '<div class="row' + (opts.cls ? ' ' + opts.cls : '') + '"' + (opts.id ? ' id="' + opts.id + '"' : '') +
      (opts.tab ? ' tabindex="-1"' : '') + '><div class="t">' + text + '</div><div class="m">' + (margin || '') + '</div></div>';
  }

  /* ---------- needs me ---------- */
  var firstRun = (/\((\d\d:\d\d)\)/.exec(B.compose.understood.every) || [])[1];
  function needsSorted() {
    return B.needsMe.slice().sort(function (a, b) { return Date.parse(a.since) - Date.parse(b.since); });
  }
  function openNeeds() { return needsSorted().filter(function (n) { return !state.answers[n.id]; }); }
  function isEditOption(n, i) { return n.kind === 'confirm' && n.options[i] === 'Edit'; }

  var SETTLED = {
    'N-1': ['You chose Orrin Biosciences. 004 will research it.',
            'You chose Orrin Maps. 004 will research it.',
            'You asked for both. 004 will research each Orrin in turn.'],
    'N-2': ['You chose Tuesday 10:00. Vesper will send the reply.',
            'You chose Thursday 15:30. Vesper will send the reply.',
            'You asked to see the draft first. Vesper will leave it in your Documents and send nothing until you say.'],
    'N-3': ['You gave the Fennel Gym terms to Vesper. It can sign in as you, and will try when it next checks in.',
            'You asked for another try. The task goes back to the open queue for any worker.',
            'You dropped the Fennel Gym terms. Nothing more will be tried.'],
    'N-4': ['You chose to send Lantern Systems with a headcount of 50. The page\u2019s own words go with it as the source.',
            'You chose to send Lantern Systems without a headcount.',
            'You sent Lantern Systems back to 003 to find a number it can quote.'],
    'N-5': ['You confirmed the Pinecrest watch. Its first run is at ' + firstRun + '.', null,
            'You discarded the Pinecrest watch. Nothing was started.']
  };
  function settledText(n) {
    var a = state.answers[n.id];
    if (!a) return '';
    if (a.via === 'reply') return 'You confirmed the Pinecrest watch from your reply below. Its first run is at ' + firstRun + '.';
    var s = SETTLED[n.id] && SETTLED[n.id][a.opt];
    return s || 'You chose \u201C' + n.options[a.opt] + '\u201D.';
  }
  function settleTitle(n) { return n.title.replace(/^(Gave up|Refused|Confirm): /, ''); }

  function needLead(n) {
    var t = B.task(n.taskId), subj = settleTitle(n);
    switch (n.kind) {
      case 'question': return agentLink(n.from) + ' writes: \u201C' + typo(n.body, true) + '\u201D';
      case 'gave_up': return 'I had to give up on the ' + taskLink(t, esc(subj)) + '. ' + typo(n.body);
      case 'refused': return 'The ' + taskLink(t, esc(subj)) + ' came back refused. ' + typo(n.body);
      case 'confirm': return 'At ' + clock(n.since) + ' you asked me to ' + taskLink(t, esc(subj)) +
        '. I have a reading of it, and nothing starts until you confirm. <a class="ref" href="#compose">See the reading</a>.';
      default: return '<strong>' + typo(n.title) + '</strong> ' + typo(n.body);
    }
  }
  function choices(n) {
    return '<div class="choices" role="group" aria-label="' + esc('Answer: ' + n.title) + '">' +
      n.options.map(function (o, i) {
        return '<button type="button" class="choice" data-answer="' + n.id + ':' + i + '">' + esc(o) + '</button>';
      }).join('') + '</div>';
  }
  function needMargin(n) {
    var t = B.task(n.taskId);
    var from = n.from === 'Board' ? 'From the board' : 'From ' + (findAgent(n.from) ? agentLink(n.from) : esc(lc(n.from)));
    return mark('Waiting on you') + note('Since ' + clock(n.since) + ', ' + since(n.since)) + note(from) +
      note('Task ' + idLink('task', t.id));
  }
  function needBlock(n, where) {
    var a = state.answers[n.id];
    var id = where + '-' + n.id;
    if (a) {
      return row('<div class="settled-line"><p><s>' + typo(n.title) + '</s> ' + esc(settledText(n)) + '</p>' +
        '<button type="button" class="undo" data-undo="' + n.id + '">Undo</button></div>',
        note('Answered ' + clock(B.now)) + note('Task ' + idLink('task', n.taskId)), { cls: 'item settled', id: id, tab: true });
    }
    return row('<p>' + needLead(n) + '</p>' + choices(n), needMargin(n), { cls: 'item open', id: id, tab: true });
  }

  function opening() {
    var open = openNeeds(), done = B.needsMe.length - open.length;
    if (!open.length) {
      return 'Nothing needs you now. You have answered all ' + num(B.needsMe.length) +
        ' things I had for you this afternoon, and the rest is in hand. I will write again if that changes.';
    }
    var oldest = open[0];
    if (!done) {
      return num(open.length, true) + ' ' + plural(open.length, 'thing is', 'things are') + ' waiting for you, the oldest since ' +
        clock(oldest.since) + '. The choices are under each; answer here and I will pass it on.';
    }
    return num(open.length, true) + ' ' + plural(open.length, 'thing is', 'things are') + ' still waiting for you, ' +
      (open.length === 1 ? 'since ' : 'the oldest since ') + clock(oldest.since) + '. You have settled ' + num(done) + '.';
  }

  /* ---------- in hand ---------- */
  function doing(a) {
    var s = a.now, t = a.taskId && B.task(a.taskId);
    var body = t ? linkSubject(s, t) : typo(s);
    if (/^\w+ing\b/.test(s)) return agentLink(a.id) + ' is ' + lc(body);
    if (/^(Second|Third) attempt/.test(s)) return agentLink(a.id) + ' is on its ' + lc(body);
    return agentLink(a.id) + ': ' + body;
  }
  function inHand() {
    var out = [];
    var workers = B.agents.filter(function (a) { return a.kind === 'worker'; });
    var busy = workers.filter(function (a) { return a.state === 'working'; });
    var waiting = workers.filter(function (a) { return a.state === 'waiting'; });
    var asleep = workers.filter(function (a) { return a.state === 'asleep'; });
    var offline = workers.filter(function (a) { return a.state === 'offline'; });
    var queued = B.tasks.filter(function (t) { return t.state === 'queued'; });

    if (busy.length) {
      var p = num(busy.length, true) + ' ' + plural(busy.length, 'worker is', 'workers are') + ' busy. ' +
        busy.map(doing).join(' ');
      var m = busy.map(function (a) {
        var t = B.task(a.taskId);
        return note(esc(a.name) + ' \u00B7 ' + idLink('task', t.id) + ', held until ' + clock(t.leaseUntil));
      }).join('');
      out.push(row('<p>' + p + '</p>', m));
    }

    var p2 = [], m2 = [];
    waiting.forEach(function (a) {
      var t = B.task(a.taskId), n = needFor(t.id);
      if (n && !state.answers[n.id]) {
        p2.push(agentLink(a.id) + ' has stopped on ' + taskLink(t, esc(subject(t))) + ' until you answer its question above.');
      } else {
        p2.push(agentLink(a.id) + ' has your answer on ' + taskLink(t, esc(subject(t))) + ' and carries on when it next checks in.');
      }
      m2.push(note(esc(a.name) + ' waiting since ' + clock(a.since)));
    });
    if (asleep.length) {
      var names = asleep.map(function (a) { return agentLink(a.id); });
      var wakes = asleep.map(function (a) { return (asleep.length > 1 ? esc(a.name) + ' ' : '') + 'at ' + clock(a.nextWake); });
      p2.push(asleep.length === 1
        ? names[0] + ' is asleep and wakes ' + wakes[0] + '.'
        : list(names) + ' are asleep; ' + list(asleep.map(function (a, i) { return esc(a.name) + (i ? '' : ' wakes') + ' at ' + clock(a.nextWake); })) + '.');
      asleep.forEach(function (a) { m2.push(note(esc(a.name) + ' wakes ' + B.until(a.nextWake).replace(/^in /, 'in '))); });
    }
    if (queued.length) {
      var w = watchOf(queued[0]);
      var sameSource = queued.every(function (t) { return t.from === queued[0].from && t.created === queued[0].created; });
      var links = queued.map(function (t) { return taskLink(t, esc(subject(t))); });
      p2.push(num(queued.length, true) + ' ' + plural(queued.length, 'job is', 'jobs are') + ' waiting for whichever worker wakes first: ' +
        list(links) + (sameSource && w ? ', ' + (queued.length > 1 ? 'both ' : '') + 'found by ' + watchLink(w, 'the ' + esc(lc(w.name)) + ' watch') + ' at ' + clock(queued[0].created) : '') + '.');
    }
    offline.forEach(function (a) {
      p2.push(agentLink(a.id) + (a.lastCheckIn ? ' has not checked in since ' + clock(a.lastCheckIn) + '.' :
        ' has never checked in. Its computer is set up, but it has not connected to the board yet.'));
      m2.push(mark(a.lastCheckIn ? 'Silent' : 'Never connected') + note(esc(a.name) + ', no check-ins'));
    });
    if (p2.length) out.push(row('<p>' + p2.join(' ') + '</p>', m2.join('')));
    return out.join('');
  }

  function vesperPara() {
    var v = B.agent('vesper');
    var t = v.taskId && B.task(v.taskId), n = t && needFor(t.id);
    var p = agentLink('vesper') + ' is apart from the others. It holds your ' + list(v.access) +
      ', so it takes only what you give it by name; no worker takes its jobs, and it takes none of theirs.';
    if (t && n && !state.answers[n.id]) {
      var parts = v.now.split(/\.\s+/);
      var did = /^[A-Z][a-z]+ed\b/.test(parts[0]) ? 'It has ' + lc(linkSubject(stopAt(parts[0]), t)) : linkSubject(stopAt(parts[0]), t);
      p += ' ' + did + (parts[1] ? ' and is ' + lc(typo(stopAt(parts[1]))) : '') + '.';
    } else if (t) {
      p += ' It has your answer on ' + taskLink(t, 'the ' + esc(lc(t.title.split(' about ')[0]))) + ' and will act on it when it next checks in.';
    }
    var done = B.tasks.filter(function (x) { return x.agent === 'vesper' && x.state === 'done'; });
    done.forEach(function (x) {
      var r = x.result && x.result.title, m = /^Book (.+?) for /.exec(x.title);
      if (r && /^Booked: /.test(r) && m) {
        p += ' Earlier today it ' + taskLink(x, 'booked ' + esc(m[1])) + ' for ' + esc(r.replace(/^Booked: /, '')) + ', and put it on your calendar.';
      } else {
        p += ' Earlier today it finished ' + taskLink(x) + '.';
      }
    });
    p += ' To hand it something, begin your line with \u201CVesper:\u201D.';
    var m = note('Holds ' + esc(list(v.access))) + note('Last checked in ' + clock(v.lastCheckIn)) +
      note(esc(num(v.doneToday, true)) + ' done today');
    return row('<p>' + p + '</p>', m, { cls: 'vesper' });
  }

  /* ---------- watches ---------- */
  function everyPhrase(e) { return 'every ' + e.replace(', ', ' at '); }
  function watchesParas() {
    var out = [];
    var ok = B.watches.filter(function (w) { return w.health === 'ok'; });
    var late = B.watches.filter(function (w) { return w.health === 'late'; });
    var paused = B.watches.filter(function (w) { return w.health === 'paused'; });
    var p = num(B.watches.length, true) + ' ' + plural(B.watches.length, 'watch is', 'watches are') + ' standing. ';
    var m = [];
    p += ok.map(function (w) {
      return watchLink(w) + ' is checked ' + esc(everyPhrase(w.every)) + '. At ' + clock(w.lastRun) + ' it found ' +
        typo(sentence(lc(leadNumber(w.lastFound)))) + ' Next run ' + esc(when(w.nextRun)) + '.';
    }).join(' ');
    ok.forEach(function (w) { m.push(note(idLink('watch', w.id) + ' next ' + esc(when(w.nextRun)))); });
    out.push(row('<p>' + p + '</p>', m.join('')));

    late.forEach(function (w) {
      var last = /^Nothing new/.test(w.lastFound) ? 'Its last run, at ' + clock(w.lastRun) + ', found nothing new.' : 'At ' + clock(w.lastRun) + ': ' + typo(w.lastFound);
      out.push(row('<p>' + watchLink(w) + ' is late. ' + typo(w.warning) + ' ' + last + '</p>',
        mark('Late') + note(idLink('watch', w.id) + ' unclaimed since ' + clock(w.waitingSince)) + note(since(w.waitingSince) + ' and counting'),
        { cls: 'flagged' }));
    });

    if (paused.length) {
      var pp = paused.map(function (w) {
        var n = needForWatch(w);
        var a = n && state.answers[n.id];
        if (a && SETTLED[n.id] && a.opt === 2) return watchLink(w) + ' was discarded at your word; it will not run.';
        if (a) return watchLink(w) + ' starts at ' + firstRun + ', now that you have confirmed it.';
        return watchLink(w) + ' is paused until you confirm it' + (n ? ', above' : '') + '.';
      }).join(' ');
      out.push(row('<p>' + pp + '</p>', paused.map(function (w) { return note(idLink('watch', w.id) + ' paused'); }).join('')));
    }
    return out.join('');
  }
  function needForWatch(w) {
    if (w.name !== B.compose.understood.name) return null;
    for (var i = 0; i < B.needsMe.length; i++) if (B.needsMe[i].kind === 'confirm') return B.needsMe[i];
    return null;
  }

  /* ---------- today ---------- */
  function todayParas() {
    var out = [];
    var done = B.tasks.filter(function (t) { return t.state === 'done'; })
      .sort(function (a, b) { return Date.parse(b.finished) - Date.parse(a.finished); });
    var items = done.map(function (t) {
      return '<cite>' + taskLink(t) + '</cite> (' + esc(findAgent(t.agent).name) + ', ' + clock(t.finished) + ')';
    });
    out.push(row('<p>' + num(done.length, true) + ' ' + plural(done.length, 'job', 'jobs') + ' finished today, latest first: ' + list(items) + '.</p>',
      note(done.map(function (t) { return idLink('task', t.id); }).join(', '))));

    var retrying = B.tasks.filter(function (t) { return t.state === 'retrying'; });
    var bad = B.tasks.filter(function (t) { return t.state === 'gave_up' || t.state === 'refused'; });
    var total = retrying.length + bad.length;
    if (!total) return out.join('');
    var p = num(total, true) + ' went wrong. ';
    var m = [];
    retrying.forEach(function (t) {
      p += taskLink(t) + ' has failed ' + (t.attempt === 2 ? 'twice' : num(t.attempt) + ' times') + ', most recently with ' +
        agentLink(t.lastAgent) + '. ' + typo(t.error) + ' It goes out again at ' + clock(t.retryAt) +
        (t.attempt + 1 === 3 ? ', its third and last attempt.' : ', attempt ' + (t.attempt + 1) + ' of 3.') + ' ';
      m.push(mark('Went wrong') + note(idLink('task', t.id) + ' retries at ' + clock(t.retryAt)));
    });
    if (bad.length) {
      var openOnes = bad.filter(function (t) { var n = needFor(t.id); return n && !state.answers[n.id]; });
      var desc = bad.map(function (t) {
        return 'the ' + taskLink(t, esc(t.state === 'refused' ? subject(t) + ' result' : settleTitle(needFor(t.id) || { title: t.title }))) +
          (t.state === 'refused' ? ', refused by the research notebook' : ', given up after three attempts');
      });
      if (openOnes.length === bad.length) p += 'You have the other ' + num(bad.length) + ' above: ' + list(desc) + '.';
      else if (!openOnes.length) p += 'The other ' + num(bad.length) + ' you have settled: ' + list(desc) + '.';
      else p += 'Of the other ' + num(bad.length) + ', ' + list(desc) + ', one still waits for you above.';
      bad.forEach(function (t) { m.push(note(idLink('task', t.id) + (t.state === 'refused' ? ' refused ' + clock(t.finished) : ' given up'))); });
    }
    out.push(row('<p>' + p.trim() + '</p>', m.join(''), { cls: 'flagged' }));
    return out.join('');
  }

  /* ---------- the exchange at the foot ---------- */
  function exchangeHTML() {
    var x = state.exchange;
    if (!x) return '';
    var u = B.compose.understood;
    var out = '<section class="corr" id="exchange" aria-labelledby="exchange-h"><h2 class="sr" id="exchange-h">Your reply</h2>';
    if (x.status === 'empty') {
      out += row('<p>There was nothing on the line to read. Write the job the way you would say it to someone: what to look at, how often, and what you want back.</p>',
        note('The board, ' + clock(B.now)), { id: 'exchange-answer', tab: true });
      return out + '</section>';
    }
    out += row('<p class="his"><span class="who">Raghav</span> ' + typo(x.text) + '</p>', note(clock(B.now)));
    if (x.status === 'reading') {
      var fields = [
        ['Kind', u.type], ['Name', u.name], ['Watches', u.watches], ['Looking for', u.lookingFor], ['How often', u.every],
        ['What to do', u.instructions], ['Records', list(u.resultFields)], ['Who can take it', u.whoCanTakeIt],
        ['Result goes to', u.delivery], ['Not sure about', u.unsure]
      ];
      var dl = '<dl class="reading">' + fields.map(function (f) {
        return '<div' + (f[0] === 'Not sure about' ? ' class="doubt"' : '') + '><dt>' + esc(f[0]) + '</dt><dd>' + typo(f[1]) + '</dd></div>';
      }).join('') + '</dl>';
      out += row('<p>I read that as ' + (/^[AEIOU]/.test(u.type) ? 'an ' : 'a ') + esc(lc(u.type)) + ' called <em>' + esc(u.name) +
        '</em>. Here is all of it; nothing starts until you confirm.</p>' + dl +
        '<div class="choices" role="group" aria-label="Your answer to the reading">' +
        '<button type="button" class="choice primary" data-ex="confirm">Confirm</button>' +
        '<button type="button" class="choice" data-ex="edit">Edit</button>' +
        '<button type="button" class="choice" data-ex="cancel">Cancel</button></div>' +
        '<p class="fine">This demo always gives the same reading, whatever you write.</p>',
        mark('Not on the board yet') + note('Nothing starts until you confirm'), { id: 'exchange-answer', tab: true, cls: 'answer' });
    } else if (x.status === 'confirmed') {
      out += row('<div class="settled-line"><p>Confirmed. <em>' + esc(u.name) + '</em> is on the board as a ' + esc(lc(u.type)) +
        '. The first run is at ' + firstRun + ', and any worker may take it.</p><button type="button" class="undo" data-ex="undo">Undo</button></div>',
        note('Confirmed ' + clock(B.now)), { id: 'exchange-answer', tab: true, cls: 'settled' });
    } else if (x.status === 'cancelled') {
      out += row('<div class="settled-line"><p>Cancelled. Nothing was added to the board.</p><button type="button" class="undo" data-ex="undo">Undo</button></div>',
        note('Cancelled ' + clock(B.now)), { id: 'exchange-answer', tab: true, cls: 'settled' });
    } else if (x.status === 'editing') {
      out += row('<p>Your line is back in the box below. Change it and send it again, and I will read it afresh.</p>',
        note('Editing'), { id: 'exchange-answer', tab: true });
    }
    return out + '</section>';
  }

  /* ---------- the letter ---------- */
  function letter() {
    var needs = needsSorted();
    var examples = B.compose.examples.map(function (e, i) {
      return '<li><button type="button" class="example" data-example="' + i + '">\u201C' + typo(e, true) + '\u201D</button></li>';
    }).join('');
    return '<article class="sheet letter" aria-label="Letter of ' + esc(dateline()) + '">' +
      row('<p class="dateline"><time datetime="' + esc(B.now) + '">' + esc(dateline()) + '</time></p><p class="salutation">' + esc(B.owner.name) + ',</p>', '', { cls: 'head' }) +
      '<section class="part" id="needs" tabindex="-1" aria-labelledby="h-needs"><h2 class="shead" id="h-needs">For you</h2>' +
        row('<p class="opening">' + esc(opening()) + '</p>', '', { cls: 'lead' }) +
        needs.map(function (n) { return needBlock(n, 'letter'); }).join('') +
      '</section>' +
      '<section class="part" aria-labelledby="h-hand"><h2 class="shead" id="h-hand">In hand</h2>' + inHand() + '</section>' +
      '<section class="part" aria-labelledby="h-vesper"><h2 class="shead" id="h-vesper">Vesper</h2>' + vesperPara() + '</section>' +
      '<section class="part" aria-labelledby="h-watch"><h2 class="shead" id="h-watch">Watches</h2>' + watchesParas() + '</section>' +
      '<section class="part" aria-labelledby="h-today"><h2 class="shead" id="h-today">Today</h2>' + todayParas() + '</section>' +
      row('<p class="signoff">The board</p>', note('Written ' + clock(B.now)), { cls: 'sign' }) +
      row('<p class="ps"><span class="smallcap">P.S.</span> Write back on the line below, as you would to a person. For instance:</p><ul class="examples">' + examples + '</ul>', '', { cls: 'ps-row' }) +
      exchangeHTML() +
      '</article>';
  }

  /* ---------- the ledger ---------- */
  var TASK_ORDER = [
    ['confirm', 'Waiting for your confirmation'], ['waiting', 'Waiting on you'], ['working', 'Being worked on'],
    ['queued', 'Waiting for a worker'], ['retrying', 'Failed, will retry'], ['refused', 'Refused where it was sent'],
    ['gave_up', 'Given up'], ['done', 'Done']
  ];
  function td(label, html, cls) { return '<td data-label="' + esc(label) + '"' + (cls ? ' class="' + cls + '"' : '') + '><span class="cell">' + html + '</span></td>'; }
  function agentState(a) {
    switch (a.state) {
      case 'working': return 'Working';
      case 'asleep': return 'Asleep';
      case 'waiting': return 'Waiting for you';
      case 'offline': return 'Never connected';
      default: return cap(a.state);
    }
  }
  function taskWhere(t) {
    switch (t.state) {
      case 'working': return agentLink(t.agent) + ', held until ' + clock(t.leaseUntil);
      case 'waiting': return agentLink(t.agent) + ', asked you';
      case 'queued': return 'Any worker';
      case 'retrying': return 'Again at ' + clock(t.retryAt) + ', attempt ' + (t.attempt + 1) + ' of 3';
      case 'gave_up': return 'Three attempts, last by ' + agentLink(t.lastAgent);
      case 'refused': return agentLink(t.agent) + ' at ' + clock(t.finished) + '; refused';
      case 'done': return agentLink(t.agent) + ' at ' + clock(t.finished);
      case 'confirm': return 'Not started';
      default: return '';
    }
  }
  function taskOutcome(t) {
    if (t.error) return typo(t.error);
    if (t.result && t.result.kind === 'company') {
      return t.result.fields.map(function (f) { return f.label === 'Name' || f.label === 'Domain' ? '' : esc(f.label) + ': ' + typo(f.value); })
        .filter(Boolean).join('; ');
    }
    if (t.result && t.result.kind === 'report') return '<em>' + typo(t.result.title) + '</em>';
    return typo(t.progress);
  }
  function ledger() {
    var h = '<article class="sheet ledger" aria-labelledby="ledger-h">' +
      '<header class="ledger-head"><h1 id="ledger-h">The ledger</h1><p>Everything on the board at ' + esc(dateline()) +
      '. The letter summarises; this is complete.</p></header>';

    /* needs */
    var open = openNeeds().length;
    h += '<section class="lsec" id="l-needs"><h2>For you <span class="count">' + open + ' open of ' + B.needsMe.length + '</span></h2>' +
      '<table><thead><tr><th scope="col">Since</th><th scope="col">Item</th><th scope="col">From</th><th scope="col">Task</th><th scope="col">State</th></tr></thead><tbody>' +
      needsSorted().map(function (n) {
        var a = state.answers[n.id];
        return '<tr' + (a ? '' : ' class="hot"') + '>' + td('Since', clock(n.since), 'num') + td('Item', '<span class="first">' + typo(n.title) + '</span>') +
          td('From', findAgent(n.from) ? agentLink(n.from) : esc(n.from)) + td('Task', idLink('task', n.taskId)) +
          td('State', a ? esc(settledText(n)) : '<span class="flag">Waiting on you</span> ' + n.options.map(function (o, i) {
            return '<button type="button" class="choice small" data-answer="' + n.id + ':' + i + '">' + esc(o) + '</button>';
          }).join('')) + '</tr>';
      }).join('') + '</tbody></table></section>';

    /* agents */
    h += '<section class="lsec" id="l-agents"><h2>Agents <span class="count">' + B.agents.length + '</span></h2>' +
      '<table><thead><tr><th scope="col">Agent</th><th scope="col">State</th><th scope="col">Doing</th><th scope="col">Task</th><th scope="col" class="num">Checked in</th><th scope="col" class="num">Wakes</th><th scope="col" class="num">Done today</th></tr></thead><tbody>' +
      B.agents.map(function (a) {
        return '<tr' + (a.kind === 'principal' ? ' class="principal"' : '') + (a.state === 'offline' ? ' class="hot"' : '') + '>' +
          td('Agent', '<span class="first">' + agentLink(a.id) + '</span>' + (a.kind === 'principal' ? '<span class="sub">Holds ' + esc(list(a.access)) + '. Takes only work you give it.</span>' : '')) +
          td('State', a.state === 'offline' ? '<span class="flag">' + agentState(a) + '</span>' : esc(agentState(a)) + (a.since ? ' since ' + clock(a.since) : '')) +
          td('Doing', typo(a.now)) +
          td('Task', a.taskId ? idLink('task', a.taskId) : '\u2013') +
          td('Checked in', a.lastCheckIn ? clock(a.lastCheckIn) + ' <span class="sub-i">' + B.ago(a.lastCheckIn) + '</span>' : 'Never', 'num') +
          td('Wakes', a.nextWake ? clock(a.nextWake) : '\u2013', 'num') +
          td('Done today', String(a.doneToday), 'num') + '</tr>';
      }).join('') + '</tbody></table></section>';

    /* tasks */
    h += '<section class="lsec" id="l-tasks"><h2>Tasks <span class="count">' + B.tasks.length + '</span></h2>';
    TASK_ORDER.forEach(function (g) {
      var ts = B.tasks.filter(function (t) { return t.state === g[0]; });
      if (!ts.length) return;
      h += '<h3>' + esc(g[1]) + ' <span class="count">' + ts.length + '</span></h3>' +
        '<table><thead><tr><th scope="col">Task</th><th scope="col">What</th><th scope="col">Who, when</th><th scope="col">Where it stands</th><th scope="col">From</th></tr></thead><tbody>' +
        ts.map(function (t) {
          var hot = /retrying|gave_up|refused/.test(t.state);
          return '<tr' + (hot ? ' class="hot"' : '') + '>' + td('Task', idLink('task', t.id), 'num') +
            td('What', '<span class="first">' + taskLink(t) + '</span>' + (t['for'] === 'vesper' ? '<span class="sub">For Vesper only</span>' : '')) +
            td('Who, when', taskWhere(t)) + td('Where it stands', taskOutcome(t)) +
            td('From', watchOf(t) ? watchLink(watchOf(t), esc(watchOf(t).id)) : typo(t.from)) + '</tr>';
        }).join('') + '</tbody></table>';
    });
    h += '</section>';

    /* watches */
    h += '<section class="lsec" id="l-watches"><h2>Watches <span class="count">' + B.watches.length + '</span></h2>' +
      '<table><thead><tr><th scope="col">Watch</th><th scope="col">Every</th><th scope="col" class="num">Last</th><th scope="col" class="num">Next</th><th scope="col">Found</th><th scope="col" class="num">Today</th></tr></thead><tbody>' +
      B.watches.map(function (w) {
        var next = w.health === 'late' ? '<span class="flag">Unclaimed</span>' : w.health === 'paused' ? 'Paused' : esc(when(w.nextRun).replace(/^at /, ''));
        return '<tr' + (w.health === 'late' ? ' class="hot"' : '') + '>' +
          td('Watch', '<span class="first">' + idLink('watch', w.id) + ' ' + watchLink(w) + '</span><span class="sub">' + esc(w.target) + '</span>') +
          td('Every', esc(w.every)) + td('Last', w.lastRun ? clock(w.lastRun) : 'Never', 'num') + td('Next', next, 'num') +
          td('Found', (w.warning ? '<span class="flag">' + typo(w.warning) + '</span> ' : '') + typo(w.lastFound)) +
          td('Today', w.today.runs + ' ' + plural(w.today.runs, 'run', 'runs') + ', ' + w.today.found + ' found', 'num') + '</tr>';
      }).join('') + '</tbody></table></section>';

    /* events */
    h += '<section class="lsec" id="l-events"><h2>The day so far <span class="count">' + B.events.length + ' events</span></h2>' +
      '<table class="events"><thead><tr><th scope="col" class="num">Time</th><th scope="col">Who</th><th scope="col">What</th></tr></thead><tbody>' +
      B.events.map(function (e) {
        var who = findAgent(e.who) ? agentLink(e.who) : B.watch(e.who) ? watchLink(B.watch(e.who), esc(e.who)) : esc(e.who);
        return '<tr>' + td('Time', clock(e.at), 'num') + td('Who', who) + td('What', typo(e.text)) + '</tr>';
      }).join('') + '</tbody></table></section>';

    return h + '</article>';
  }

  /* ---------- the second sheet ---------- */
  function sheetHead(kicker, title) {
    return '<div class="s2-bar"><p class="kicker">' + kicker + '</p><button type="button" class="close" data-close>Close</button></div>' +
      '<h2 class="s2-title" id="sheet2-title">' + title + '</h2>';
  }
  function stateLine(t) {
    switch (t.state) {
      case 'done': return 'Done at ' + clock(t.finished) + ' by ' + agentLink(t.agent) + '. ' + typo(t.progress);
      case 'working': return agentLink(t.agent) + ' has it, held until ' + clock(t.leaseUntil) + (t.attempt > 1 ? ', on attempt ' + t.attempt : '') + '. ' + typo(t.progress);
      case 'waiting': return agentLink(t.agent) + ' stopped to ask you something. ' + typo(t.progress);
      case 'queued': return 'Waiting for a worker since ' + clock(t.created) + '. ' + typo(t.progress);
      case 'retrying': return 'Failed on attempt ' + t.attempt + ' of 3, last with ' + agentLink(t.lastAgent) + '. It is offered again at ' + clock(t.retryAt) + '.';
      case 'gave_up': return 'Given up after three attempts, the last with ' + agentLink(t.lastAgent) + '.';
      case 'refused': return 'Written by ' + agentLink(t.agent) + ' at ' + clock(t.finished) + ', and refused where it was sent.';
      case 'confirm': return 'Waiting for you to confirm what the board understood. <a class="ref" href="#compose" data-swap>See the reading</a>.';
      default: return typo(t.progress);
    }
  }
  function stateWord(t) {
    for (var i = 0; i < TASK_ORDER.length; i++) if (TASK_ORDER[i][0] === t.state) return TASK_ORDER[i][1];
    return t.state;
  }
  function resultHTML(t) {
    var r = t.result;
    if (!r) return '';
    var h = '<section class="s2-part" aria-labelledby="res-h"><h3 class="s2-h" id="res-h">' + (t.state === 'refused' ? 'The result that was refused' : 'The result') + '</h3>';
    if (r.kind === 'company') {
      var bad = r.fields.filter(function (f) { return f.problem; });
      h += row('<table class="fields"><tbody>' + r.fields.map(function (f) {
        return '<tr' + (f.problem ? ' class="problem"' : '') + '><th scope="row">' + esc(f.label) + '</th><td>' + typo(f.value) +
          (f.problem ? ' <span class="flag">Refused</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>',
        bad.length ? mark('Refused') + note(typo(t.error.replace(/^Refused by the research notebook: /, 'The notebook wants a number: '))) : note(r.fields.length + ' fields'));
      h += r.facts.map(function (f) {
        return row('<figure class="fact"><figcaption>' + typo(f.claim) + '</figcaption><blockquote><p>\u201C' + typo(f.quote, true) + '\u201D</p></blockquote>' +
          '<p class="source">' + esc(f.source) + '</p></figure>', note('Source') + note(esc(f.source.split('/')[0])));
      }).join('');
    } else if (r.kind === 'report') {
      h += row('<p class="report-title"><em>' + typo(r.title) + '</em></p>' + r.paragraphs.map(function (p) { return '<p>' + typo(p) + '</p>'; }).join(''),
        r.sources.length ? note('Sources') + r.sources.map(function (s) { return note(esc(s)); }).join('') : note('No sources needed'));
    }
    return h + '</section>';
  }
  function canDo(t) {
    var n = needFor(t.id);
    if (!n) return '';
    var h = '<section class="s2-part" aria-labelledby="do-h"><h3 class="s2-h" id="do-h">What you can do</h3>';
    if (state.answers[n.id]) return h + needBlock(n, 'sheet') + '</section>';
    var lead = {
      gave_up: 'A worker cannot get past the member login. Vesper can, because it signs in as you; or you can send it round once more, or let it go.',
      refused: 'Choose how it goes back to the research notebook.',
      question: 'Answer the question and the work carries on.',
      confirm: 'Confirm the reading, change it, or discard it.'
    }[n.kind] || '';
    return h + row('<p>' + esc(lead) + '</p>' + choices(n), mark('Waiting on you') + note('Since ' + clock(n.since)), { cls: 'item open', id: 'sheet-' + n.id, tab: true }) + '</section>';
  }
  function taskSheet(t) {
    var d = B.detail.taskId === t.id ? B.detail : B.detailFailed.taskId === t.id ? B.detailFailed : null;
    var h = sheetHead('Task ' + esc(t.id) + ' \u00B7 ' + esc(stateWord(t)), typo(t.title));
    var margin = note(t['for'] === 'vesper' ? 'For Vesper only' : 'For any worker') + note('Created ' + clock(t.created)) +
      (watchOf(t) ? note('From ' + watchLink(watchOf(t), esc(watchOf(t).id))) : note('From ' + typo(lc(t.from))));
    var flagged = /retrying|gave_up|refused/.test(t.state);
    h += row('<p class="s2-lead">' + stateLine(t) + '</p>', (flagged ? mark(t.state === 'refused' ? 'Refused' : t.state === 'gave_up' ? 'Given up' : 'Failed') : '') + margin, { cls: flagged ? 'flagged' : '' });

    if (d) {
      h += '<section class="s2-part" aria-labelledby="ins-h"><h3 class="s2-h" id="ins-h">The instruction</h3>' +
        row('<blockquote class="instruction"><p>\u201C' + typo(d.instructions, true) + '\u201D</p></blockquote>',
          (d.origin.watch ? note('From ' + watchLink(B.watch(d.origin.watch), esc(d.origin.watch))) + note(typo(d.origin.item)) : note(typo(d.origin.item))) +
          (d.origin.url ? note(esc(d.origin.url)) : '') + note('Goes to: ' + esc(lc(d.delivery)))) + '</section>';
      h += '<section class="s2-part" aria-labelledby="tl-h"><h3 class="s2-h" id="tl-h">What happened</h3><ol class="account">' +
        d.timeline.map(function (e) {
          var bad = /Failed|Gave up/.test(e.what);
          var who = findAgent(e.who) ? agentLink(e.who) : esc(e.who);
          return '<li>' + row('<p><span class="what">' + esc(e.what) + '.</span> ' + typo(e.text) + '</p>',
            (bad ? mark(e.what) : '') + note('<time datetime="' + esc(e.at) + '">' + clock(e.at) + '</time> \u00B7 ' + who), { cls: bad ? 'flagged' : '' }) + '</li>';
        }).join('') + '</ol></section>';
    } else {
      h += '<section class="s2-part" aria-labelledby="ins-h"><h3 class="s2-h" id="ins-h">Where it stands</h3>' +
        row('<p>' + typo(t.progress) + '</p>' + (t.error && t.state !== 'refused' ? '<p class="err">' + typo(t.error) + '</p>' : ''),
          note(t.attempt ? 'Attempt ' + t.attempt + (t.state === 'retrying' || t.state === 'gave_up' ? ' of 3' : '') : 'Not yet attempted')) +
        '<p class="fine">The board keeps a step-by-step account only for some tasks. For this one it has the latest note.</p></section>';
    }
    if (t.state === 'gave_up' && t.error) {
      h += '<section class="s2-part" aria-labelledby="sum-h"><h3 class="s2-h" id="sum-h">In short</h3>' +
        row('<p>' + typo(t.error) + '</p>', mark('Given up')) + '</section>';
    }
    h += resultHTML(t) + canDo(t);
    if (t.state === 'confirm') {
      h += '<section class="s2-part"><h3 class="s2-h">What you can do</h3>' + row('<p>The reading is at the foot of the letter. <a class="ref" href="#compose" data-swap>Open it</a>.</p>', '') + '</section>';
    }
    return h;
  }
  function agentSheet(a) {
    var principal = a.kind === 'principal';
    var h = sheetHead(principal ? 'The principal agent' : 'Worker ' + esc(a.id) + ' of 001 to 007', esc(a.name));
    var lead = principal
      ? 'Vesper holds your ' + esc(list(a.access)) + '. It takes only work you give it by name, and no worker can take its jobs.'
      : 'One of seven identical workers. It takes anything from the open queue.';
    h += row('<p class="s2-lead">' + lead + '</p><p>' + (a.taskId ? linkSubject(a.now, B.task(a.taskId)) : typo(a.now)) + '</p>',
      (a.state === 'offline' ? mark('Never connected') : a.state === 'waiting' ? mark('Waiting on you') : '') + note(esc(agentState(a))), { cls: a.state === 'offline' ? 'flagged' : '' });
    var facts = [
      ['State', esc(agentState(a)) + (a.since ? ' since ' + clock(a.since) : '')],
      ['Task', a.taskId ? idLink('task', a.taskId) + ' ' + taskLink(B.task(a.taskId)) : 'None'],
      ['Held until', a.taskId && B.task(a.taskId).leaseUntil ? clock(B.task(a.taskId).leaseUntil) : '\u2013'],
      ['Last checked in', a.lastCheckIn ? clock(a.lastCheckIn) + ', ' + B.ago(a.lastCheckIn) : 'Never'],
      ['Wakes', a.nextWake ? clock(a.nextWake) + ', ' + B.until(a.nextWake) : '\u2013'],
      ['Done today', String(a.doneToday)]
    ];
    if (principal) facts.splice(1, 0, ['Holds', esc(list(a.access))]);
    h += '<section class="s2-part"><h3 class="s2-h">On the record</h3>' + row('<table class="fields"><tbody>' + facts.map(function (f) {
      return '<tr><th scope="row">' + f[0] + '</th><td>' + f[1] + '</td></tr>';
    }).join('') + '</tbody></table>', '') + '</section>';
    var related = B.tasks.filter(function (t) { return t.agent === a.id || t.lastAgent === a.id; });
    var inTimelines = [B.detail, B.detailFailed].filter(function (d) {
      return d.timeline.some(function (e) { return e.who === a.name; }) && !related.some(function (t) { return t.id === d.taskId; });
    }).map(function (d) { return B.task(d.taskId); });
    related = related.concat(inTimelines);
    if (related.length) {
      h += '<section class="s2-part"><h3 class="s2-h">Its tasks today</h3>' + related.map(function (t) {
        return row('<p>' + taskLink(t) + '</p>', note(idLink('task', t.id) + ' \u00B7 ' + esc(lc(stateWord(t)))));
      }).join('') + '</section>';
    }
    var evs = B.events.filter(function (e) { return e.who === a.name; });
    if (evs.length) {
      h += '<section class="s2-part"><h3 class="s2-h">Heard from it</h3><ol class="account">' + evs.map(function (e) {
        return '<li>' + row('<p>' + esc(a.name) + ' ' + typo(e.text) + '</p>', note(clock(e.at))) + '</li>';
      }).join('') + '</ol></section>';
    } else if (a.state === 'offline') {
      h += '<section class="s2-part"><h3 class="s2-h">Heard from it</h3>' + row('<p>Nothing yet. When it first checks in, it will show here and start taking work from the queue.</p>', '') + '</section>';
    }
    return h;
  }
  function watchSheet(w) {
    var h = sheetHead('Watch ' + esc(w.id) + ' \u00B7 every ' + esc(w.every), esc(w.name));
    h += row('<p class="s2-lead">' + typo(w.what) + ', at ' + esc(w.target) + '. ' + typo(w.then) + '</p>',
      w.health === 'late' ? mark('Late') : w.health === 'paused' ? mark('Paused') : note('Running'), { cls: w.health === 'late' ? 'flagged' : '' });
    if (w.warning) h += row('<p class="err">' + typo(w.warning) + '</p>', note('Waiting since ' + clock(w.waitingSince)) + note(since(w.waitingSince)), { cls: 'flagged' });
    var facts = [
      ['Every', esc(w.every)], ['Last run', w.lastRun ? clock(w.lastRun) + ', ' + B.ago(w.lastRun) : 'Never'],
      ['Next run', w.nextRun ? esc(when(w.nextRun)) : (w.health === 'late' ? 'Behind the unclaimed 10:00 run' : 'Not until you confirm')],
      ['Last found', typo(w.lastFound)], ['Then', typo(w.then)], ['Today', w.today.runs + ' ' + plural(w.today.runs, 'run', 'runs') + ', ' + w.today.found + ' found']
    ];
    h += '<section class="s2-part"><h3 class="s2-h">On the record</h3>' + row('<table class="fields"><tbody>' + facts.map(function (f) {
      return '<tr><th scope="row">' + f[0] + '</th><td>' + f[1] + '</td></tr>';
    }).join('') + '</tbody></table>', '') + '</section>';
    var made = B.tasks.filter(function (t) { return watchOf(t) === w; });
    if (made.length) {
      h += '<section class="s2-part"><h3 class="s2-h">Tasks it made today</h3>' + made.map(function (t) {
        return row('<p>' + taskLink(t) + '</p>', note(idLink('task', t.id) + ' \u00B7 ' + esc(lc(stateWord(t)))));
      }).join('') + '</section>';
    }
    var n = needForWatch(w);
    if (n) h += '<section class="s2-part"><h3 class="s2-h">What you can do</h3>' + needBlock(n, 'sheet') + '</section>';
    return h;
  }
  function missingSheet(kind, id) {
    var range = {
      task: 'Tasks on the board today run from ' + B.tasks.map(function (t) { return t.id; }).sort()[0] + ' to ' + B.tasks.map(function (t) { return t.id; }).sort().slice(-1)[0] + '.',
      agent: 'The agents are Vesper and 001 to 007.',
      watch: 'The watches are ' + list(B.watches.map(function (w) { return w.id; })) + '.'
    }[kind] || '';
    return sheetHead('Not found', 'Not on the board') +
      row('<p class="s2-lead">There is no ' + esc(kind) + ' called \u201C' + esc(id) + '\u201D on the board. ' + esc(range) + '</p>' +
        '<p><a class="ref" href="#ledger" data-close-to="ledger">Open the ledger</a> to see everything, or close this sheet to go back to the letter.</p>', '');
  }

  function renderSheet() {
    var s = state.sheet;
    if (!s) return;
    var html;
    if (s.kind === 'task') { var t = B.task(s.id); html = t ? taskSheet(t) : missingSheet('task', s.id); }
    else if (s.kind === 'agent') { var a = B.agent(s.id) || findAgent(s.id); html = a ? agentSheet(a) : missingSheet('agent', s.id); }
    else if (s.kind === 'watch') { var w = B.watch(s.id); html = w ? watchSheet(w) : missingSheet('watch', s.id); }
    else html = missingSheet(s.kind, s.id);
    sheet2.innerHTML = '<div class="s2-inner">' + html + '</div>';
  }

  /* ---------- render and route ---------- */
  function render() {
    app.innerHTML = state.view === 'ledger' ? ledger() : letter();
    document.querySelectorAll('.views a').forEach(function (a) {
      if (a.getAttribute('data-view') === state.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = state.view === 'ledger' ? 'The ledger \u00B7 the board' : 'The board, a briefing';
    if (state.sheet) renderSheet();
  }
  function openSheet(kind, id) {
    var wasOpen = !layer.hidden;
    state.sheet = { kind: kind, id: id };
    renderSheet();
    if (!wasOpen) {
      state.opener = document.activeElement;
      layer.hidden = false;
      ground.setAttribute('inert', '');
      ground.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.add('locked');
      if (!reduce) { layer.classList.remove('in'); void layer.offsetWidth; layer.classList.add('in'); }
    }
    sheet2.scrollTop = 0;
    sheet2.focus({ preventScroll: true });
  }
  function closeSheetDom() {
    if (layer.hidden) { state.sheet = null; return; }
    state.sheet = null;
    layer.hidden = true;
    ground.removeAttribute('inert');
    ground.removeAttribute('aria-hidden');
    document.documentElement.classList.remove('locked');
    var o = state.opener;
    state.opener = null;
    if (o && document.contains(o)) o.focus({ preventScroll: true });
  }
  function closeSheet(toView) {
    if (state.sheetInPage && !toView) { history.back(); return; }
    var target = toView || state.view;
    history.replaceState(null, '', location.pathname + location.search + (target === 'ledger' ? '#ledger' : ''));
    state.sheetInPage = false;
    route();
  }
  function parseHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ''));
    var m = /^(task|agent|watch)=(.*)$/.exec(h);
    return m ? { sheet: m[1], id: m[2] } : { key: h };
  }
  function ensureReading() {
    if (!state.exchange || state.exchange.status !== 'reading') state.exchange = { text: B.compose.typed, status: 'reading' };
  }
  function scrollToEl(el, focus) {
    if (!el) return;
    el.scrollIntoView({ block: 'start', behavior: reduce || !state.booted ? 'auto' : 'smooth' });
    if (focus) el.focus({ preventScroll: true });
  }
  function route() {
    var r = parseHash();
    if (r.sheet) {
      if (!state.booted) { state.view = 'letter'; render(); }
      openSheet(r.sheet, r.id);
      return;
    }
    closeSheetDom();
    state.sheetInPage = false;
    state.view = r.key === 'ledger' ? 'ledger' : 'letter';
    if (r.key === 'compose') ensureReading();
    render();
    if (r.key === 'needs') scrollToEl(document.getElementById('needs'), true);
    else if (r.key === 'compose') {
      if (!input.value) input.value = '';
      scrollToEl(document.getElementById('exchange-answer'), true);
    } else if (r.key === 'ledger' || r.key === 'letter') {
      if (state.booted) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
    }
  }

  /* ---------- actions ---------- */
  function refocus(id) {
    var el = document.getElementById(id);
    if (el) el.focus({ preventScroll: true });
  }
  function answer(nid, opt, where) {
    var n = null;
    B.needsMe.forEach(function (x) { if (x.id === nid) n = x; });
    if (!n) return;
    if (isEditOption(n, opt)) { /* Edit: open the reading at the foot, keep the item open */
      ensureReading();
      input.value = '';
      if (state.sheet) { closeSheet('letter'); }
      if (location.hash === '#compose') route(); else location.hash = 'compose';
      return;
    }
    state.answers[nid] = { opt: opt, via: 'letter' };
    render();
    var id = (where || 'letter') + '-' + nid;
    flash(id);
    refocus(id);
  }
  function undo(nid, where) {
    delete state.answers[nid];
    if (state.exchange && state.exchange.status === 'confirmed' && nid === 'N-5') state.exchange.status = 'reading';
    render();
    var el = document.getElementById((where || 'letter') + '-' + nid);
    if (el) { var b = el.querySelector('button'); flash(el.id); (b || el).focus({ preventScroll: true }); }
  }
  function flash(id) {
    if (reduce) return;
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.add('fresh');
    setTimeout(function () { el.classList.remove('fresh'); }, 700);
  }
  function exchangeAction(what) {
    var x = state.exchange;
    if (!x) return;
    var n5 = null;
    B.needsMe.forEach(function (n) { if (n.kind === 'confirm') n5 = n; });
    if (what === 'confirm') {
      x.status = 'confirmed';
      if (n5 && !state.answers[n5.id] && x.text === B.compose.typed) state.answers[n5.id] = { opt: 0, via: 'reply' };
    } else if (what === 'cancel') {
      x.status = 'cancelled';
    } else if (what === 'edit') {
      x.status = 'editing';
      input.value = x.text;
    } else if (what === 'undo') {
      if (x.status === 'confirmed' && n5 && state.answers[n5.id] && state.answers[n5.id].via === 'reply') delete state.answers[n5.id];
      x.status = 'reading';
    }
    render();
    if (what === 'edit') { input.focus(); var l = input.value.length; try { input.setSelectionRange(l, l); } catch (e) { /* ignore */ } return; }
    flash('exchange-answer');
    var el = document.getElementById('exchange-answer');
    if (el) { var b = el.querySelector('button'); (b || el).focus({ preventScroll: true }); }
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t) return;
    if (t.hasAttribute('data-close')) { e.preventDefault(); closeSheet(); return; }
    if (t.hasAttribute('data-close-to')) { e.preventDefault(); closeSheet(t.getAttribute('data-close-to')); return; }
    var inSheet = !!t.closest('#sheet2');
    if (t.hasAttribute('data-answer')) {
      var p = t.getAttribute('data-answer').split(':');
      answer(p[0], +p[1], inSheet ? 'sheet' : 'letter');
      return;
    }
    if (t.hasAttribute('data-undo')) { undo(t.getAttribute('data-undo'), inSheet ? 'sheet' : 'letter'); return; }
    if (t.hasAttribute('data-ex')) { exchangeAction(t.getAttribute('data-ex')); return; }
    if (t.hasAttribute('data-example')) {
      input.value = B.compose.examples[+t.getAttribute('data-example')];
      input.focus();
      return;
    }
    if (t.id === 'theme') { toggleTheme(); return; }
    /* links inside the second sheet: swap the sheet without stacking history */
    if (inSheet && t.tagName === 'A' && t.classList.contains('ref')) {
      var href = t.getAttribute('href');
      if (/^#(task|agent|watch)=/.test(href)) { e.preventDefault(); location.replace(href); return; }
      if (href === '#compose' || href === '#ledger') {
        e.preventDefault();
        if (href === '#compose') ensureReading();
        closeSheet(href === '#ledger' ? 'ledger' : 'letter');
        if (href === '#compose') setTimeout(function () { location.hash = 'compose'; }, 0);
      }
    }
  });

  window.addEventListener('hashchange', function () {
    if (parseHash().sheet && layer.hidden) state.sheetInPage = true;
    route();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !layer.hidden) { e.preventDefault(); closeSheet(); }
    if (e.key === 'Tab' && !layer.hidden) { /* keep focus in the sheet */
      var f = sheet2.querySelectorAll('a[href], button');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet2)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (state.view !== 'letter') { state.view = 'letter'; }
    if (!text) {
      state.exchange = { status: 'empty' };
      if (location.hash && location.hash !== '#compose' && location.hash !== '#letter') history.pushState(null, '', '#letter');
      render();
      scrollToEl(document.getElementById('exchange-answer'), false);
      flash('exchange-answer');
      input.focus({ preventScroll: true });
      return;
    }
    state.exchange = { text: text, status: 'reading' };
    input.value = '';
    if (location.hash === '#compose') { render(); scrollToEl(document.getElementById('exchange-answer'), true); }
    else location.hash = 'compose';
  });

  /* ---------- theme ---------- */
  var themeBtn = document.getElementById('theme');
  function currentTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function syncThemeBtn() {
    var dark = currentTheme() === 'dark';
    themeBtn.textContent = dark ? 'Day' : 'Night';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light pages' : 'Switch to dark pages');
  }
  function toggleTheme() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('briefing-theme', next); } catch (e) { /* private mode */ }
    syncThemeBtn();
  }
  try { var saved = localStorage.getItem('briefing-theme'); if (saved) document.documentElement.setAttribute('data-theme', saved); } catch (e) { /* none */ }
  syncThemeBtn();

  route();
  state.booted = true;
})();
