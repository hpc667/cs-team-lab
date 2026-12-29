import {
  TEAM_COLORS, TEAM_ABBR, PLAYERS, PLAYER_BY_ID, ROLES, SLOTS, BUDGET_CAP,
  PRESETS, SEASON_2026, METRIC_META, STORAGE_KEY, DEMO_LINEUP
} from "./data.js";
import {
  clamp, round1, player, personalOvr, effectiveStats, computeTeam, simulateMatch,
  teamStrength, playerValue, annualRanking, seededRandom, randomSeed, swissAdvance
} from "./engine.js";

// UI layer: DOM rendering and event wiring. All simulation math lives in engine.js.


const state = {
  lineup: {igl:null,awp:null,entry:null,lurker:null,support:null},
  filter: "all",
  search: "",
  sort: "ovr",
  opponent: "vitality",
  bo: 3,
  budget: false,
  majorTeam: "mine",
  sim: null,
  profileId: null,
  drag: null
};


function money(v){ return "$" + v; }
function pct(v){ return (v * 100).toFixed(1) + "%"; }

function teamColor(name){ return TEAM_COLORS[name] || "#9aa7b5"; }
function initials(name){ var s = String(name).replace(/[^a-zA-Z0-9]/g, "").slice(0,2).toUpperCase(); return s || "??"; }
function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

function roleIcon(role, size){
  var s = size || 15;
  var paths = {
    igl: '<path d="M5 21V4l7 2.4L19 4v10.2l-7 2.4-7-2.6"/><path d="M5 21h9" opacity=".5"/>',
    awp: '<circle cx="12" cy="12" r="6.4"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><path d="M12 2.4v3.2M12 18.4v3.2M2.4 12h3.2M18.4 12h3.2"/>',
    entry: '<path d="M13.4 2.5 4.8 13.3h5.5l-1.2 8.2 9.1-11.2h-5.6z"/>',
    lurker: '<path d="M3.5 11.2C5.6 7.4 8.6 5.4 12 5.4s6.4 2 8.5 5.8c-2.1 3.8-5.1 5.8-8.5 5.8s-6.4-2-8.5-5.8z"/><circle cx="12" cy="11.2" r="2.4"/><path d="M6.5 19.5c1.4-1.1 3-1.6 5.5-1.6s4.1.5 5.5 1.6" opacity=".55"/>',
    support: '<path d="M12 2.8 19 6v5.4c0 4.3-2.9 7.6-7 9.8-4.1-2.2-7-5.5-7-9.8V6z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/>'
  };
  return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[role] || paths.support)+'</svg>';
}

const PROFILE_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.6 20.4 7v10L12 21.4 3.6 17V7z"/><path d="m12 7.2 4.8 2.8v5.2L12 18l-4.8-2.8V10z" opacity=".55"/></svg>';


function lineupIds(){
  return SLOTS.map(function(slot){ return state.lineup[slot]; });
}
function filledCount(){
  return SLOTS.filter(function(slot){ return !!state.lineup[slot]; }).length;
}
function currentTeam(){
  if(filledCount() !== 5) return null;
  return computeTeam(lineupIds(), false);
}
function inLineup(id){
  return SLOTS.some(function(slot){ return state.lineup[slot] === id; });
}
function slotOf(id){
  for(var i = 0; i < SLOTS.length; i++){ if(state.lineup[SLOTS[i]] === id) return SLOTS[i]; }
  return null;
}
function totalPrice(){
  return SLOTS.reduce(function(sum, slot){
    var p = player(state.lineup[slot]);
    return sum + (p ? p.price : 0);
  }, 0);
}
function budgetLeft(){ return BUDGET_CAP - totalPrice(); }
function presetTeam(pre){ return computeTeam(pre.ids, true); }
function opponentPreset(){ return PRESETS.filter(function(p){ return p.id === state.opponent; })[0] || PRESETS[0]; }


function renderTop20(){
  var ranked = annualRanking().slice(0,20);
  elTop20.innerHTML = ranked.map(function(entry, index){
    var p = entry.p;
    var rank = index + 1;
    var mine = inLineup(p.id);
    var season = SEASON_2026[p.id];
    var dimsTip = season ? ' · 表现 '+season.perf+' / 个人 '+season.impact+' / 赛场 '+season.stage : "";
    return '<div class="top-row'+(rank <= 3 ? " top3" : "")+(mine ? " mine" : "")+'" '+
      'data-profile="'+p.id+'" tabindex="0" role="button" aria-label="查看 '+esc(p.name)+' 的选手档案" '+
      'title="'+esc(p.name)+' · 年度分 '+entry.score.toFixed(1)+' · '+esc(p.team)+dimsTip+'">' +
      '<span class="top-rank">'+String(rank).padStart(2,"0")+'</span>' +
      '<span class="ava" style="--c:'+teamColor(p.team)+'">'+initials(p.name)+'</span>' +
      '<span class="top-main"><span class="top-name">'+esc(p.name)+(mine ? '<span class="mine-badge">你</span>' : '')+'</span>' +
        '<span class="top-sub">'+TEAM_ABBR[p.team]+' · '+ROLES[p.roles[0]].label+'</span></span>' +
      '<span class="top-score">'+entry.score.toFixed(1)+'<small>PROJ</small></span>' +
    '</div>';
  }).join("");
}

function playerRadar(p){
  var W = 300, H = 286, cx = 150, cy = 139, r = 92;
  var axes = [
    {label:"枪法", value:p.aim},
    {label:"道具", value:p.util},
    {label:"意识", value:p.iq},
    {label:"残局", value:p.clutch},
    {label:"稳定", value:p.cons},
    {label:"性价比", value:playerValue(p)}
  ];
  function point(i, value){
    var ang = -Math.PI / 2 + i * (Math.PI * 2 / 6);
    var rr = r * clamp(value, 0, 100) / 100;
    return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  }
  var grid = [0.25, 0.5, 0.75, 1].map(function(k){
    var pts = axes.map(function(_, i){ return point(i, k * 100).join(","); }).join(" ");
    return '<polygon points="'+pts+'" class="r-grid"/>';
  }).join("");
  var spokes = axes.map(function(_, i){
    var pt = point(i, 100);
    return '<line x1="'+cx+'" y1="'+cy+'" x2="'+pt[0]+'" y2="'+pt[1]+'" class="r-spoke"/>';
  }).join("");
  var area = axes.map(function(a, i){ return point(i, a.value).join(","); }).join(" ");
  var dots = axes.map(function(a, i){
    var pt = point(i, a.value);
    return '<circle cx="'+pt[0].toFixed(1)+'" cy="'+pt[1].toFixed(1)+'" r="2.6" class="r-dot"/>';
  }).join("");
  var labels = axes.map(function(a, i){
    var pt = point(i, 118);
    var anchor = pt[0] < cx - 8 ? "end" : pt[0] > cx + 8 ? "start" : "middle";
    return '<text x="'+pt[0].toFixed(1)+'" y="'+(pt[1] + 3.5).toFixed(1)+'" text-anchor="'+anchor+'" class="r-label">'+a.label+'</text>';
  }).join("");
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(p.name)+' 六维能力雷达图">'+grid+spokes+
    '<polygon points="'+area+'" class="r-area"/>'+dots+labels+'</svg>';
}

