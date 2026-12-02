/* plan.js — the exam revision plan, shared by Exam Plan and Calendar so both show the same sessions.
   window.SFPlan = { buildPlan, dk, parse, addDays, dayDiff } */
(() => {
  if (window.SFPlan) return;
  const dk = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dayDiff = (a, b) => Math.round((parse(dk(b)) - parse(dk(a))) / 864e5);
  /* ════════ the plan ════════
     From the plan's start date to the exam:
     - each topic is learned once, spread over the first ~60% of study days
     - and reviewed 2 and 6 days after it was learned (spaced repetition)
     - one practice paper, 3 study days before the end (if there's room)
     - quiet days near the end get a mixed review of two topics
     - linked flashcard decks get 10 minutes every study day
     - the day before: a light review of everything and an early night
     Sessions have stable keys (e.g. "learn:topicId"), so ticks survive a re-plan. */
  function buildPlan(exam, p) {
    const exDay = parse(exam.date), start = parse(p.start || dk(new Date()));
    const topics = p.topics || [], total = dayDiff(start, exDay);       // days from start to exam
    const days = [];
    for (let i = 0; i <= Math.max(0, total); i++) days.push({ date: addDays(start, i), s: [] });
    if (total < 0) return { days: [], sessions: [] };
    const exam_ = days[days.length - 1]; exam_.s.push({ k: "exam", kind: "exam", t: `${exam.name}. Good luck.` });
    const studyN = Math.max(0, total - 1);                                // study days, not counting the day before
    if (total >= 1) days[total - 1].s.push({ k: "final", kind: "final", t: topics.length ? "Light review of every topic, then an early night" : "Light review, then an early night" });
    if (studyN && topics.length) {
      const L = Math.max(1, Math.min(studyN, Math.ceil(studyN * .6)));
      topics.forEach((tp, i) => {
        const li = Math.min(studyN - 1, Math.floor(i * L / topics.length));
        days[li].s.push({ k: `learn:${tp.id}`, kind: "learn", t: `Learn: ${tp.n}`, tid: tp.id });
        [[2, "rev1"], [6, "rev2"]].forEach(([gap, key]) => {
          const ri = li + gap; if (ri < studyN) days[ri].s.push({ k: `${key}:${tp.id}`, kind: "review", t: `Review: ${tp.n}`, tid: tp.id });
        });
      });
      if (studyN >= 5) days[studyN - 3].s.push({ k: "mock", kind: "mock", t: "Practice paper, timed, then mark it" });
      let rot = 0;
      for (let i = L; i < studyN; i++) if (!days[i].s.length) {
        const a = topics[rot++ % topics.length], b = topics[rot++ % topics.length];
        days[i].s.push({ k: `mix:${dk(days[i].date)}`, kind: "review", t: `Mixed review: ${a.n}${b && b !== a ? ` + ${b.n}` : ""}` });
      }
    }
    if ((p.decks || []).length) for (let i = 0; i < Math.min(studyN, days.length); i++) days[i].s.push({ k: `cards:${dk(days[i].date)}`, kind: "cards", t: "Flashcards: review what's due", mins: 10 });
    // minutes: share the daily time between the day's sessions (flashcards get a fixed 10)
    const mins = p.mins || 60;
    days.forEach(d => {
      const main = d.s.filter(x => !x.mins && x.kind !== "exam"), left = Math.max(10, mins - d.s.filter(x => x.mins).length * 10);
      main.forEach(x => x.mins = x.kind === "final" ? Math.min(left, 45) : Math.max(10, Math.round(left / main.length / 5) * 5));
    });
    return { days, sessions: days.flatMap(d => d.s.filter(x => x.kind !== "exam").map(x => ({ ...x, day: dk(d.date) }))) };
  }
  window.SFPlan = { buildPlan, dk, parse, addDays, dayDiff };
})();
