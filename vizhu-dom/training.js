'use strict';
const training = (() => {
  const roundSize = 10;

  // Each home represents one address, even when it has multiple map contours.
  function buildPools(homes) {
    const mix = homes.filter(home => home.freq > 0);
    const groups = new Map();
    let total = 0;
    for (const home of mix) {
      if (!groups.has(home.freq)) groups.set(home.freq, []);
      groups.get(home.freq).push(home);
      total += home.freq;
    }
    const ordered = [...groups.keys()].sort((a, b) => b - a);
    const cumulative = [0];
    for (const freq of ordered) {
      cumulative.push(cumulative.at(-1) + freq * groups.get(freq).length);
    }

    // Leave one frequency group for each remaining level whenever possible.
    function nearest(percent, first, last) {
      const distance = i => Math.abs(100 * cumulative[i] - percent * total);
      let best = first;
      for (let i = first + 1; i <= last; i++) {
        if (distance(i) < distance(best)) best = i;
      }
      return best;
    }
    const n = ordered.length;
    const easyEnd = n < 3 ? Math.min(n, 1) : nearest(50, 1, n - 2);
    const mediumEnd = n < 3 ? easyEnd : nearest(80, easyEnd + 1, n - 1);
    const pools = { easy: [], medium: [], hard: [], mix };
    ordered.forEach((freq, i) => {
      const level = i < easyEnd ? 'easy' : i < mediumEnd ? 'medium' : 'hard';
      for (const home of groups.get(freq)) pools[level].push(home);
    });
    return pools;
  }

  function shuffle(items, random = Math.random) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function fillShortRound(pool, all, level, random) {
    const selected = new Set(pool);
    const rest = all.filter(home => !selected.has(home));
    shuffle(rest, random).sort((a, b) =>
      level === 'hard' ? a.freq - b.freq : b.freq - a.freq);
    pool.push(...rest.slice(0, roundSize - pool.length));
  }

  function sample(pools, level, random = Math.random) {
    const pool = [...pools[level]];
    if (pool.length < roundSize) fillShortRound(pool, pools.mix, level, random);
    return shuffle(pool, random).slice(0, roundSize);
  }

  function hintOptions(goal, candidates, random = Math.random) {
    const others = candidates.filter(home => home.key !== goal.key);
    const byDistance = center => (a, b) =>
      (a.x-center.x)**2 + (a.y-center.y)**2 - (b.x-center.x)**2 - (b.y-center.y)**2;
    others.sort(byDistance(goal));
    const anchor = others[Math.floor(random() * Math.min(5, others.length))];
    if (anchor) others.sort(byDistance(anchor));
    return [goal, ...others.slice(0, 4)];
  }

  return { buildPools, shuffle, sample, hintOptions };
})();
if (typeof module !== 'undefined') module.exports = training;