function openPlayer(id){
  var p = player(id);
  if(!p) return;
  profileReturnFocus = document.activeElement;
  state.profileId = id;

  var team = teamStrength(p.team);
  var ranking = annualRanking();
  var rank = 0;
  var projection = 0;
  for(var i = 0; i < ranking.length; i++){
    if(ranking[i].p.id === id){ rank = i + 1; projection = ranking[i].score; break; }
  }

  elPmAvatar.textContent = initials(p.name);
  elPmAvatar.style.setProperty("--c", teamColor(p.team));
  elPmName.textContent = p.name;
  elPmMeta.textContent = p.team + " · " + p.country + " · " + p.roles.map(function(r){ return ROLES[r].label; }).join(" / ");
  elPmOvr.textContent = personalOvr(p);
  elPmRadar.innerHTML = playerRadar(p);

  var dims = [
    ["枪法", p.aim],
    ["道具", p.util],
    ["意识", p.iq],
    ["残局", p.clutch],
    ["稳定", p.cons],
    ["性价比", playerValue(p)]
  ];
  elPmStats.innerHTML = dims.map(function(d){
    var v = Math.round(d[1]);
    var cls = v >= 80 ? "" : v >= 68 ? "mid" : "low";
    return '<div class="pm-stat"><span class="pm-label">'+d[0]+'</span>'+
      '<span class="pm-track"><i class="'+cls+'" style="width:'+clamp(v,2,100)+'%"></i></span>'+
      '<span class="pm-num">'+v+'</span></div>';
  }).join("");

  var tags = p.roles.map(function(r){ return '<span class="pm-tag">'+ROLES[r].label+'</span>'; });
  if(inLineup(p.id)) tags.push('<span class="pm-tag mine">已在阵容</span>');
  elPmTags.innerHTML = tags.join("");

  elPmFacts.innerHTML =
    '<span>战队 <b>'+esc(p.team)+'</b></span>' +
    '<span>战队 OVR <b>'+(team ? round1(team.overall).toFixed(1) : "—")+'</b></span>' +
    '<span>身价 <b>$'+p.price+'</b></span>' +
    '<span>年度预测 <b>'+(rank <= 20 ? "TOP 20 #"+String(rank).padStart(2,"0") : "候选 #"+rank)+'</b></span>' +
    '<span>预测分 <b>'+projection.toFixed(1)+'</b></span>';

  var season = SEASON_2026[p.id];
  if(season){
    var dims = [
      ["赛场表现", "45%", season.perf, "perf"],
      ["个人影响力", "35%", season.impact, "impact"],
      ["赛场影响力", "20%", season.stage, "stage"]
    ];
    elPmSeasonBars.innerHTML = dims.map(function(d){
      return '<div class="pm-season-item '+d[3]+'"><div class="ps-top"><span>'+d[0]+' <span style="color:var(--dim)">'+d[1]+'</span></span><b>'+d[2]+'</b></div>'+
        '<div class="ps-track"><i style="width:'+d[2]+'%"></i></div></div>';
    }).join("");
    elPmSeasonNote.innerHTML = '<b>赛季注记：</b>'+season.note;
  } else {
    elPmSeasonBars.innerHTML = "";
    elPmSeasonNote.textContent = "未进入本模型 2026 赛季 TOP20：缺少足够的高权重赛事样本，分项不计入赛季榜。";
  }

  var mine = inLineup(p.id);
  elPmAction.textContent = mine ? "移出阵容" : "加入阵容";
  elPmAction.className = "btn " + (mine ? "ghost" : "primary");
  elPmAction.setAttribute("aria-label", (mine ? "将 " : "将 ") + p.name + (mine ? " 移出阵容" : " 加入阵容"));

  elPlayerModal.classList.add("open");
  elPlayerModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("pm-open");
  elPlayerModal.querySelector(".pm-close").focus();
}

function closePlayer(){
  if(!elPlayerModal.classList.contains("open")) return;
  elPlayerModal.classList.remove("open");
  elPlayerModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("pm-open");
  state.profileId = null;
  if(profileReturnFocus && typeof profileReturnFocus.focus === "function"){
    profileReturnFocus.focus();
  }
  profileReturnFocus = null;
}


function stageCard(label, sub, value, foot, final){
  var width = clamp(value * 100, 2, 100);
  return '<div class="stage-card'+(final ? " final" : "")+'">' +
    '<div class="stage-top"><span class="stage-label">'+label+'</span><span class="stage-pct">'+Math.round(value * 100)+'<small>%</small></span></div>' +
    '<div class="stage-sub">'+sub+'</div>' +
    '<div class="stage-track"><i style="width:'+width.toFixed(1)+'%"></i></div>' +
    '<div class="stage-foot">'+foot+'</div>' +
  '</div>';
}

function renderMajorOptions(){
  elMajorTeam.innerHTML = '<option value="mine">我的阵容</option>' + PRESETS.map(function(pre){
    return '<option value="'+pre.id+'">'+esc(pre.name)+'</option>';
  }).join("");
  elMajorTeam.value = state.majorTeam;
}

