import {
  PLAYERS, PLAYER_BY_ID, PRESETS, SLOTS, MAPS, SEASON_2026, SEASON_WEIGHTS
} from "./data.js";

// Pure, DOM-free simulation engine.
// Series/tournament simulations accept { rng, runs, seed } so results can be
// reproduced with seededRandom(); swissAdvance takes a numeric seed directly.

export const SERIES_RUNS = 4000;
export const TOURNAMENT_RUNS = 2400;
export const SWISS_RUNS = 3000;


export function clamp(v, lo, hi){ return Math.min(hi, Math.max(lo, v)); }
export function avg(list){ return list.length ? list.reduce(function(s,x){ return s + x; }, 0) / list.length : 0; }
export function round1(v){ return Math.round(v * 10) / 10; }

export function player(id){ return PLAYER_BY_ID[id] || null; }

export function personalOvr(p){
  return Math.round(p.aim * .45 + p.iq * .20 + p.clutch * .15 + p.util * .10 + p.cons * .10);
}


export function effectiveStats(p, slot){
  var fit = p.roles.indexOf(slot) !== -1;
  var f = fit ? 1 : 0.93;
  return {
    aim: p.aim * f,
    util: p.util * (fit ? 1 : 0.94),
    iq: p.iq * (fit ? 1 : 0.98),
    clutch: p.clutch * f,
    cons: p.cons * (fit ? 1 : 0.97),
    fit: fit
  };
}

export function pairSynergy(a, b){
  var s = 47;
  if(a.team === b.team) s += 17;
  if(a.country === b.country) s += 7;
  if(a.roles.some(function(r){ return b.roles.indexOf(r) !== -1; })) s += 2;
  if(a.iq >= 88 && b.iq >= 88) s += 3;
  return s;
}

export function computeTeam(ids, isPreset){
  var list = ids.filter(Boolean).map(player);
  if(list.length !== 5) return null;

  var offCount = 0;
  // ids are passed in SLOTS order, so each id maps directly to its role.
  var slotPlayers = ids.map(player);
  var effs = slotPlayers.map(function(p, i){
    var e = effectiveStats(p, SLOTS[i]);
    if(!e.fit) offCount++;
    return e;
  });

  var aim = avg(effs.map(function(e){ return e.aim; }));
  var util = avg(effs.map(function(e){ return e.util; }));
  var iq = avg(effs.map(function(e){ return e.iq; }));
  var clutch = avg(effs.map(function(e){ return e.clutch; }));
  var cons = avg(effs.map(function(e){ return e.cons; }));
  var maxAim = Math.max.apply(null, effs.map(function(e){ return e.aim; }));

  var firepower = clamp(aim * .55 + maxAim * .25 + clutch * .20, 0, 99);
  var utility = clamp(util, 0, 99);
  var iglIdx = 0;
  var iglEff = effs[iglIdx];
  var tactics = clamp(iq * .50 + iglEff.iq * .30 + iglEff.util * .20, 0, 99);
  var clutchMetric = clamp(clutch, 0, 99);
  var consistency = clamp(cons, 0, 99);

  var pairs = [];
  for(var i = 0; i < 5; i++){
    for(var j = i + 1; j < 5; j++) pairs.push(pairSynergy(slotPlayers[i], slotPlayers[j]));
  }
  var sameTeam = 0;
  var teamCounts = {};
  slotPlayers.forEach(function(p){ teamCounts[p.team] = (teamCounts[p.team] || 0) + 1; });
  Object.keys(teamCounts).forEach(function(k){ sameTeam = Math.max(sameTeam, teamCounts[k]); });
  var orgBonus = sameTeam >= 5 ? 18 : sameTeam >= 4 ? 10 : sameTeam >= 3 ? 5 : 0;
  var chem = clamp(avg(pairs) + orgBonus - offCount * 6, 0, 99);

  var starBonus = effs.filter(function(e){ return e.aim >= 90; }).length >= 2 ? 1.5 : 0;
  var overall = clamp(
    firepower * .28 + tactics * .22 + utility * .15 + clutchMetric * .13 +
    consistency * .10 + chem * .12 + starBonus,
    0, 99
  );

  var price = slotPlayers.reduce(function(s,p){ return s + p.price; }, 0);
  var best = 0, bestKey = "firepower";
  var worst = 100, worstKey = "utility";
  var metrics = {firepower:firepower,tactics:tactics,utility:utility,clutch:clutchMetric,consistency:consistency,chem:chem};
  Object.keys(metrics).forEach(function(k){
    if(metrics[k] > best){ best = metrics[k]; bestKey = k; }
    if(metrics[k] < worst){ worst = metrics[k]; worstKey = k; }
  });

  return {
    players: slotPlayers,
    effs: effs,
    metrics: metrics,
    overall: overall,
    price: price,
    offCount: offCount,
    sameTeam: sameTeam,
    bestKey: bestKey,
    worstKey: worstKey,
    raw: {aim:aim, util:util, iq:iq, clutch:clutch, cons:cons, chem:chem},
    isPreset: !!isPreset
  };
}

