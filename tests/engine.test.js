import test from "node:test";
import assert from "node:assert/strict";

import {
  PLAYERS, PLAYER_BY_ID, PRESETS, MAPS, SLOTS, ROLES, SEASON_2026,
  SEASON_WEIGHTS, BUDGET_CAP
} from "../src/data.js";
import {
  clamp, avg, round1, player, personalOvr, effectiveStats, pairSynergy, computeTeam,
  mapProbabilities, buildVeto, winsNeeded, simulateSeries, simulateTournament,
  simulateMatch, teamStrength, playerValue, annualScore, annualRanking,
  seededRandom, swissAdvance, SERIES_RUNS, TOURNAMENT_RUNS, SWISS_RUNS
} from "../src/engine.js";

const close = (actual, expected, eps = 1e-9, msg = "") =>
  assert.ok(Math.abs(actual - expected) <= eps, `${msg} expected ${expected}, got ${actual}`);

const VITALITY = PRESETS.find(p => p.id === "vitality");
const SPIRIT = PRESETS.find(p => p.id === "spirit");

// ---------------------------------------------------------------------------
// Data integrity
// ---------------------------------------------------------------------------
test("data: 50 unique players with valid roles and ratings", () => {
  assert.equal(PLAYERS.length, 50);
  assert.equal(new Set(PLAYERS.map(p => p.id)).size, PLAYERS.length);
  for (const p of PLAYERS) {
    assert.ok(p.roles.length > 0, p.id);
    for (const r of p.roles) assert.ok(ROLES[r], `${p.id} has unknown role ${r}`);
    for (const k of ["aim", "util", "iq", "clutch", "cons"]) {
      assert.ok(p[k] >= 0 && p[k] <= 100, `${p.id}.${k}`);
    }
    assert.ok(p.price > 0 && p.price <= BUDGET_CAP, `${p.id}.price`);
    assert.equal(PLAYER_BY_ID[p.id], p);
  }
  assert.equal(player("nobody"), null);
});

test("data: presets are complete and map/season weights sum to 1", () => {
  assert.equal(PRESETS.length, 8);
  for (const pre of PRESETS) {
    assert.equal(pre.ids.length, 5, pre.id);
    assert.equal(new Set(pre.ids).size, 5, pre.id);
    for (const id of pre.ids) assert.ok(player(id), `${pre.id} references unknown player ${id}`);
  }
  assert.equal(MAPS.length, 7);
  for (const m of MAPS) close(Object.values(m.w).reduce((s, x) => s + x, 0), 1, 1e-9, m.id);
  close(SEASON_WEIGHTS.perf + SEASON_WEIGHTS.impact + SEASON_WEIGHTS.stage, 1, 1e-9);
  for (const [id, s] of Object.entries(SEASON_2026)) {
    assert.ok(player(id), `season entry for unknown player ${id}`);
    for (const k of ["perf", "impact", "stage"]) assert.ok(s[k] >= 0 && s[k] <= 100, `${id}.${k}`);
  }
});

// ---------------------------------------------------------------------------
// Team rating
// ---------------------------------------------------------------------------
test("computeTeam: incomplete lineups return null", () => {
  assert.equal(computeTeam(["zywoo", "apex"], false), null);
  assert.equal(computeTeam([null, null, null, null, null], false), null);
});

test("computeTeam: Vitality preset golden snapshot", () => {
  const team = computeTeam(VITALITY.ids, true);
  assert.ok(team);
  assert.equal(round1(team.overall), 88.0);
  assert.equal(team.price, 83);
  assert.equal(team.offCount, 0);
  assert.equal(team.sameTeam, 5);
  assert.equal(team.isPreset, true);
  const expected = {
    firepower: 88.8, tactics: 89.2, utility: 82, clutch: 84.2, consistency: 86.6, chem: 83.8
  };
  assert.deepEqual(Object.keys(team.metrics).sort(), Object.keys(expected).sort());
  for (const [k, v] of Object.entries(team.metrics)) {
    assert.ok(v >= 0 && v <= 99, k);
    close(round1(v), expected[k], 1e-9, k);
  }
});

test("computeTeam: out-of-position players are penalised", () => {
  const normal = computeTeam(VITALITY.ids, true);
  // Swap IGL and AWP: both now play out of position.
  const swapped = computeTeam([VITALITY.ids[1], VITALITY.ids[0], ...VITALITY.ids.slice(2)], false);
  assert.equal(swapped.offCount, 2);
  assert.ok(swapped.overall < normal.overall);
  const awp = player("zywoo");
  assert.equal(effectiveStats(awp, "awp").fit, true);
  close(effectiveStats(awp, "awp").aim, awp.aim);
  const misfit = effectiveStats(awp, "igl");
  assert.equal(misfit.fit, false);
  close(misfit.aim, awp.aim * 0.93);
});