function renderMajor(){
  var team = null;
  if(state.majorTeam === "mine"){
    team = currentTeam();
  } else {
    var pre = PRESETS.filter(function(p){ return p.id === state.majorTeam; })[0];
    if(pre) team = presetTeam(pre);
  }

  if(!team){
    elMajorOvr.textContent = "—";
    elMajor.innerHTML = '<div class="major-locked">'+
      '<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M12 3 3 8v8l9 5 9-5V8z"/><path d="M12 12v9M3 8l9 4 9-4"/></svg>'+
      '<b>先凑齐五人，才能推演 Major 路径</b><span>或者切换上方模拟对象，查看现成战队。</span></div>';
    return;
  }

  var ovr = team.overall;
  var s1 = swissAdvance(ovr, 78, 11, 3000);
  var s2 = swissAdvance(ovr, 82, 23, 3000);
  var s3 = swissAdvance(ovr, 86, 37, 3000);
  var c1 = s1.p;
  var c2 = c1 * s2.p;
  var c3 = c2 * s3.p;
  var seriesP = clamp(1 / (1 + Math.exp(-(ovr - 88) / 4.5)), .12, .88);
  var titleAfter = Math.pow(seriesP, 3);
  var title = c3 * titleAfter;

  function breakRow(outcome, value, isOut){
    return '<div class="break-row'+(isOut ? " out" : "")+'"><span class="bl">'+outcome+'</span>'+
      '<span class="bb"><i style="width:'+clamp(value * 100, 0, 100).toFixed(1)+'%"></i></span>'+
      '<span class="bp">'+Math.round(value * 100)+'%</span></div>';
  }
  function breakCol(stage, label){
    return '<div class="break-col"><h4>'+label+'</h4>'+
      breakRow("3-0", (stage.dist["3-0"] || 0) / stage.n, false) +
      breakRow("3-1", (stage.dist["3-1"] || 0) / stage.n, false) +
      breakRow("3-2", (stage.dist["3-2"] || 0) / stage.n, false) +
      breakRow("OUT", 1 - stage.p, true) +
    '</div>';
  }
  function playoffStrip(reach){
    var steps = [
      ["八强", reach],
      ["四强", reach * seriesP],
      ["决赛", reach * seriesP * seriesP],
      ["冠军", reach * Math.pow(seriesP, 3)]
    ];
    return '<div class="major-playoffs"><div class="po-head"><span>淘汰赛路径（累计到达率）</span><span>BO3 × 3 · 对手均 88</span></div><div class="po-steps">'+
      steps.map(function(step){
        var v = clamp(step[1] * 100, 0, 100);
        return '<div class="po-step"><span>'+step[0]+'</span><b>'+Math.round(v)+'%</b><i class="po-bar"><em style="width:'+v.toFixed(1)+'%"></em></i></div>';
      }).join("") +
    '</div></div>';
  }

  elMajorOvr.textContent = ovr.toFixed(1) + " OVR";
  elMajor.innerHTML =
    '<div class="major-stages">' +
      stageCard("STAGE 1", "挑战者组 · 瑞士轮", c1, "累计 "+Math.round(c1*100)+"%", false) +
      stageCard("STAGE 2", "挑战者组 · 瑞士轮", s2.p, "累计 "+Math.round(c2*100)+"%", false) +
      stageCard("STAGE 3", "传奇组 · 八强", s3.p, "累计 "+Math.round(c3*100)+"%", false) +
      stageCard("CHAMPION", "淘汰赛 · 三连胜", title, "八强后 "+Math.round(titleAfter*100)+"%", true) +
    '</div>' +
    '<div class="major-detail">' +
      '<span class="major-chip">S1 常 <b>'+s1.best+'</b> '+Math.round(s1.bestP*100)+'%</span>' +
      '<span class="major-chip">S2 常 <b>'+s2.best+'</b> '+Math.round(s2.bestP*100)+'%</span>' +
      '<span class="major-chip">S3 常 <b>'+s3.best+'</b> '+Math.round(s3.bestP*100)+'%</span>' +
      '<span class="major-chip">夺冠 <b>'+Math.round(title*100)+'%</b></span>' +
    '</div>' +
    '<div class="major-breakdown">' +
      breakCol(s1, "STAGE 1 战绩") +
      breakCol(s2, "STAGE 2 战绩") +
      breakCol(s3, "STAGE 3 战绩") +
    '</div>' +
    playoffStrip(c3) +
    '<div class="major-scale">对手均 OVR 78 / 82 / 86 · 淘汰赛 88 · S1–S3 大号＝单阶段通过率，冠军＝累计</div>' +
    '<div class="major-note"><span class="tag">READ</span><div>'+
      '最可能路径：<b>S1 '+s1.best+' → S2 '+s2.best+' → S3 '+s3.best+'</b>，进入八强累计 <b>'+Math.round(c3*100)+'%</b>，夺冠累计 <b>'+Math.round(title*100)+'%</b>。' +
      '三阶段瑞士轮与淘汰赛全部累乘，因此夺冠窗口远小于单场系列赛，也小于上面的九队邀请赛。' +
    '</div></div>';
}

// ---------------------------------------------------------------------------
// Render: pool
// ---------------------------------------------------------------------------
var elPool = document.getElementById("pool-list");
var elPoolCount = document.getElementById("pool-count");
var elLineup = document.getElementById("lineup");
var elChem = document.getElementById("chem-strip");
var elRadar = document.getElementById("radar");
var elMetrics = document.getElementById("metrics");
var elInsights = document.getElementById("insights");
var elOvr = document.getElementById("ovr-value");
var elGrade = document.getElementById("grade");
var elNote = document.getElementById("ovr-note");
var elPrice = document.getElementById("price-total");
var elRing = document.getElementById("ring-value");
var elReportSub = document.getElementById("report-sub");
var elBudgetValue = document.getElementById("budget-value");
var elBudgetTrack = document.getElementById("budget-track");
var elBudgetToggle = document.getElementById("budget-toggle");
var elSimResults = document.getElementById("sim-results");
var elOpponents = document.getElementById("opponents");
var elRun = document.getElementById("btn-run");
var elToast = document.getElementById("toast");
var elTop20 = document.getElementById("top20-list");
var elMajor = document.getElementById("major-content");
var elMajorTeam = document.getElementById("major-team");
var elMajorOvr = document.getElementById("major-team-ovr");
var elPlayerModal = document.getElementById("player-modal");
var elPmAvatar = document.getElementById("pm-avatar");
var elPmName = document.getElementById("pm-name");
var elPmMeta = document.getElementById("pm-meta");
var elPmOvr = document.getElementById("pm-ovr");
var elPmRadar = document.getElementById("pm-radar");
var elPmStats = document.getElementById("pm-stats");
var elPmTags = document.getElementById("pm-tags");
var elPmFacts = document.getElementById("pm-facts");
var elPmSeasonBars = document.getElementById("pm-season-bars");
var elPmSeasonNote = document.getElementById("pm-season-note");
var elPmAction = document.getElementById("pm-action");
var profileReturnFocus = null;

function renderRoleFilter(){
  var host = document.getElementById("role-filter");
  var chips = [{key:"all", label:"全部"}].concat(SLOTS.map(function(s){ return {key:s, label:ROLES[s].label}; }));
  host.innerHTML = chips.map(function(c){
    return '<button class="role-chip'+(state.filter === c.key ? " on" : "")+'" data-filter="'+c.key+'" type="button">'+c.label+'</button>';
  }).join("");
}

function renderPool(){
  var q = state.search.trim().toLowerCase();
  var list = PLAYERS.filter(function(p){
    var roleOk = state.filter === "all" || p.roles.indexOf(state.filter) !== -1;
    var text = (p.name + " " + p.team + " " + p.country).toLowerCase();
    return roleOk && (!q || text.indexOf(q) !== -1);
  });
  list.sort(function(a,b){
    if(state.sort === "price") return b.price - a.price;
    if(state.sort === "aim") return b.aim - a.aim;
    if(state.sort === "iq") return b.iq - a.iq;
    return personalOvr(b) - personalOvr(a);
  });
  elPoolCount.textContent = list.length + " 名";
  if(!list.length){
    elPool.innerHTML = '<div style="padding:28px 12px;text-align:center;color:var(--dim);font-size:11px">没有符合条件的选手<br>换个关键词或角色试试</div>';
    return;
  }
  elPool.innerHTML = list.map(function(p){
    var selected = inLineup(p.id);
    var color = teamColor(p.team);
    var tags = p.roles.slice(0,2).map(function(r){ return "<span>"+ROLES[r].label+"</span>"; }).join("");
    return '<div class="p-card'+(selected ? " selected" : "")+'" role="button" tabindex="0" draggable="true" data-id="'+p.id+'" aria-pressed="'+selected+'" '+
      'title="'+esc(p.name)+' · 枪法 '+p.aim+' / 道具 '+p.util+' / 意识 '+p.iq+' / 残局 '+p.clutch+' / 稳定 '+p.cons+' · 身价 $'+p.price+'">' +
      '<div class="ava" style="--c:'+color+'">'+initials(p.name)+'</div>' +
      '<div class="p-info">' +
        '<div class="p-name-row"><span class="p-name">'+esc(p.name)+'</span><span class="p-country">'+p.country+'</span><span class="p-team" style="color:'+color+'">'+TEAM_ABBR[p.team]+'</span></div>' +
        '<div class="p-tags">'+tags+'<span class="price">$'+p.price+'</span></div>' +
      '</div>' +
      '<div class="p-ovr">'+personalOvr(p)+'<small>OVR</small></div>' +
      '<button class="p-profile" type="button" data-profile="'+p.id+'" title="查看 '+esc(p.name)+' 的六维档案" aria-label="查看 '+esc(p.name)+' 的选手档案">'+PROFILE_ICON+'</button>' +
    '</div>';
  }).join("");
}