export function mapScore(team, map){
  var w = map.w;
  return team.raw.aim * w.aim + team.raw.util * w.util + team.raw.iq * w.iq +
    team.raw.clutch * w.clutch + team.raw.cons * w.cons;
}

export function mapProbabilities(a, b){
  return MAPS.map(function(m){
    var sa = mapScore(a, m);
    var sb = mapScore(b, m);
    var p = 1 / (1 + Math.exp(-(sa - sb) / 5.2));
    return {map:m, sa:sa, sb:sb, p:clamp(p, .05, .95)};
  });
}

export function pickMapIndex(pool, side, kind){
  var idx = 0;
  for(var i = 1; i < pool.length; i++){
    var better = kind === "pick"
      ? (side === "you" ? pool[i].p > pool[idx].p : pool[i].p < pool[idx].p)
      : (side === "you" ? pool[i].p < pool[idx].p : pool[i].p > pool[idx].p);
    if(better) idx = i;
  }
  return idx;
}

export function buildVeto(probs, bo){
  var pool = probs.slice();
  var steps = [];
  function act(side, kind){
    if(!pool.length) return;
    var idx = pickMapIndex(pool, side, kind);
    var item = pool.splice(idx, 1)[0];
    steps.push({kind:kind, side:side, map:item.map, p:item.p});
  }
  if(bo === 1){
    for(var i = 0; i < 6; i++) act(i % 2 === 0 ? "you" : "opp", "ban");
  } else if(bo === 3){
    act("you","ban"); act("opp","ban"); act("you","pick"); act("opp","pick"); act("you","ban"); act("opp","ban");
  } else {
    act("you","ban"); act("opp","ban"); act("you","pick"); act("opp","pick"); act("you","pick"); act("opp","pick");
  }
  if(pool.length){
    steps.push({kind:"decider", side:null, map:pool[0].map, p:pool[0].p});
  }
  return steps;
}

export function winsNeeded(bo){ return bo === 1 ? 1 : bo === 3 ? 2 : 3; }

export function simulateSeries(maps, bo, options){
  options = options || {};
  var rng = options.rng || Math.random;
  var need = winsNeeded(bo);
  var n = options.runs || SERIES_RUNS;
  var wins = 0;
  var dist = {};
  var mapStats = maps.map(function(m){ return {map:m.map, played:0, wins:0}; });
  // Score labels ordered by our wins: 2-0, 2-1, 1-2, 0-2
  var labels = [];
  for(var a = need; a >= 0; a--){
    for(var b = 0; b <= need; b++){
      if((a === need && b < need) || (b === need && a < need)) labels.push(a + "-" + b);
    }
  }

  for(var run = 0; run < n; run++){
    var w = 0, l = 0;
    for(var i = 0; i < maps.length; i++){
      var p = maps[i].p;
      var won = rng() < p;
      mapStats[i].played++;
      if(won){ w++; mapStats[i].wins++; } else { l++; }
      if(w === need || l === need) break;
    }
    if(w === need) wins++;
    var key = w + "-" + l;
    dist[key] = (dist[key] || 0) + 1;
  }

  return {
    n:n,
    winProb:wins / n,
    scores: labels.map(function(k){ return {label:k, pct:(dist[k] || 0) / n, win:k.charAt(0) === String(need)}; }),
    mapStats:mapStats.map(function(m){
      return {map:m.map, winPct:m.played ? m.wins / m.played : 0};
    })
  };
}

