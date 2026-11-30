"use strict";
function makeEngine(config) {
  const {steps, minute, day} = config;
  function rate(record, grade, now) {
    let step = record.step || 0, delay;
    if (!Number.isInteger(step) || step < 0 || step > steps.length) throw new Error("Invalid review step");
    switch (grade) {
      case "again": step = 0; delay = 10 * minute; break;
      case "hard": step = Math.max(0, step - 1); delay = day; break;
      case "good": delay = steps[Math.min(step, steps.length - 1)] * day; step = Math.min(step + 1, steps.length); break;
      default: throw new Error("Unknown grade");
    }
    return {step, due: now + delay, reviews: (record.reviews || 0) + 1, last: grade};
  }
  function queue(cards, records, now, group = "All", mode = "review") {
    const selected = cards.filter(c => (group === "All" || c.group === group) && (mode !== "cases" || c.kind === "Case"));
    if (mode !== "review") return selected;
    const due = selected.filter(c => records[c.id] && records[c.id].due <= now).sort((a,b) => records[a.id].due - records[b.id].due);
    return due.concat(selected.filter(c => !records[c.id]));
  }
  function mixed(cards, rng=Math.random) {
    const result = [], bins = new Map();
    for (const c of cards) {
      if (!bins.has(c.group)) bins.set(c.group, []);
      bins.get(c.group).push(c);
    }
    const groups = [...bins.keys()];
    for (let i=groups.length-1;i>0;i--) {
      const j=Math.floor(rng()*(i+1));
      [groups[i],groups[j]]=[groups[j],groups[i]];
    }
    while (groups.some(g=>bins.get(g).length)) {
      for (const g of groups) {
        const bin=bins.get(g);
        if (bin.length) result.push(bin.splice(Math.floor(rng()*bin.length),1)[0]);
      }
    }
    return result;
  }
  return {rate, queue, mixed};
}
if (typeof module !== "undefined") module.exports = {makeEngine};