// ---------------------------------------------------------------------------
// Render: lineup
// ---------------------------------------------------------------------------
function renderLineup(){
  elLineup.innerHTML = SLOTS.map(function(slot){
    var id = state.lineup[slot];
    var p = player(id);
    var head = '<div class="slot-role"><span class="role-ic">'+roleIcon(slot,16)+'</span><span class="role-label">'+ROLES[slot].label+'</span><span class="role-en mono">'+ROLES[slot].en+'</span></div>';
    if(!p){
      return '<div class="slot empty" data-slot="'+slot+'">'+head+
        '<div class="slot-empty"><span class="plus">+</span><span>拖入或点击市场选手</span></div></div>';
    }
    var fit = p.roles.indexOf(slot) !== -1;
    var e = effectiveStats(p, slot);
    var effOvr = Math.round(personalOvr(p) * (fit ? 1 : .94));
    return '<div class="slot filled" data-slot="'+slot+'">'+head+
      '<div class="picked" draggable="true" data-drag="true" data-slot="'+slot+'" data-id="'+p.id+'">' +
        '<div class="ava lg" data-profile="'+p.id+'" title="查看 '+esc(p.name)+' 的选手档案" style="--c:'+teamColor(p.team)+'">'+initials(p.name)+'</div>' +
        '<div class="picked-info">' +
          '<div class="picked-name">'+esc(p.name)+'<span class="fit-badge'+(fit ? "" : " off")+'">'+(fit ? "本职" : "错位")+'</span></div>' +
          '<div class="picked-sub">'+esc(p.team)+' · '+p.roles.map(function(r){ return ROLES[r].label; }).join(" / ")+'</div>' +
          '<div class="micro-stats"><span>枪<b>'+Math.round(e.aim)+'</b></span><span>道<b>'+Math.round(e.util)+'</b></span><span>意<b>'+Math.round(e.iq)+'</b></span></div>' +
        '</div>' +
        '<div class="picked-ovr">'+effOvr+'<small>OVR</small></div>' +
        '<button class="slot-x" type="button" data-remove="'+slot+'" aria-label="将 '+esc(p.name)+' 移出阵容">×</button>' +
      '</div>' +
    '</div>';
  }).join("");
  renderChemStrip();
}

function renderChemStrip(){
  var team = currentTeam();
  if(!team){
    elChem.innerHTML = '<div class="chem-title">CHEMISTRY</div><div class="chem-tags"><span class="chem-tag">凑齐五人后计算默契与同队加成</span></div>';
    return;
  }
  var teamCounts = {};
  team.players.forEach(function(p){ teamCounts[p.team] = (teamCounts[p.team] || 0) + 1; });
  var maxTeam = 0;
  Object.keys(teamCounts).forEach(function(k){ maxTeam = Math.max(maxTeam, teamCounts[k]); });
  var countryCounts = {};
  team.players.forEach(function(p){ countryCounts[p.country] = (countryCounts[p.country] || 0) + 1; });
  var sameCountryPairs = Object.keys(countryCounts).reduce(function(s,k){
    var n = countryCounts[k]; return s + (n > 1 ? n * (n - 1) / 2 : 0);
  }, 0);
  var tags = [];
  tags.push('<span class="chem-tag '+(maxTeam >= 3 ? "good" : "")+'">同队 ×'+maxTeam+'</span>');
  tags.push('<span class="chem-tag">同乡 ×'+sameCountryPairs+'</span>');
  if(team.offCount){
    tags.push('<span class="chem-tag warn">错位 ×'+team.offCount+'</span>');
  } else {
    tags.push('<span class="chem-tag good">岗位全契合</span>');
  }
  var chem = team.metrics.chem;
  elChem.innerHTML = '<div class="chem-title">CHEMISTRY</div><div class="chem-tags">'+tags.join("")+'</div>' +
    '<div class="chem-meter"><div class="bar"><i style="width:'+Math.round(chem)+'%"></i></div><b>'+round1(chem)+'</b></div>';
}

// ---------------------------------------------------------------------------
// Render: report
// ---------------------------------------------------------------------------
function gradeOf(v){
  if(v >= 94) return {label:"S+", cls:"", note:"历史级配置，冠军拼图"};
  if(v >= 89) return {label:"S", cls:"", note:"世界冠军级首发"};
  if(v >= 84) return {label:"A", cls:"", note:"一线争冠梯队"};
  if(v >= 78) return {label:"B", cls:"g-b", note:"稳定一线 / 八强水准"};
  if(v >= 70) return {label:"C", cls:"g-c", note:"二线强队，需要补强"};
  return {label:"D", cls:"g-d", note:"重建期阵容"};
}

function renderReport(){
  var team = currentTeam();
  var count = filledCount();
  elReportSub.textContent = count + " / 5";
  elPrice.textContent = money(totalPrice());

  if(!team){
    elOvr.textContent = "—";
    elGrade.className = "grade g-d";
    elGrade.textContent = "—";
    elNote.textContent = count === 0 ? "从市场挑选五名选手" : "还差 " + (5 - count) + " 人，位置未满";
    elRing.style.strokeDashoffset = "339.29";
    elRadar.innerHTML = '<div class="radar-empty">'+(count === 0 ? "阵容未满 · 雷达图待生成" : "还差 " + (5 - count) + " 人 · 雷达图待生成")+'</div>';
    elMetrics.innerHTML = METRIC_META.map(function(m){
      return '<div class="metric"><span class="m-label">'+m.label+'</span><span class="m-bar"><i style="width:0%"></i></span><span class="m-val">—</span></div>';
    }).join("");
    updateBudget();
    return;
  }

  var ovr = team.overall;
  var grade = gradeOf(ovr);
  elOvr.textContent = round1(ovr).toFixed(1);
  elGrade.className = "grade " + grade.cls;
  elGrade.textContent = grade.label;
  elNote.textContent = grade.note;
  var circ = 2 * Math.PI * 54;
  elRing.style.strokeDasharray = circ;
  elRing.style.strokeDashoffset = String(circ * (1 - ovr / 100));
  elRing.style.stroke = ovr >= 84 ? "var(--lime)" : ovr >= 75 ? "var(--cyan)" : "var(--orange)";

  elRadar.innerHTML = radarSvg(team);

  elMetrics.innerHTML = METRIC_META.map(function(m){
    var v = team.metrics[m.key];
    var cls = v >= 80 ? "" : v >= 68 ? " mid" : " low";
    return '<div class="metric"><span class="m-label">'+m.label+'</span><span class="m-bar"><i class="'+cls.trim()+'" style="width:'+clamp(v,2,100)+'%"></i></span><span class="m-val">'+round1(v)+'</span></div>';
  }).join("");

  updateBudget();
}