test("pairSynergy: same team and same country add chemistry", () => {
  const sameTeam = pairSynergy(player("zywoo"), player("apex"));
  const different = pairSynergy(player("zywoo"), player("donk"));
  assert.ok(sameTeam > different);
  assert.equal(pairSynergy(player("zywoo"), player("donk")), 47);
});

test("personalOvr and playerValue stay in range for every player", () => {
  for (const p of PLAYERS) {
    const ovr = personalOvr(p);
    assert.ok(Number.isInteger(ovr) && ovr >= 0 && ovr <= 100, p.id);
    const value = playerValue(p);
    assert.ok(value >= 25 && value <= 98, p.id);
  }
});

// ---------------------------------------------------------------------------
// Map pool and veto
// ---------------------------------------------------------------------------
test("mapProbabilities: probabilities are bounded and symmetric", () => {
  const a = computeTeam(VITALITY.ids, true);
  const b = computeTeam(SPIRIT.ids, true);
  const ab = mapProbabilities(a, b);
  const ba = mapProbabilities(b, a);
  assert.equal(ab.length, MAPS.length);
  ab.forEach((row, i) => {
    assert.ok(row.p >= 0.05 && row.p <= 0.95);
    close(row.p + ba[i].p, 1, 1e-12, row.map.id);
  });
});

test("buildVeto: BO1/BO3/BO5 leave the right number of played maps", () => {
  const a = computeTeam(VITALITY.ids, true);
  const b = computeTeam(SPIRIT.ids, true);
  const probs = mapProbabilities(a, b);
  for (const [bo, expectedPlayed] of [[1, 1], [3, 3], [5, 5]]) {
    const steps = buildVeto(probs, bo);
    assert.equal(steps.length, MAPS.length, `BO${bo} steps`);
    assert.equal(steps.filter(s => s.kind !== "ban").length, expectedPlayed, `BO${bo} played`);
    assert.equal(new Set(steps.map(s => s.map.id)).size, MAPS.length, `BO${bo} unique maps`);
    assert.equal(steps[steps.length - 1].kind, "decider");
  }
  assert.equal(winsNeeded(1), 1);
  assert.equal(winsNeeded(3), 2);
  assert.equal(winsNeeded(5), 3);
});

// ---------------------------------------------------------------------------
// Monte Carlo simulations
// ---------------------------------------------------------------------------
test("simulateSeries: deterministic with the same seed", () => {
  const maps = [{ map: { name: "A" }, p: 0.55 }, { map: { name: "B" }, p: 0.48 }, { map: { name: "C" }, p: 0.62 }];
  const first = simulateSeries(maps, 3, { rng: seededRandom(12345) });
  const second = simulateSeries(maps, 3, { rng: seededRandom(12345) });
  assert.deepEqual(first, second);
  assert.equal(first.n, SERIES_RUNS);
  assert.equal(first.n, 4000);
  assert.ok(first.winProb >= 0 && first.winProb <= 1);
  close(first.scores.reduce((s, x) => s + x.pct, 0), 1, 1e-12);
  assert.deepEqual(first.scores.map(s => s.label), ["2-0", "2-1", "1-2", "0-2"]);
  assert.deepEqual(first.scores.map(s => s.win), [true, true, false, false]);
  for (const m of first.mapStats) assert.ok(m.winPct >= 0 && m.winPct <= 1);
});

test("simulateSeries: certain wins and certain losses stay certain", () => {
  const maps = [{ map: { name: "A" }, p: 1 }, { map: { name: "B" }, p: 1 }, { map: { name: "C" }, p: 1 }];
  const win = simulateSeries(maps, 3, { rng: seededRandom(1), runs: 100 });
  assert.equal(win.winProb, 1);
  assert.equal(win.scores.find(s => s.label === "2-0").pct, 1);
  const lose = simulateSeries(maps.map(m => ({ ...m, p: 0 })), 3, { rng: seededRandom(1), runs: 100 });
  assert.equal(lose.winProb, 0);
  assert.equal(lose.scores.find(s => s.label === "0-2").pct, 1);
});

