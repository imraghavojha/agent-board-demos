/*
 * Shared made-up data for every agent-board demo.
 * Everything here is invented: the companies, people, domains (.example), prices and quotes.
 * Load with <script src="../shared/data.js"></script>; it defines window.BOARD.
 *
 * Time: the demos are frozen at BOARD.now. Work out "12 min ago" and "in 18 min" from
 * BOARD.now (helpers at the bottom), never from the real clock, so the page reads the same every day.
 */
(function () {
  var now = "2026-12-09T14:32:00-06:00";

  var owner = { name: "Raghav", role: "Runs the board. The only one who can assign work to Vesper." };

  /* ---------- Agents ----------
   * state: "working" | "asleep" | "waiting" (for Raghav) | "offline" (not connected yet)
   * kind:  "principal" (Vesper: has Raghav's real accounts, takes only work he assigns to it by name)
   *        "worker"    (001 to 007: identical, take anything from the open queue)
   */
  var agents = [
    {
      id: "vesper", name: "Vesper", kind: "principal", state: "waiting",
      note: "Has Raghav's accounts connected. Only takes work he assigns to it himself.",
      access: ["Mail", "Calendar", "Documents"],
      lastCheckIn: "2026-12-09T14:21:00-06:00", taskId: "T-0412", since: "2026-12-09T13:58:00-06:00",
      now: "Drafted the reply to Ines Marchetti. Waiting for you to pick a time before it sends.",
      doneToday: 2
    },
    {
      id: "001", name: "001", kind: "worker", state: "working",
      lastCheckIn: "2026-12-09T14:29:00-06:00", taskId: "T-0418", since: "2026-12-09T14:11:00-06:00",
      now: "Reading the Halden Robotics careers page for a headcount it can quote.",
      doneToday: 5
    },
    {
      id: "002", name: "002", kind: "worker", state: "asleep",
      lastCheckIn: "2026-12-09T14:20:00-06:00", taskId: null, since: null,
      now: "Asleep. Wakes at 14:35 to check for work.", nextWake: "2026-12-09T14:35:00-06:00",
      doneToday: 4
    },
    {
      id: "003", name: "003", kind: "worker", state: "working",
      lastCheckIn: "2026-12-09T14:31:00-06:00", taskId: "T-0419", since: "2026-12-09T14:24:00-06:00",
      now: "Second attempt at Tidewater Labs. The first fetch of their site timed out.",
      doneToday: 6
    },
    {
      id: "004", name: "004", kind: "worker", state: "waiting",
      lastCheckIn: "2026-12-09T14:02:00-06:00", taskId: "T-0415", since: "2026-12-09T13:40:00-06:00",
      now: "Found two companies called Orrin. Asked you which one the posting means.",
      doneToday: 3
    },
    {
      id: "005", name: "005", kind: "worker", state: "asleep",
      lastCheckIn: "2026-12-09T13:45:00-06:00", taskId: null, since: null,
      now: "Asleep. Wakes at 14:45 to check for work.", nextWake: "2026-12-09T14:45:00-06:00",
      doneToday: 4
    },
    {
      id: "006", name: "006", kind: "worker", state: "working",
      lastCheckIn: "2026-12-09T14:30:00-06:00", taskId: "T-0420", since: "2026-12-09T13:52:00-06:00",
      now: "Writing up the comparison of three standing desks. Two of four sections done.",
      doneToday: 2
    },
    {
      id: "007", name: "007", kind: "worker", state: "offline",
      lastCheckIn: null, taskId: null, since: null,
      now: "Not connected yet. Its computer is set up but it has never checked in.",
      doneToday: 0
    }
  ];

  /* ---------- Tasks ----------
   * state: "queued"   waiting for a worker
   *        "working"  leased to an agent until leaseUntil
   *        "waiting"  the agent asked Raghav something
   *        "done"     has a result
   *        "retrying" failed, will be offered again at retryAt (attempt N of 3)
   *        "gave_up"  failed three times
   *        "refused"  done, but the place the result was sent refused it
   *        "confirm"  a new job waiting for Raghav to confirm before it starts
   * for:   "workers" (any of 001 to 007) | "vesper"
   */
  var tasks = [
    {
      id: "T-0420", title: "Compare three standing desks under $600", state: "working", "for": "workers",
      agent: "006", from: "You", created: "2026-12-09T13:49:00-06:00", leaseUntil: "2026-12-09T14:52:00-06:00",
      attempt: 1, progress: "Two of four sections written: stability, noise. Next: warranty, price history.",
      result: null
    },
    {
      id: "T-0419", title: "Research Tidewater Labs", state: "working", "for": "workers",
      agent: "003", from: "Watch W-01, new-grad postings", created: "2026-12-09T13:31:00-06:00",
      leaseUntil: "2026-12-09T14:44:00-06:00", attempt: 2,
      progress: "Attempt 2. Site answered this time; reading the About and Careers pages.",
      result: null
    },
    {
      id: "T-0418", title: "Research Halden Robotics", state: "working", "for": "workers",
      agent: "001", from: "Watch W-01, new-grad postings", created: "2026-12-09T14:01:00-06:00",
      leaseUntil: "2026-12-09T14:41:00-06:00", attempt: 1,
      progress: "Name, domain and product found. Looking for a headcount it can quote.",
      result: null
    },
    {
      id: "T-0415", title: "Research Orrin", state: "waiting", "for": "workers",
      agent: "004", from: "Watch W-01, new-grad postings", created: "2026-12-09T13:31:00-06:00",
      leaseUntil: null, attempt: 1,
      progress: "Stopped to ask: two companies share the name.",
      question: "N-1", result: null
    },
    {
      id: "T-0412", title: "Reply to Ines Marchetti about a call next week", state: "waiting", "for": "vesper",
      agent: "vesper", from: "You", created: "2026-12-09T13:55:00-06:00", leaseUntil: null, attempt: 1,
      progress: "Draft ready. Needs a time from you before it sends.",
      question: "N-2", result: null,
      /* The reply Vesper drafted. "[time]" is filled in once Raghav picks one. Shown by "Show me the draft". */
      draft: {
        to: "Ines Marchetti", subject: "Re: A call next week",
        paragraphs: [
          "Hi Ines,",
          "Thank you for the two options. [time] works well for me.",
          "I will send a calendar invitation with a video link. If it is easier to talk by phone, tell me which number to call.",
          "Best,",
          "Raghav"
        ],
        note: "Vesper fills in the time you choose and sends it from your account. Nothing has been sent yet."
      }
    },
    {
      id: "T-0421", title: "Research Pallas Freight", state: "queued", "for": "workers",
      agent: null, from: "Watch W-01, new-grad postings", created: "2026-12-09T14:30:00-06:00",
      leaseUntil: null, attempt: 0, progress: "Waiting for a worker. 002 wakes at 14:35.", result: null
    },
    {
      id: "T-0422", title: "Research Juniper Health", state: "queued", "for": "workers",
      agent: null, from: "Watch W-01, new-grad postings", created: "2026-12-09T14:30:00-06:00",
      leaseUntil: null, attempt: 0, progress: "Waiting for a worker.", result: null
    },
    {
      id: "T-0417", title: "Research Corvid Analytics", state: "retrying", "for": "workers",
      agent: null, lastAgent: "002", from: "Watch W-01, new-grad postings",
      created: "2026-12-09T13:01:00-06:00", retryAt: "2026-12-09T14:40:00-06:00", attempt: 2,
      progress: "Attempt 2 of 3 failed. Offered again at 14:40.",
      error: "The careers page needs a login to read. Got a sign-in wall on both attempts.",
      result: null
    },
    {
      id: "T-0409", title: "Find the cancellation terms for the Fennel Gym membership", state: "gave_up", "for": "workers",
      agent: null, lastAgent: "005", from: "You", created: "2026-12-09T09:12:00-06:00", attempt: 3,
      progress: "Gave up after three attempts.",
      error: "The terms are in a PDF behind the member login. No public copy found in three tries by 002, 003 and 005.",
      result: null
    },
    {
      id: "T-0414", title: "Research Lantern Systems", state: "refused", "for": "workers",
      agent: "003", from: "Watch W-01, new-grad postings", created: "2026-12-09T12:31:00-06:00",
      finished: "2026-12-09T13:08:00-06:00", attempt: 1,
      progress: "Result written, but the research notebook refused it.",
      error: "Refused by the research notebook: \"headcount\" must be a number, got \"about 40 to 60\".",
      result: {
        kind: "company",
        fields: [
          { label: "Name", value: "Lantern Systems" },
          { label: "Domain", value: "lanternsystems.example" },
          { label: "Product", value: "Scheduling software for hospital pharmacies" },
          { label: "Headcount", value: "about 40 to 60", problem: true }
        ],
        facts: [
          { claim: "Hiring new graduates for 2027", quote: "Our 2027 graduate cohort opens in January, with six places across engineering.", source: "lanternsystems.example/careers" },
          { claim: "Team size is not stated exactly", quote: "We're a team of somewhere between forty and sixty, depending on how you count the pharmacists.", source: "lanternsystems.example/about" }
        ]
      }
    },
    {
      id: "T-0416", title: "Research Marrow & Finch", state: "done", "for": "workers",
      agent: "001", from: "Watch W-01, new-grad postings", created: "2026-12-09T13:01:00-06:00",
      finished: "2026-12-09T13:37:00-06:00", attempt: 1, progress: "Delivered to the research notebook.",
      result: {
        kind: "company",
        fields: [
          { label: "Name", value: "Marrow & Finch" },
          { label: "Domain", value: "marrowfinch.example" },
          { label: "Product", value: "Route planning for regional bakeries and their delivery vans" },
          { label: "Headcount", value: "34" },
          { label: "Based in", value: "Leeds, with a small office in Rotterdam" }
        ],
        facts: [
          { claim: "34 people as of November", quote: "Thirty-four of us now, and we still fit around one long table on Fridays.", source: "marrowfinch.example/about" },
          { claim: "Hiring two graduate engineers", quote: "Two graduate software engineers, starting September 2027. No prior logistics experience needed.", source: "marrowfinch.example/careers/graduate-engineer" },
          { claim: "Rebuilt their planner this year", quote: "Planner 3 cut the morning route build from eleven minutes to under one.", source: "marrowfinch.example/blog/planner-3" }
        ]
      }
    },
    {
      id: "T-0413", title: "Summarise this week's changes to the Bramble framework", state: "done", "for": "workers",
      agent: "006", from: "You", created: "2026-12-09T11:20:00-06:00",
      finished: "2026-12-09T12:04:00-06:00", attempt: 1, progress: "Report delivered to you.",
      result: {
        kind: "report",
        title: "Bramble, week of 2 December",
        paragraphs: [
          "Three releases this week, none of them breaking. The one that matters to you is 4.2.1: it fixes the slow cold start you hit in November, by loading route tables lazily.",
          "The maintainers also announced that version 5 will drop the old plugin format in March. Two of the plugins you use, bramble-cache and bramble-forms, have not published a version in the new format yet.",
          "Nothing needs doing today. Worth checking those two plugins again in January."
        ],
        sources: ["bramble.example/releases/4.2.1", "bramble.example/blog/road-to-5"]
      }
    },
    {
      id: "T-0411", title: "Research Quillfeather", state: "done", "for": "workers",
      agent: "002", from: "Watch W-01, new-grad postings", created: "2026-12-09T12:01:00-06:00",
      finished: "2026-12-09T12:29:00-06:00", attempt: 1, progress: "Delivered to the research notebook.",
      result: {
        kind: "company",
        fields: [
          { label: "Name", value: "Quillfeather" },
          { label: "Domain", value: "quillfeather.example" },
          { label: "Product", value: "A writing tool for long legal documents" },
          { label: "Headcount", value: "112" }
        ],
        facts: [
          { claim: "112 employees", quote: "112 people in four countries.", source: "quillfeather.example/company" },
          { claim: "New-grad role is in Lisbon only", quote: "This role is based in our Lisbon office, three days a week.", source: "quillfeather.example/jobs/new-grad-swe" }
        ]
      }
    },
    {
      id: "T-0410", title: "Book the dentist for the week of 14 December", state: "done", "for": "vesper",
      agent: "vesper", from: "You", created: "2026-12-09T09:30:00-06:00",
      finished: "2026-12-09T10:02:00-06:00", attempt: 1, progress: "Booked and added to your calendar.",
      result: {
        kind: "report",
        title: "Booked: Tuesday 15 December, 8:40",
        paragraphs: [
          "Dr. Okonkwo-Reyes had Tuesday 8:40 or Thursday 16:10. I took Tuesday because Thursday overlaps your seminar.",
          "It is on your calendar with a 20 minute travel hold before it. The practice will text a reminder the day before."
        ],
        sources: []
      }
    },
    {
      id: "T-0423", title: "Watch the Pinecrest apartments page and tell me when a one-bedroom is listed", state: "confirm", "for": "workers",
      agent: null, from: "You, 14:26", created: "2026-12-09T14:26:00-06:00", attempt: 0,
      progress: "Waiting for you to confirm what the board understood.", result: null
    }
  ];

  /* ---------- One task in full: the timeline every demo's detail view shows ---------- */
  var detail = {
    taskId: "T-0416",
    instructions: "Research the company behind this posting. Find its name, domain, what it makes, and headcount. Every fact needs a source link and a quote from the page.",
    origin: { watch: "W-01", item: "Marrow & Finch, Graduate Software Engineer", url: "github.example/newgrad-2027/listings#marrow-finch" },
    delivery: "Research notebook",
    timeline: [
      { at: "2026-12-09T13:01:00-06:00", who: "Board", what: "Created", text: "Watch W-01 found a new posting: Marrow & Finch, Graduate Software Engineer." },
      { at: "2026-12-09T13:01:00-06:00", who: "Board", what: "Queued", text: "Open to any worker, 001 to 007." },
      { at: "2026-12-09T13:05:00-06:00", who: "001", what: "Picked up", text: "001 woke, took the task. Lease until 13:45." },
      { at: "2026-12-09T13:11:00-06:00", who: "001", what: "Note", text: "Found the company site at marrowfinch.example. The posting links to it directly." },
      { at: "2026-12-09T13:19:00-06:00", who: "001", what: "Note", text: "Headcount is on the About page, in a sentence, not a number. Quoting the sentence." },
      { at: "2026-12-09T13:28:00-06:00", who: "001", what: "Note", text: "Checked the blog for something recent. Planner 3 post is from October." },
      { at: "2026-12-09T13:36:00-06:00", who: "001", what: "Result", text: "Five fields and three sourced facts." },
      { at: "2026-12-09T13:37:00-06:00", who: "Board", what: "Delivered", text: "Research notebook accepted the result." }
    ]
  };

  /* A second, unhappy timeline, for demos that want to show an error state in the detail view. */
  var detailFailed = {
    taskId: "T-0409",
    instructions: "Find the cancellation terms for my Fennel Gym membership: notice period, any fee, and how to cancel. Quote the terms.",
    origin: { watch: null, item: "Typed by you at 09:12", url: null },
    delivery: "Report to you",
    timeline: [
      { at: "2026-12-09T09:12:00-06:00", who: "You", what: "Created", text: "\"Find the cancellation terms for my Fennel Gym membership.\"" },
      { at: "2026-12-09T09:20:00-06:00", who: "002", what: "Picked up", text: "Attempt 1 of 3." },
      { at: "2026-12-09T09:41:00-06:00", who: "002", what: "Failed", text: "fennelgym.example/terms redirects to the member login. No terms on the public site." },
      { at: "2026-12-09T10:15:00-06:00", who: "003", what: "Picked up", text: "Attempt 2 of 3." },
      { at: "2026-12-09T10:38:00-06:00", who: "003", what: "Failed", text: "Found a 2024 copy of the terms on a forum, but could not confirm it is current. Not quoting it." },
      { at: "2026-12-09T11:30:00-06:00", who: "005", what: "Picked up", text: "Attempt 3 of 3." },
      { at: "2026-12-09T11:52:00-06:00", who: "005", what: "Failed", text: "The terms are a PDF behind the member login. A worker cannot sign in as you." },
      { at: "2026-12-09T11:52:00-06:00", who: "Board", what: "Gave up", text: "Three attempts used. Moved to Needs me." }
    ]
  };

  /* ---------- Watches ----------
   * health: "ok" | "late" (a run has sat unclaimed) | "paused"
   */
  var watches = [
    {
      id: "W-01", name: "New-grad postings", what: "New rows in the newgrad-2027 listings repository",
      target: "github.example/newgrad-2027/listings", every: "30 min", health: "ok",
      lastRun: "2026-12-09T14:30:00-06:00", nextRun: "2026-12-09T15:00:00-06:00",
      lastFound: "2 new postings: Pallas Freight, Juniper Health",
      then: "Each new posting becomes a research task for any worker.",
      today: { runs: 29, found: 11 }
    },
    {
      id: "W-02", name: "Kestrel 14 laptop price", what: "The price of one laptop at one shop",
      target: "northfieldsupply.example/kestrel-14", every: "day, 08:00", health: "ok",
      lastRun: "2026-12-09T08:00:00-06:00", nextRun: "2026-12-10T08:00:00-06:00",
      lastFound: "$1,149, unchanged for six days. Lowest seen: $1,049 on 28 November.",
      then: "Tell me if it drops below $1,050.",
      today: { runs: 1, found: 0 }
    },
    {
      id: "W-03", name: "Halden Robotics careers", what: "Changes to one careers page",
      target: "haldenrobotics.example/careers", every: "2 hours", health: "late",
      lastRun: "2026-12-09T08:00:00-06:00", nextRun: null,
      lastFound: "Nothing new at 08:00.",
      warning: "The 10:00 run has sat unclaimed for 4 h 32 min. No worker has picked it up, and the 12:00 and 14:00 runs are waiting behind it.",
      waitingSince: "2026-12-09T10:00:00-06:00",
      then: "Tell me what changed, with the old and new text.",
      today: { runs: 5, found: 0 }
    },
    {
      id: "W-04", name: "Pinecrest one-bedrooms", what: "New listings on one apartments page",
      target: "pinecrestliving.example/availability", every: "6 hours", health: "paused",
      lastRun: null, nextRun: null,
      lastFound: "Not started. Waiting for you to confirm.",
      then: "Tell me when a one-bedroom is listed, with rent and move-in date.",
      today: { runs: 0, found: 0 }
    }
  ];

  /* ---------- Needs me: only Raghav can resolve these ----------
   * kind: "question" | "gave_up" | "refused" | "confirm" | "late"
   */
  var needsMe = [
    {
      id: "N-1", kind: "question", from: "004", taskId: "T-0415", since: "2026-12-09T13:40:00-06:00",
      title: "Which Orrin?",
      body: "The posting says \"Orrin\" with no link. There are two: Orrin Biosciences (orrinbio.example, lab software, Boston) and Orrin Maps (orrin.example, offline maps, Tallinn). Which one should I research?",
      options: ["Orrin Biosciences", "Orrin Maps", "Research both"]
    },
    {
      id: "N-2", kind: "question", from: "Vesper", taskId: "T-0412", since: "2026-12-09T13:58:00-06:00",
      title: "Tuesday or Thursday for Ines Marchetti?",
      body: "Ines offered Tuesday 15 Dec at 10:00 or Thursday 17 Dec at 15:30. Tuesday is 80 minutes after your dentist appointment. Thursday is clear. The reply is drafted and will send from your account once you choose.",
      options: ["Tuesday 10:00", "Thursday 15:30", "Show me the draft"]
    },
    {
      id: "N-3", kind: "gave_up", from: "Board", taskId: "T-0409", since: "2026-12-09T11:52:00-06:00",
      title: "Gave up: Fennel Gym cancellation terms",
      body: "Three workers tried. The terms are in a PDF behind the member login, and a worker cannot sign in as you.",
      options: ["Give it to Vesper", "Try again", "Drop it"]
    },
    {
      id: "N-4", kind: "refused", from: "Research notebook", taskId: "T-0414", since: "2026-12-09T13:08:00-06:00",
      title: "Refused: Lantern Systems result",
      body: "The research notebook wants headcount as a number. 003 wrote \"about 40 to 60\", which is what the company's page says.",
      options: ["Send it as 50", "Send it without headcount", "Send it back to 003"]
    },
    {
      id: "N-5", kind: "confirm", from: "Board", taskId: "T-0423", since: "2026-12-09T14:26:00-06:00",
      title: "Confirm: watch the Pinecrest apartments page",
      body: "You typed this six minutes ago. The board has a reading of it and will not start until you confirm.",
      options: ["Confirm", "Edit", "Discard"]
    }
  ];

  /* ---------- Giving work: what he types, and what the board understood ---------- */
  var compose = {
    placeholder: "What needs doing?",
    examples: [
      "watch this repo every 2 hours and research each new posting",
      "find three quiet cafes near campus that open before 7",
      "Vesper: move my Thursday seminar notes into one document"
    ],
    typed: "watch pinecrestliving.example/availability every 6 hours and tell me when a one-bedroom is listed",
    understood: {
      type: "Watch",
      name: "Pinecrest one-bedrooms",
      watches: "pinecrestliving.example/availability",
      lookingFor: "A listing with one bedroom that was not there on the last check",
      every: "6 hours, starting at the next round hour (18:00)",
      instructions: "Open the availability page. Compare with the last check. For each new one-bedroom listing, record the rent, the move-in date and the floor.",
      resultFields: ["Unit", "Rent per month", "Move-in date", "Floor", "Link to the listing"],
      whoCanTakeIt: "Any worker, 001 to 007. Not Vesper: nothing here needs your accounts.",
      delivery: "A message to you",
      unsure: "\"Listed\" could mean newly added, or available now. I read it as newly added."
    }
  };

  /* ---------- A short log of recent events, for demos that want a feed or ticker ---------- */
  var events = [
    { at: "2026-12-09T14:31:00-06:00", who: "003", text: "checked in. Still on Tidewater Labs." },
    { at: "2026-12-09T14:30:00-06:00", who: "W-01", text: "ran. Two new postings: Pallas Freight, Juniper Health." },
    { at: "2026-12-09T14:30:00-06:00", who: "006", text: "checked in. Two of four sections written." },
    { at: "2026-12-09T14:29:00-06:00", who: "001", text: "checked in. Looking for a headcount it can quote." },
    { at: "2026-12-09T14:26:00-06:00", who: "You", text: "typed a new job: watch the Pinecrest apartments page." },
    { at: "2026-12-09T14:24:00-06:00", who: "003", text: "picked up Tidewater Labs, attempt 2." },
    { at: "2026-12-09T14:21:00-06:00", who: "Vesper", text: "checked in. Still waiting for you on the Marchetti reply." },
    { at: "2026-12-09T14:20:00-06:00", who: "002", text: "checked in, found nothing it could take, went back to sleep." },
    { at: "2026-12-09T14:10:00-06:00", who: "002", text: "failed Corvid Analytics, attempt 2. Sign-in wall." },
    { at: "2026-12-09T13:58:00-06:00", who: "Vesper", text: "asked you: Tuesday or Thursday for Ines Marchetti?" },
    { at: "2026-12-09T13:40:00-06:00", who: "004", text: "asked you: which Orrin?" },
    { at: "2026-12-09T13:37:00-06:00", who: "001", text: "delivered Marrow & Finch to the research notebook." },
    { at: "2026-12-09T13:08:00-06:00", who: "003", text: "delivered Lantern Systems. The research notebook refused it." }
  ];

  /* ---------- Helpers ---------- */
  var nowMs = Date.parse(now);
  function dur(ms) {
    var m = Math.round(Math.abs(ms) / 60000);
    if (m < 1) return "under a minute";
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60), r = m % 60;
    if (h < 24) return r ? h + " h " + r + " min" : h + " h";
    var d = Math.floor(h / 24);
    return d + (d === 1 ? " day" : " days");
  }
  function ago(iso) { return iso ? dur(nowMs - Date.parse(iso)) + " ago" : "never"; }
  function until(iso) { return iso ? "in " + dur(Date.parse(iso) - nowMs) : "not scheduled"; }
  function clock(iso) {            /* "14:05", in the board's own time zone */
    return iso ? iso.slice(11, 16) : "";
  }
  function day(iso) {              /* "today" | "tomorrow" | "9 Dec" */
    if (!iso) return "";
    var d = iso.slice(0, 10), t = now.slice(0, 10);
    if (d === t) return "today";
    if (Date.parse(d) - Date.parse(t) === 86400000) return "tomorrow";
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return parseInt(d.slice(8, 10), 10) + " " + months[parseInt(d.slice(5, 7), 10) - 1];
  }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  window.BOARD = {
    now: now, owner: owner,
    agents: agents, tasks: tasks, watches: watches, needsMe: needsMe,
    compose: compose, detail: detail, detailFailed: detailFailed, events: events,
    ago: ago, until: until, clock: clock, day: day, dur: dur,
    agent: function (id) { return byId(agents, id); },
    task: function (id) { return byId(tasks, id); },
    watch: function (id) { return byId(watches, id); }
  };
})();