function radarSvg(team){
  var W = 300, H = 288, cx = 150, cy = 138, r = 94;
  var axes = METRIC_META.map(function(m){ return {label:m.label, value:team.metrics[m.key]}; });
  function point(i, value){
    var ang = -Math.PI / 2 + i * (Math.PI * 2 / 6);
    var rr = r * clamp(value, 0, 100) / 100;
    return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  }
  var grid = [0.25, 0.5, 0.75, 1].map(function(k){
    var pts = axes.map(function(_, i){ return point(i, k * 100).join(","); }).join(" ");
    return '<polygon points="'+pts+'" class="r-grid"/>';
  }).join("");
  var spokes = axes.map(function(_, i){
    var p = point(i, 100);
    return '<line x1="'+cx+'" y1="'+cy+'" x2="'+p[0]+'" y2="'+p[1]+'" class="r-spoke"/>';
  }).join("");
  var area = axes.map(function(a, i){ return point(i, a.value).join(","); }).join(" ");
  var dots = axes.map(function(a, i){
    var p = point(i, a.value);
    return '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="2.6" class="r-dot"/>';
  }).join("");
  var labels = axes.map(function(a, i){
    var p = point(i, 118);
    var anchor = p[0] < cx - 8 ? "end" : p[0] > cx + 8 ? "start" : "middle";
    return '<text x="'+p[0].toFixed(1)+'" y="'+(p[1] + 3.5).toFixed(1)+'" text-anchor="'+anchor+'" class="r-label">'+a.label+'</text>';
  }).join("");
  return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="战队六维雷达图">'+grid+spokes+
    '<polygon points="'+area+'" class="r-area"/>'+dots+labels+'</svg>';
}

function updateBudget(){
  var used = totalPrice();
  var pctUsed = clamp(used / BUDGET_CAP * 100, 0, 100);
  var over = used > BUDGET_CAP;
  elBudgetToggle.setAttribute("aria-checked", state.budget ? "true" : "false");
  elBudgetValue.className = "budget-value" + (over && state.budget ? " over" : "");
  elBudgetValue.innerHTML = "已用 <b>" + money(used) + "</b> / " + money(BUDGET_CAP) +
    (state.budget ? (over ? ' <span style="color:var(--red)">已超预算</span>' : ' <span style="color:var(--dim)">剩余 '+money(BUDGET_CAP - used)+'</span>') : ' <span style="color:var(--dim)">预算模式关闭</span>');
  elBudgetTrack.className = "budget-track" + (over ? " over" : "");
  elBudgetTrack.firstElementChild.style.width = pctUsed + "%";
}

// ---------------------------------------------------------------------------
// Render: insights
// ---------------------------------------------------------------------------
function renderInsights(){
  var count = filledCount();
  var team = currentTeam();
  var host = elInsights;
  var status = document.getElementById("insight-status");
  if(!team){
    status.textContent = count + " / 5";
    var empty = [];
    if(count === 0){
      empty.push({tone:"", tag:"TIP", text:"左侧是全部 50 名 2026 赛季选手。点击或拖拽，把五个人塞进对应岗位，引擎会实时计算六维战力与默契。"});
      empty.push({tone:"", tag:"RULE", text:"每个位置有本职加成；把狙击手扔去当指挥会触发“错位”，枪法与默契同时打折。"});
      empty.push({tone:"", tag:"GOAL", text:"阵容满员后，在下方挑选对手开始推演：地图 veto、BO 系列赛、九队邀请赛冠军概率一次跑完。"});
    } else {
      var missing = SLOTS.filter(function(s){ return !state.lineup[s]; }).map(function(s){ return ROLES[s].label; });
      empty.push({tone:"warn", tag:"缺员", text:"还缺 <b>"+missing.join(" / ")+"</b>，补齐后才能生成完整战力报告。"});
      empty.push({tone:"", tag:"TIP", text:"不用纠结完美阵容——先随便凑五个，再从推演结果里看短板。"});
    }
    host.innerHTML = empty.map(function(x){
      return '<div class="insight '+x.tone+'"><span class="tag">'+x.tag+'</span><div>'+x.text+'</div></div>';
    }).join("");
    return;
  }

  status.textContent = "实时评估";
  var list = [];
  var best = METRIC_META.filter(function(m){ return m.key === team.bestKey; })[0];
  var worst = METRIC_META.filter(function(m){ return m.key === team.worstKey; })[0];
  var bestVal = round1(team.metrics[team.bestKey]);
  var worstVal = round1(team.metrics[team.worstKey]);

  list.push({
    tone:"good", tag:"强项",
    text:"最强环节是 <b>"+best.label+" "+bestVal+"</b>，"+bestComment(team.bestKey, bestVal)
  });
  if(worstVal < 65){
    list.push({tone:"bad", tag:"短板", text:"<b>"+worst.label+"只有 "+worstVal+"</b>，"+worstComment(team.worstKey)+" 这会在长系列赛里被针对。"});
  } else if(worstVal < 75){
    list.push({tone:"warn", tag:"短板", text:"<b>"+worst.label+" "+worstVal+"</b> 相对偏弱，"+worstComment(team.worstKey)});
  }

  if(team.offCount > 0){
    var offNames = team.players.filter(function(p, i){ return !team.effs[i].fit; }).map(function(p){ return p.name; });
    list.push({tone:"warn", tag:"错位", text:"<b>"+offNames.join("、")+"</b> 不在本职位置，个人数据约打 93 折，默契额外 -6。"});
  } else {
    list.push({tone:"good", tag:"岗位", text:"五个位置全部本职契合，没有错位损耗。接下来拼的是个人能力与化学反应。"});
  }

  if(team.sameTeam >= 3){
    list.push({tone:"good", tag:"体系", text:"阵中有 <b>"+team.sameTeam+" 名同队选手</b>，默认配合更熟，默契获得额外加成。"});
  } else if(team.offCount === 0){
    list.push({tone:"", tag:"体系", text:"来自 "+(new Set(team.players.map(function(p){ return p.team; }))).size+" 支不同战队，个人能力优先，默契需要靠同乡关系补。"});
  }

  if(state.budget && totalPrice() > BUDGET_CAP){
    list.push({tone:"bad", tag:"预算", text:"总身价 <b>"+money(totalPrice())+"</b> 已超过 $100 上限，推演被锁。先卖人再开赛。"});
  } else if(team.overall >= 90){
    list.push({tone:"good", tag:"评级", text:"<b>"+round1(team.overall)+" OVR</b> 已经进入世界冠军讨论区，推演胜率大概率压制一线队。"});
  }

  host.innerHTML = list.slice(0,4).map(function(x){
    return '<div class="insight '+x.tone+'"><span class="tag">'+x.tag+'</span><div>'+x.text+'</div></div>';
  }).join("");
}

function bestComment(key, v){
  var map = {
    firepower:"对枪和补枪都能硬吃，正面交火不虚任何队。",
    tactics:"默认和中期指令清晰，能把优势转化成回合。",
    utility:"道具覆盖扎实，进点与回防都有体系支撑。",
    clutch:"残局处理冷静，少打多也有翻盘资本。",
    consistency:"下限很高，不容易出现整场隐身。",
    chem:"五个人像一个整体，补位和换防更顺。"
  };
  return map[key] || "整体表现不错。";
}
function worstComment(key){
  var map = {
    firepower:"正面火力对不过顶级枪男",
    tactics:"中期指令容易断档",
    utility:"道具交换会吃亏",
    clutch:"残局没人兜底",
    consistency:"状态起伏偏大",
    chem:"个人配合还没完全咬合"
  };
  return map[key] || "环节需要补强";
}

// ---------------------------------------------------------------------------
// Render: simulation
// ---------------------------------------------------------------------------
function renderOpponents(){
  elOpponents.innerHTML = PRESETS.map(function(pre){
    var t = presetTeam(pre);
    var active = state.opponent === pre.id;
    var color = teamColor(pre.name);
    return '<button class="opp-card'+(active ? " on" : "")+'" type="button" data-opp="'+pre.id+'" aria-pressed="'+active+'">'+
      '<span class="opp-logo" style="background:color-mix(in srgb,'+color+' 15%,#fffdf7);color:'+color+';border:1px solid color-mix(in srgb,'+color+' 30%,transparent)">'+TEAM_ABBR[pre.name]+'</span>'+
      '<span class="opp-name">'+esc(pre.name)+'</span>'+
      '<span class="opp-ovr">'+round1(t.overall).toFixed(1)+'</span>'+
    '</button>';
  }).join("");
}