export function simulateTournament(userTeam, options){
  options = options || {};
  var rng = options.rng || Math.random;
  var runs = options.runs || TOURNAMENT_RUNS;
  var field = [{name:"我的阵容", ovr:userTeam.overall, me:true, team:userTeam}];
  PRESETS.map(function(pre){
    var t = computeTeam(pre.ids, true);
    return {name:pre.name, ovr:t.overall, me:false, id:pre.id, team:t};
  }).forEach(function(t){ field.push(t); });

  // Tournament matchups use the same map-pool model as the headline simulation,
  // so the title odds stay consistent with the predicted head-to-head.
  var cache = {};
  function matchP(a, b){
    var key = a.name + "|" + b.name;
    if(cache[key] !== undefined) return cache[key];
    var mapAvg = avg(mapProbabilities(a.team, b.team).map(function(m){ return m.p; }));
    var p = clamp(.5 + (mapAvg - .5) * 1.08, .1, .9);
    cache[key] = p;
    cache[b.name + "|" + a.name] = 1 - p;
    return p;
  }

  var champion = {};
  field.forEach(function(t){ champion[t.name] = 0; });
  for(var run = 0; run < runs; run++){
    var alive = field.slice();
    for(var i = alive.length - 1; i > 0; i--){
      var j = Math.floor(rng() * (i + 1));
      var tmp = alive[i]; alive[i] = alive[j]; alive[j] = tmp;
    }
    // Nine-team bracket: one play-in match, then a standard eight-team knockout.
    var playInA = alive[7], playInB = alive[8];
    var playInP = matchP(playInA, playInB);
    alive = alive.slice(0, 7).concat([rng() < playInP ? playInA : playInB]);
    while(alive.length > 1){
      var next = [];
      for(var k = 0; k < alive.length; k += 2){
        var x = alive[k], y = alive[k + 1];
        var p = matchP(x, y);
        next.push(rng() < p ? x : y);
      }
      alive = next;
    }
    champion[alive[0].name]++;
  }
  return field.map(function(t){
    return {name:t.name, me:t.me, pct:champion[t.name] / runs, ovr:t.ovr};
  }).sort(function(a,b){ return b.pct - a.pct; });
}

export function simulateMatch(userTeam, oppTeam, oppName, bo, options){
  options = options || {};
  var probs = mapProbabilities(userTeam, oppTeam);
  var veto = buildVeto(probs, bo);
  var seriesMaps = veto.filter(function(s){ return s.kind !== "ban"; })
    .map(function(s){
      var found = probs.filter(function(x){ return x.map.id === s.map.id; })[0];
      return {map:s.map, p:found ? found.p : .5};
    });
  var series = simulateSeries(seriesMaps, bo, options);
  var champ = simulateTournament(userTeam, options);
  return {prob:series.winProb, series:series, veto:veto, champ:champ, bo:bo, oppName:oppName, seed:options.seed != null ? options.seed : null};
}


var TEAM_STRENGTH_CACHE = {};

export function teamLineupFor(name){
  var preset = PRESETS.filter(function(pre){ return pre.name === name; })[0];
  if(preset) return preset.ids.slice();
  var roster = PLAYERS.filter(function(p){ return p.team === name; });
  var used = {};
  var ids = [];
  SLOTS.forEach(function(slot){
    var pick = roster.filter(function(p){ return !used[p.id] && p.roles.indexOf(slot) !== -1; })[0] ||
      roster.filter(function(p){ return !used[p.id]; })[0];
    if(pick){ used[pick.id] = true; ids.push(pick.id); }
    else ids.push(null);
  });
  return ids;
}

export function teamStrength(name){
  if(TEAM_STRENGTH_CACHE[name] !== undefined) return TEAM_STRENGTH_CACHE[name];
  var ids = teamLineupFor(name);
  var complete = ids.every(function(id){ return !!id; });
  var team = complete ? computeTeam(ids, !!PRESETS.filter(function(p){ return p.name === name; })[0]) : null;
  TEAM_STRENGTH_CACHE[name] = team;
  return team;
}

export function playerValue(p){
  return clamp(30 + personalOvr(p) * .8 - p.price * 1.35, 25, 98);
}

export function annualScore(p){
  var season = SEASON_2026[p.id];
  if(season){
    return season.perf * SEASON_WEIGHTS.perf + season.impact * SEASON_WEIGHTS.impact + season.stage * SEASON_WEIGHTS.stage;
  }
  // Players outside the curated season board sit below the Top 20.
  return clamp(38 + personalOvr(p) * .28, 0, 68);
}

export function annualRanking(){
  return PLAYERS.map(function(p){ return {p:p, score:annualScore(p)}; })
    .sort(function(a,b){ return b.score - a.score; });
}


// New unpredictable seed for a user-triggered simulation run.
export function randomSeed(){
  return 1 + Math.floor(Math.random() * 2147483646);
}

export function seededRandom(seed){
  var s = seed % 2147483647;
  if(s <= 0) s += 2147483646;
  return function(){
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function swissAdvance(overall, stageAvg, seed, runs){
  var n = runs || SWISS_RUNS;
  var p = clamp(1 / (1 + Math.exp(-(overall - stageAvg) / 5.2)), .06, .94);
  var rand = seededRandom(seed);
  var advance = 0;
  var dist = {};
  for(var i = 0; i < n; i++){
    var w = 0, l = 0;
    while(w < 3 && l < 3){
      if(rand() < p) w++;
      else l++;
    }
    if(w === 3) advance++;
    var key = w + "-" + l;
    dist[key] = (dist[key] || 0) + 1;
  }
  var best = Object.keys(dist).sort(function(a,b){ return dist[b] - dist[a]; })[0] || "3-2";
  return {p:advance / n, best:best, bestP:(dist[best] || 0) / n, dist:dist, n:n};
}