test("simulateSeries: empirical BO3 win probability is calibrated on a fair map", () => {
  const maps = [{ map: { name: "A" }, p: 0.5 }, { map: { name: "B" }, p: 0.5 }, { map: { name: "C" }, p: 0.5 }];
  const sim = simulateSeries(maps, 3, { rng: seededRandom(99), runs: 40000 });
  close(sim.winProb, 0.5, 0.015);
});

test("simulateTournament: deterministic with the same seed and probabilities sum to 1", () => {
  const team = computeTeam(VITALITY.ids, true);
  const a = simulateTournament(team, { rng: seededRandom(777), runs: 600 });
  const b = simulateTournament(team, { rng: seededRandom(777), runs: 600 });
  assert.deepEqual(a, b);
  assert.equal(a.length, 9);
  assert.equal(a.filter(t => t.me).length, 1);
  close(a.reduce((s, t) => s + t.pct, 0), 1, 1e-12);
  for (const t of a) assert.ok(t.pct >= 0 && t.pct <= 1, t.name);
  // default run count is preserved
  const full = simulateTournament(team, { rng: seededRandom(777) });
  assert.ok(full.length === 9);
});

test("simulateMatch: full golden snapshot is reproducible from a seed", () => {
  const me = computeTeam(VITALITY.ids, true);
  const opp = computeTeam(SPIRIT.ids, true);
  const sim = simulateMatch(me, opp, SPIRIT.name, 3, { rng: seededRandom(20261221), seed: 20261221 });
  assert.equal(sim.seed, 20261221);
  assert.equal(sim.bo, 3);
  assert.equal(sim.oppName, SPIRIT.name);
  assert.equal(sim.prob, 0.5505);
  assert.equal(sim.series.n, SERIES_RUNS);
  assert.equal(sim.veto.length, MAPS.length);
  assert.equal(sim.champ.length, 9);
  assert.equal(sim.champ[0].name, "我的阵容");
  assert.equal(sim.champ[0].pct, 0.1775);
  const again = simulateMatch(me, opp, SPIRIT.name, 3, { rng: seededRandom(20261221), seed: 20261221 });
  assert.deepEqual(sim, again);
});

// ---------------------------------------------------------------------------
// RNG and season model
// ---------------------------------------------------------------------------
test("seededRandom: same seed yields the same stream in [0, 1)", () => {
  const a = seededRandom(42);
  const b = seededRandom(42);
  for (let i = 0; i < 20; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
  assert.notEqual(seededRandom(42)(), seededRandom(43)());
});

test("swissAdvance: deterministic, distribution sums to one, stronger team advances more", () => {
  const a = swissAdvance(88, 78, 11, 2000);
  const b = swissAdvance(88, 78, 11, 2000);
  assert.deepEqual(a, b);
  assert.equal(a.n, 2000);
  assert.ok(a.p >= 0 && a.p <= 1);
  assert.ok(a.bestP >= 0 && a.bestP <= 1);
  close(Object.values(a.dist).reduce((s, x) => s + x, 0) / a.n, 1, 1e-12);
  // all possible series outcomes are 3-0, 3-1, 3-2 wins or 0-3, 1-3, 2-3 losses
  for (const k of Object.keys(a.dist)) assert.ok(["3-0", "3-1", "3-2", "0-3", "1-3", "2-3"].includes(k), k);
  assert.ok(swissAdvance(95, 78, 11, 2000).p > swissAdvance(70, 78, 11, 2000).p);
});

test("season: annual ranking is sorted and golden top three is stable", () => {
  const ranked = annualRanking();
  assert.equal(ranked.length, PLAYERS.length);
  for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].score >= ranked[i].score);
  assert.deepEqual(ranked.slice(0, 3).map(e => e.p.id), ["zywoo", "donk", "m0nesy"]);
  close(annualScore(player("zywoo")), 98.05, 1e-9);
  for (const e of ranked) assert.ok(e.score >= 0 && e.score <= 100, e.p.id);
});

test("teamStrength: cached preset equals a fresh computeTeam", () => {
  const cached = teamStrength("Team Vitality");
  assert.ok(cached);
  assert.equal(cached.overall, computeTeam(VITALITY.ids, true).overall);
  assert.equal(round1(cached.overall), 88.0);
});

test("helpers: clamp, avg, round1 behave as expected", () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(clamp(2, 0, 3), 2);
  assert.equal(avg([1, 2, 3]), 2);
  assert.equal(avg([]), 0);
  assert.equal(round1(87.782), 87.8);
});