function emptySim(message, blocked){
  return '<div class="sim-empty">'+
    '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg>'+
    '<p>'+message+'</p>'+
    '<span>地图 veto · 单图胜率 · 比分分布 · 冠军概率</span>'+
    (blocked ? '<div class="block">'+blocked+'</div>' : '')+
  '</div>';
}

function renderSimResults(){
  var team = currentTeam();
  if(!team){
    elSimResults.innerHTML = emptySim("先凑齐 5 人，才能开始推演");
    updateRunState();
    return;
  }
  if(state.budget && totalPrice() > BUDGET_CAP){
    elSimResults.innerHTML = emptySim("预算超支，推演已锁定", "当前总身价 " + money(totalPrice()) + "，超出 $" + BUDGET_CAP + " 上限");
    updateRunState();
    return;
  }
  if(!state.sim){
    elSimResults.innerHTML = emptySim("点击右上角“开始推演”", null);
    updateRunState();
    return;
  }

  var sim = state.sim;
  var opp = presetTeam(opponentPreset());
  var userP = round1(team.overall).toFixed(1);
  var oppP = round1(opp.overall).toFixed(1);
  var verdict = sim.prob >= .62 ? "明显优势" : sim.prob >= .52 ? "小幅领先" : sim.prob >= .44 ? "五五开" : sim.prob >= .32 ? "处于下风" : "被全面压制";
  var mapRows = sim.series.mapStats.map(function(m){
    return '<div class="map-bar-row"><span class="mn">'+m.map.name+'</span><span class="mb"><i style="width:'+(m.winPct*100).toFixed(0)+'%"></i></span><span class="mv">'+(m.winPct*100).toFixed(1)+'%</span></div>';
  }).join("");

  var vetoRows = sim.veto.map(function(s){
    var kind = s.kind === "ban" ? "禁用" : s.kind === "pick" ? "选择" : "决胜";
    var kindCls = s.kind === "ban" ? "ban" : s.kind === "pick" ? "pick" : "dec";
    var side = s.side === "you" ? "你" : s.side === "opp" ? "对手" : "系统";
    return '<div class="veto-step"><span class="veto-kind '+kindCls+'">'+kind+'</span><span class="veto-side">'+side+'</span><span class="veto-map">'+s.map.name+'</span>'+(s.kind === "ban" ? '' : '<span class="veto-p">'+(s.p*100).toFixed(0)+'%</span>')+'</div>';
  }).join("");

  var scoreRows = sim.series.scores.map(function(s){
    return '<div class="score-line '+(s.win ? "win" : "lose")+'"><span class="sl">'+s.label+'</span><span class="sb"><i style="width:'+(s.pct*100).toFixed(1)+'%"></i></span><span class="sp">'+(s.pct*100).toFixed(1)+'%</span></div>';
  }).join("");

  var topChamp = Math.max.apply(null, sim.champ.map(function(c){ return c.pct; })) || 1;
  var champRows = sim.champ.map(function(c){
    return '<div class="champ-row'+(c.me ? " me" : "")+'"><span class="cn">'+esc(c.name)+'</span><span class="cb"><i style="width:'+clamp(c.pct / topChamp * 100, 0, 100)+'%"></i></span><span class="cp">'+(c.pct*100).toFixed(1)+'%</span></div>';
  }).join("");

  elSimResults.innerHTML =
    '<div class="res-top">'+
      '<div><div class="res-prob"><span class="big">'+(sim.prob*100).toFixed(1)+'</span><span class="pct">%</span><span class="res-prob-label">预测胜率</span></div></div>'+
      '<div class="res-vs">我的阵容 <b>'+userP+'</b><span class="vs">VS</span>'+esc(opponentPreset().name)+' <b>'+oppP+'</b><br><span style="color:var(--dim)">BO'+sim.bo+' 系列赛 · '+verdict+'</span></div>'+
    '</div>'+
    '<div class="res-verdict">模拟 4000 次系列赛，平均每张图胜率 <b>'+(sim.series.mapStats.reduce(function(s,m){ return s + m.winPct; },0)/sim.series.mapStats.length*100).toFixed(1)+'%</b>，最可能比分 <b>'+(sim.series.scores.slice().sort(function(a,b){ return b.pct-a.pct; })[0] || {label:"—"}).label+'</b> · 随机种子 <b>#'+sim.seed+'</b>。</div>'+
    '<div class="res-columns">'+
      '<div class="res-block"><div class="res-block-title"><span>地图 VETO</span><span>BO'+sim.bo+'</span></div><div class="veto">'+vetoRows+'</div></div>'+
      '<div class="res-block"><div class="res-block-title"><span>单图胜率</span><span>模拟</span></div><div class="map-bars">'+mapRows+'</div></div>'+
      '<div class="res-block"><div class="res-block-title"><span>比分分布</span><span>4000 次</span></div><div class="score-lines">'+scoreRows+'</div></div>'+
    '</div>'+
    '<div class="res-columns two" style="margin-top:14px">'+
      '<div class="res-block"><div class="res-block-title"><span>九队单败邀请赛</span><span>2400 次模拟</span></div><div class="champ-table">'+champRows+'</div></div>'+
      '<div class="res-block"><div class="res-block-title"><span>推演结论</span><span>AUTO</span></div>'+conclusionHtml(team, opp, sim)+'</div>'+
    '</div>';

  updateRunState();
}

function conclusionHtml(team, opp, sim){
  var lines = [];
  var bestMap = sim.series.mapStats.slice().sort(function(a,b){ return b.winPct - a.winPct; })[0];
  var worstMap = sim.series.mapStats.slice().sort(function(a,b){ return a.winPct - b.winPct; })[0];
  if(bestMap && bestMap.winPct >= .56){
    lines.push('优先打 <b>'+bestMap.map.name+'</b>（'+(bestMap.winPct*100).toFixed(0)+'%），这是最舒服的突破口。');
  }
  if(worstMap && worstMap.winPct < .45){
    lines.push('避开 <b>'+worstMap.map.name+'</b>（'+(worstMap.winPct*100).toFixed(0)+'%），veto 时优先按掉。');
  }
  if(team.metrics.chem < 62){
    lines.push('默契只有 <b>'+round1(team.metrics.chem)+'</b>，个人能力没被体系放大，换 2 名同队或同乡选手会更顺。');
  }
  if(team.offCount > 0){
    lines.push('有 <b>'+team.offCount+' 个错位</b>，把选手放回本职位置能直接换来约 '+(team.offCount*2)+' 点评分。');
  }
  if(team.metrics.consistency > opp.metrics.consistency + 2){
    lines.push('稳定性高于对手，<b>BO3/BO5 越长越有利</b>。');
  }
  if(sim.prob >= .6){
    lines.push('模型判定这是<b>优势对局</b>，可以主动拿强图压节奏。');
  } else if(sim.prob < .4){
    lines.push('硬实力处于下风，需要靠<b>地图池</b>和错位针对制造冷门。');
  }
  if(!lines.length){
    lines.push('双方五五开，胜负更多取决于当天枪感和 veto 博弈。');
    if(bestMap && worstMap){
      lines.push('地图池接近，优先抢 <b>'+bestMap.map.name+'</b>（'+(bestMap.winPct*100).toFixed(0)+'%），尽量别拖到 <b>'+worstMap.map.name+'</b>。');
    }
  }
  return '<div class="insight" style="padding:2px 0"><span class="tag">READ</span><div>'+lines.slice(0,3).join(" ")+'</div></div>';
}

function updateRunState(){
  var team = currentTeam();
  var blocked = !team || (state.budget && totalPrice() > BUDGET_CAP);
  elRun.disabled = blocked;
  elRun.textContent = state.sim ? "重新推演" : "开始推演";
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
function toast(msg){
  elToast.textContent = msg;
  elToast.classList.add("show");
  window.clearTimeout(toast._t);
  toast._t = window.setTimeout(function(){ elToast.classList.remove("show"); }, 1900);
}

function save(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      lineup: state.lineup,
      opponent: state.opponent,
      bo: state.bo,
      budget: state.budget
    }));
  }catch(err){ /* storage can be unavailable under file:// */ }
}

function load(){
  try{
    var raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return false;
    var data = JSON.parse(raw);
    if(!data || typeof data !== "object") return false;
    var lineup = {igl:null,awp:null,entry:null,lurker:null,support:null};
    var seen = {};
    SLOTS.forEach(function(slot){
      var id = data.lineup && data.lineup[slot];
      if(id && PLAYER_BY_ID[id] && !seen[id]){ lineup[slot] = id; seen[id] = true; }
    });
    state.lineup = lineup;
    if(data.opponent && PRESETS.some(function(p){ return p.id === data.opponent; })) state.opponent = data.opponent;
    if([1,3,5].indexOf(Number(data.bo)) !== -1) state.bo = Number(data.bo);
    state.budget = data.budget === true;
    return true;
  }catch(err){ return false; }
}

function fitsRole(id, slot){ var p = player(id); return !!p && p.roles.indexOf(slot) !== -1; }

function addPlayer(id, targetSlot){
  if(inLineup(id)){ removeSlot(slotOf(id)); return; }
  var p = player(id);
  if(!p) return;
  var emptySlots = SLOTS.filter(function(s){ return !state.lineup[s]; });
  if(!emptySlots.length){ toast("阵容已满，先移出一名选手"); return; }
  var slot = null;
  if(targetSlot && !state.lineup[targetSlot]) slot = targetSlot;
  if(!slot){
    slot = p.roles.filter(function(r){ return emptySlots.indexOf(r) !== -1; })[0] || emptySlots[0];
  }
  if(state.budget && totalPrice() + p.price > BUDGET_CAP){
    toast("超出 $100 预算：先移出高身价选手，或关闭预算模式");
    return;
  }
  state.lineup[slot] = id;
  if(!fitsRole(id, slot)) toast(p.name + " 被放在「" + ROLES[slot].label + "」非本职位置，属性打折");
  state.sim = null;
  save();
  renderAll();
}

function removeSlot(slot){
  if(!state.lineup[slot]) return;
  state.lineup[slot] = null;
  state.sim = null;
  save();
  renderAll();
}

function clearLineup(){
  state.lineup = {igl:null,awp:null,entry:null,lurker:null,support:null};
  state.sim = null;
  save();
  renderAll();
  toast("已清空阵容");
}

function randomLineup(){
  var best = null;
  var bestScore = -1;
  for(var attempt = 0; attempt < 60; attempt++){
    var pool = PLAYERS.slice();
    for(var i = pool.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var picked = [];
    var price = 0;
    var ok = true;
    for(var s = 0; s < SLOTS.length; s++){
      var slot = SLOTS[s];
      var candidates = pool.filter(function(p){
        return p.roles.indexOf(slot) !== -1 && picked.indexOf(p.id) === -1 && (!state.budget || price + p.price <= BUDGET_CAP);
      });
      if(!candidates.length){ ok = false; break; }
      var choice = candidates[Math.floor(Math.random() * candidates.length)];
      picked.push(choice.id);
      price += choice.price;
    }
    if(!ok) continue;
    var t = computeTeam(picked, false);
    if(t && t.overall > bestScore){ bestScore = t.overall; best = picked; }
  }
  if(!best){ toast("没找到符合预算的阵容，试试关闭预算模式"); return; }
  var lineup = {};
  SLOTS.forEach(function(slot, i){ lineup[slot] = best[i]; });
  state.lineup = lineup;
  state.sim = null;
  save();
  renderAll();
  toast("随机阵容已生成 · " + round1(bestScore) + " OVR");
}

function copyLineup(){
  var team = currentTeam();
  var names = SLOTS.map(function(slot){ var p = player(state.lineup[slot]); return p ? p.name : "空"; }).join(" / ");
  var text;
  if(team){
    text = "【CS 战队拼图】" + names + " | 战力 " + round1(team.overall) + " (" + gradeOf(team.overall).label + ")" +
      " | 火力 " + round1(team.metrics.firepower) + " 战术 " + round1(team.metrics.tactics) +
      " 道具 " + round1(team.metrics.utility) + " 默契 " + round1(team.metrics.chem);
  } else {
    text = "【CS 战队拼图】" + names + " | 阵容未满";
  }
  function fallback(){
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try{ document.execCommand("copy"); toast("阵容文本已复制"); }
    catch(err){ toast("复制失败，请手动选择"); }
    document.body.removeChild(ta);
  }
  if(navigator.clipboard && window.isSecureContext){
    navigator.clipboard.writeText(text).then(function(){ toast("阵容文本已复制"); }, fallback);
  } else {
    fallback();
  }
}

function setSimLoading(loading){
  elRun.disabled = loading;
  if(loading){
    elRun.innerHTML = '<span class="spin"></span>推演中';
    document.getElementById("sim-body").classList.add("loading");
  } else {
    document.getElementById("sim-body").classList.remove("loading");
    updateRunState();
  }
}

function runSimulation(){
  var team = currentTeam();
  if(!team){ toast("先凑齐 5 人"); return; }
  if(state.budget && totalPrice() > BUDGET_CAP){ toast("预算超支，无法推演"); return; }
  var pre = opponentPreset();
  var opp = presetTeam(pre);
  setSimLoading(true);
  state.sim = null;
  window.setTimeout(function(){
    var seed = randomSeed();
    state.sim = simulateMatch(team, opp, pre.name, state.bo, { rng: seededRandom(seed), seed: seed });
    setSimLoading(false);
    renderSimResults();
    if(window.matchMedia && window.matchMedia("(max-width:900px)").matches){
      document.getElementById("sim-results").scrollIntoView({behavior:"smooth", block:"nearest"});
    }
  }, 420);
}

function renderAll(){
  renderPool();
  renderLineup();
  renderReport();
  renderInsights();
  renderSimResults();
  renderTop20();
  renderMajor();
  updateBudget();
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
document.getElementById("role-filter").addEventListener("click", function(e){
  var btn = e.target.closest("[data-filter]");
  if(!btn) return;
  state.filter = btn.getAttribute("data-filter");
  renderRoleFilter();
  renderPool();
});

document.getElementById("search").addEventListener("input", function(e){
  state.search = e.target.value;
  renderPool();
});

document.getElementById("sort").addEventListener("change", function(e){
  state.sort = e.target.value;
  renderPool();
});

elPool.addEventListener("click", function(e){
  var prof = e.target.closest("[data-profile]");
  if(prof){ openPlayer(prof.getAttribute("data-profile")); return; }
  var card = e.target.closest("[data-id]");
  if(!card) return;
  addPlayer(card.getAttribute("data-id"), null);
});

elPool.addEventListener("keydown", function(e){
  if(e.key !== "Enter" && e.key !== " ") return;
  if(e.target.closest("[data-profile]")) return;
  var card = e.target.closest("[data-id]");
  if(!card) return;
  e.preventDefault();
  addPlayer(card.getAttribute("data-id"), null);
});

elPool.addEventListener("dragstart", function(e){
  var card = e.target.closest("[data-id]");
  if(!card) return;
  state.drag = {from:"pool", id:card.getAttribute("data-id")};
  try{
    e.dataTransfer.setData("text/plain", JSON.stringify({from:"pool", id:card.getAttribute("data-id")}));
    e.dataTransfer.effectAllowed = "move";
  }catch(err){}
});

elPool.addEventListener("dragend", function(){ state.drag = null; clearDragOver(); });

elLineup.addEventListener("click", function(e){
  var rm = e.target.closest("[data-remove]");
  if(rm){ removeSlot(rm.getAttribute("data-remove")); return; }
  var prof = e.target.closest("[data-profile]");
  if(prof){ openPlayer(prof.getAttribute("data-profile")); return; }
  var slotEl = e.target.closest(".slot");
  if(slotEl && slotEl.classList.contains("empty")){
    toast("从左侧点选一名选手，就会自动进入空位");
  }
});

elLineup.addEventListener("dragstart", function(e){
  var picked = e.target.closest(".picked");
  if(!picked) return;
  var slot = picked.getAttribute("data-slot");
  state.drag = {from:"slot", slot:slot, id:state.lineup[slot]};
  try{
    e.dataTransfer.setData("text/plain", JSON.stringify(state.drag));
    e.dataTransfer.effectAllowed = "move";
  }catch(err){}
});

elLineup.addEventListener("dragend", function(){ state.drag = null; clearDragOver(); });

function clearDragOver(){
  Array.prototype.forEach.call(elLineup.querySelectorAll(".slot"), function(el){ el.classList.remove("drag-over"); });
}

elLineup.addEventListener("dragover", function(e){
  var slotEl = e.target.closest(".slot");
  if(!slotEl) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
  if(!slotEl.classList.contains("drag-over")){
    clearDragOver();
    slotEl.classList.add("drag-over");
  }
});

elLineup.addEventListener("dragleave", function(e){
  var slotEl = e.target.closest(".slot");
  if(slotEl && !slotEl.contains(e.relatedTarget)) slotEl.classList.remove("drag-over");
});

elLineup.addEventListener("drop", function(e){
  e.preventDefault();
  clearDragOver();
  var slotEl = e.target.closest(".slot");
  if(!slotEl) return;
  var toSlot = slotEl.getAttribute("data-slot");
  var data = state.drag;
  try{ data = JSON.parse(e.dataTransfer.getData("text/plain")) || data; }catch(err){}
  if(!data) return;

  if(data.from === "slot"){
    var fromSlot = data.slot;
    if(fromSlot === toSlot) return;
    var moving = state.lineup[fromSlot];
    var target = state.lineup[toSlot];
    state.lineup[toSlot] = moving;
    state.lineup[fromSlot] = target || null;
    state.sim = null;
    save();
    renderAll();
    toast(target ? "已交换位置" : "已移动到「" + ROLES[toSlot].label + "」");
    return;
  }

  var id = data.id;
  var p = player(id);
  if(!p) return;
  var current = state.lineup[toSlot];
  if(current === id) return;
  var oldPrice = totalPrice();
  var delta = p.price - (current ? player(current).price : 0);
  if(state.budget && oldPrice + delta > BUDGET_CAP){
    toast("换人后超出 $100 预算");
    return;
  }
  state.lineup[toSlot] = id;
  if(!fitsRole(id, toSlot)) toast(p.name + " 不适合「" + ROLES[toSlot].label + "」，数据与默契打折");
  state.sim = null;
  save();
  renderAll();
});

document.getElementById("btn-clear").addEventListener("click", clearLineup);
document.getElementById("btn-clear2").addEventListener("click", clearLineup);
document.getElementById("btn-random").addEventListener("click", randomLineup);
document.getElementById("btn-random2").addEventListener("click", randomLineup);
document.getElementById("btn-copy").addEventListener("click", copyLineup);

elBudgetToggle.addEventListener("click", function(){
  state.budget = !state.budget;
  if(state.budget && totalPrice() > BUDGET_CAP){
    toast("当前阵容 $" + totalPrice() + " 已超出预算，请先调整");
  }
  state.sim = null;
  save();
  renderReport();
  renderInsights();
  renderSimResults();
});

elOpponents.addEventListener("click", function(e){
  var btn = e.target.closest("[data-opp]");
  if(!btn) return;
  state.opponent = btn.getAttribute("data-opp");
  state.sim = null;
  save();
  renderOpponents();
  renderSimResults();
});

elMajorTeam.addEventListener("change", function(e){
  state.majorTeam = e.target.value;
  renderMajor();
});

elTop20.addEventListener("click", function(e){
  var row = e.target.closest("[data-profile]");
  if(row) openPlayer(row.getAttribute("data-profile"));
});

elTop20.addEventListener("keydown", function(e){
  if(e.key !== "Enter" && e.key !== " ") return;
  var row = e.target.closest("[data-profile]");
  if(!row) return;
  e.preventDefault();
  openPlayer(row.getAttribute("data-profile"));
});

elPlayerModal.addEventListener("click", function(e){
  if(e.target.closest("[data-close]")) closePlayer();
});

elPmAction.addEventListener("click", function(){
  var id = state.profileId;
  if(!id) return;
  if(inLineup(id)) removeSlot(slotOf(id));
  else addPlayer(id);
  closePlayer();
});

document.getElementById("bo-seg").addEventListener("click", function(e){
  var btn = e.target.closest("[data-bo]");
  if(!btn) return;
  state.bo = Number(btn.getAttribute("data-bo"));
  Array.prototype.forEach.call(this.querySelectorAll("button"), function(b){
    b.classList.toggle("on", b === btn);
  });
  state.sim = null;
  save();
  renderSimResults();
});

elRun.addEventListener("click", runSimulation);

document.addEventListener("keydown", function(e){
  if(e.key === "Escape"){
    if(elPlayerModal.classList.contains("open")){ closePlayer(); return; }
    state.drag = null;
    clearDragOver();
  }
});

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
var restored = load();
if(!restored){
  state.lineup = Object.assign({}, DEMO_LINEUP);
}
renderRoleFilter();
renderOpponents();
renderMajorOptions();
Array.prototype.forEach.call(document.querySelectorAll("#bo-seg button"), function(b){
  b.classList.toggle("on", Number(b.getAttribute("data-bo")) === state.bo);
});
renderAll();
if(!restored){
  save();
}
// With a complete five, run a projection on load so the panel is never a dead end.
if(filledCount() === 5 && !(state.budget && totalPrice() > BUDGET_CAP)){
  window.setTimeout(function(){
    if(!state.sim && currentTeam() && !(state.budget && totalPrice() > BUDGET_CAP)) runSimulation();
  }, 450);
}

