// Static game data for CS Team Lab.
// Roster snapshot: HLTV team pages / world ranking, 2026-11-23.
// Ratings, roles and prices are a fictional game model, not official data.

export const TEAM_COLORS = {
  "Vitality": "#a58c00",
  "Spirit": "#6f7d89",
  "MOUZ": "#c72f3f",
  "FaZe": "#cc4a33",
  "NAVI": "#a88800",
  "Falcons": "#178a6b",
  "Aurora": "#247fa6",
  "FURIA": "#65717c",
  "Liquid": "#2f6fcc",
  "G2": "#6f5bb0"
};
export const TEAM_ABBR = {
  "Vitality": "VIT", "Spirit": "SPR", "MOUZ": "MOUZ", "FaZe": "FAZE",
  "NAVI": "NAVI", "Falcons": "FLC", "Aurora": "AUR", "FURIA": "FUR",
  "Liquid": "TL", "G2": "G2"
};

// Roster snapshot: HLTV team pages / world ranking, 2026-11-23.
// Ratings, roles and prices are still a fictional game model.
export const PLAYERS = [
  {id:"zywoo",name:"ZywOo",team:"Vitality",country:"FR",roles:["awp"],aim:98,util:74,iq:92,clutch:97,cons:94,price:26},
  {id:"apex",name:"apEX",team:"Vitality",country:"FR",roles:["igl"],aim:70,util:86,iq:91,clutch:68,cons:76,price:10},
  {id:"flamez",name:"flameZ",team:"Vitality",country:"IL",roles:["entry"],aim:89,util:74,iq:84,clutch:86,cons:85,price:15},
  {id:"ropz",name:"ropz",team:"Vitality",country:"EE",roles:["lurker","support"],aim:90,util:85,iq:95,clutch:93,cons:91,price:21},
  {id:"mezii",name:"mezii",team:"Vitality",country:"GB",roles:["support"],aim:79,util:91,iq:85,clutch:77,cons:87,price:11},

  {id:"donk",name:"donk",team:"Spirit",country:"RU",roles:["entry"],aim:99,util:68,iq:85,clutch:91,cons:89,price:27},
  {id:"sh1ro",name:"sh1ro",team:"Spirit",country:"RU",roles:["awp"],aim:93,util:79,iq:91,clutch:95,cons:93,price:20},
  {id:"magixx",name:"magixx",team:"Spirit",country:"RU",roles:["igl","support"],aim:75,util:84,iq:87,clutch:73,cons:78,price:8},
  {id:"zont1x",name:"zont1x",team:"Spirit",country:"UA",roles:["support","lurker"],aim:83,util:83,iq:89,clutch:85,cons:87,price:12},
  {id:"tn1r",name:"tN1R",team:"Spirit",country:"BY",roles:["lurker","entry"],aim:88,util:76,iq:83,clutch:85,cons:82,price:15},

  {id:"torzsi",name:"torzsi",team:"MOUZ",country:"HU",roles:["awp"],aim:89,util:72,iq:86,clutch:88,cons:86,price:16},
  {id:"xertion",name:"xertioN",team:"MOUZ",country:"IL",roles:["igl"],aim:85,util:82,iq:89,clutch:80,cons:82,price:14},
  {id:"spinx",name:"Spinx",team:"MOUZ",country:"IL",roles:["lurker","support"],aim:88,util:82,iq:88,clutch:86,cons:86,price:17},
  {id:"xelex",name:"xelex",team:"MOUZ",country:"HU",roles:["entry","lurker"],aim:89,util:70,iq:80,clutch:84,cons:80,price:16},
  {id:"pr",name:"PR",team:"MOUZ",country:"CZ",roles:["support","lurker"],aim:80,util:89,iq:84,clutch:78,cons:87,price:10},

  {id:"twistzz",name:"Twistzz",team:"FaZe",country:"CA",roles:["igl"],aim:88,util:84,iq:92,clutch:87,cons:86,price:15},
  {id:"jboen",name:"JBOEN",team:"FaZe",country:"DK",roles:["awp"],aim:89,util:69,iq:81,clutch:86,cons:80,price:15},
  {id:"jcobbb",name:"jcobbb",team:"FaZe",country:"PL",roles:["entry","support"],aim:85,util:80,iq:83,clutch:83,cons:82,price:12},
  {id:"frozen",name:"frozen",team:"FaZe",country:"SK",roles:["lurker","support"],aim:87,util:80,iq:88,clutch:86,cons:87,price:15},
  {id:"neityu",name:"Neityu",team:"FaZe",country:"FR",roles:["support","lurker"],aim:83,util:82,iq:85,clutch:82,cons:84,price:11},

  {id:"aleksib",name:"Aleksib",team:"NAVI",country:"FI",roles:["igl"],aim:65,util:84,iq:92,clutch:66,cons:74,price:8},
  {id:"wonderful",name:"w0nderful",team:"NAVI",country:"UA",roles:["awp"],aim:90,util:71,iq:84,clutch:86,cons:82,price:16},
  {id:"im",name:"iM",team:"NAVI",country:"RO",roles:["entry"],aim:86,util:78,iq:83,clutch:84,cons:80,price:13},
  {id:"makazze",name:"makazze",team:"NAVI",country:"XK",roles:["lurker","entry"],aim:90,util:74,iq:84,clutch:86,cons:82,price:16},
  {id:"b1t",name:"b1t",team:"NAVI",country:"UA",roles:["support","lurker"],aim:84,util:86,iq:84,clutch:82,cons:88,price:12},

  {id:"karrigan",name:"karrigan",team:"Falcons",country:"DK",roles:["igl"],aim:63,util:82,iq:93,clutch:64,cons:70,price:7},
  {id:"m0nesy",name:"m0NESY",team:"Falcons",country:"RU",roles:["awp"],aim:97,util:70,iq:88,clutch:94,cons:88,price:24},
  {id:"niko",name:"NiKo",team:"Falcons",country:"BA",roles:["entry","lurker"],aim:94,util:76,iq:92,clutch:90,cons:84,price:21},
  {id:"kyousuke",name:"kyousuke",team:"Falcons",country:"RU",roles:["lurker","entry"],aim:88,util:73,iq:82,clutch:84,cons:80,price:14},
  {id:"teses",name:"TeSeS",team:"Falcons",country:"DK",roles:["support"],aim:79,util:88,iq:84,clutch:76,cons:82,price:9},

  {id:"kyxsan",name:"kyxsan",team:"Aurora",country:"MK",roles:["igl"],aim:68,util:81,iq:87,clutch:70,cons:76,price:7},
  {id:"woxic",name:"woxic",team:"Aurora",country:"TR",roles:["awp"],aim:90,util:68,iq:82,clutch:87,cons:80,price:15},
  {id:"xantares",name:"XANTARES",team:"Aurora",country:"TR",roles:["entry","lurker"],aim:92,util:70,iq:82,clutch:85,cons:78,price:16},
  {id:"jimpphat",name:"Jimpphat",team:"Aurora",country:"FI",roles:["lurker"],aim:89,util:84,iq:90,clutch:90,cons:88,price:18},
  {id:"wicadia",name:"Wicadia",team:"Aurora",country:"TR",roles:["support","lurker"],aim:89,util:74,iq:84,clutch:84,cons:82,price:15},

  {id:"fallen",name:"FalleN",team:"FURIA",country:"BR",roles:["igl","awp"],aim:72,util:86,iq:93,clutch:78,cons:80,price:9},
  {id:"molodoy",name:"molodoy",team:"FURIA",country:"KZ",roles:["awp"],aim:91,util:70,iq:83,clutch:88,cons:84,price:17},
  {id:"yekindar",name:"YEKINDAR",team:"FURIA",country:"LV",roles:["entry"],aim:85,util:73,iq:82,clutch:83,cons:78,price:11},
  {id:"kscerato",name:"KSCERATO",team:"FURIA",country:"BR",roles:["lurker","support"],aim:90,util:78,iq:88,clutch:90,cons:88,price:18},
  {id:"yuurih",name:"yuurih",team:"FURIA",country:"BR",roles:["support","lurker"],aim:88,util:82,iq:86,clutch:86,cons:86,price:16},

  {id:"jt",name:"JT",team:"Liquid",country:"ZA",roles:["igl"],aim:72,util:82,iq:88,clutch:74,cons:78,price:8},
  {id:"jorko",name:"Jorko",team:"Liquid",country:"BG",roles:["awp"],aim:89,util:70,iq:81,clutch:85,cons:79,price:12},
  {id:"malbsmd",name:"malbsMd",team:"Liquid",country:"GT",roles:["entry","lurker"],aim:89,util:74,iq:82,clutch:84,cons:80,price:14},
  {id:"elige",name:"EliGE",team:"Liquid",country:"US",roles:["lurker","support"],aim:88,util:82,iq:86,clutch:85,cons:82,price:14},
  {id:"naf",name:"NAF",team:"Liquid",country:"US",roles:["support","lurker"],aim:86,util:80,iq:87,clutch:86,cons:84,price:14},

  {id:"hunter",name:"huNter-",team:"G2",country:"BA",roles:["igl","support"],aim:80,util:82,iq:88,clutch:80,cons:80,price:11},
  {id:"r1nkle",name:"r1nkle",team:"G2",country:"UA",roles:["awp"],aim:89,util:69,iq:81,clutch:85,cons:79,price:13},
  {id:"matys",name:"MATYS",team:"G2",country:"SK",roles:["entry","lurker"],aim:84,util:78,iq:82,clutch:81,cons:80,price:11},
  {id:"heavygod",name:"HeavyGod",team:"G2",country:"IL",roles:["lurker","support"],aim:86,util:80,iq:83,clutch:82,cons:82,price:13},
  {id:"nertz",name:"NertZ",team:"G2",country:"IL",roles:["support","lurker"],aim:88,util:78,iq:85,clutch:84,cons:82,price:15}
];

export const PLAYER_BY_ID = Object.create(null);
PLAYERS.forEach(function(p){ PLAYER_BY_ID[p.id] = p; });

export const ROLES = {
  igl:    {label:"指挥", en:"IGL", icon:"flag"},
  awp:    {label:"狙击手", en:"AWP", icon:"scope"},
  entry:  {label:"突破手", en:"ENTRY", icon:"bolt"},
  lurker: {label:"自由人", en:"LURK", icon:"ghost"},
  support:{label:"辅助", en:"SUP", icon:"shield"}
};
export const SLOTS = ["igl","awp","entry","lurker","support"];
export const BUDGET_CAP = 100;

// ids are always in slot order: IGL, AWP, ENTRY, LURKER, SUPPORT
export const PRESETS = [
  {id:"vitality",name:"Team Vitality",ids:["apex","zywoo","flamez","ropz","mezii"]},
  {id:"spirit",name:"Team Spirit",ids:["magixx","sh1ro","donk","tn1r","zont1x"]},
  {id:"mouz",name:"MOUZ",ids:["xertion","torzsi","xelex","spinx","pr"]},
  {id:"faze",name:"FaZe Clan",ids:["twistzz","jboen","jcobbb","frozen","neityu"]},
  {id:"navi",name:"Natus Vincere",ids:["aleksib","wonderful","im","makazze","b1t"]},
  {id:"falcons",name:"Falcons",ids:["karrigan","m0nesy","niko","kyousuke","teses"]},
  {id:"aurora",name:"Aurora",ids:["kyxsan","woxic","xantares","jimpphat","wicadia"]},
  {id:"furia",name:"FURIA",ids:["fallen","molodoy","yekindar","kscerato","yuurih"]}
];

// 2026 season model inputs: performance, individual impact, stage impact.
// Scores are editorial 0-100 values distilled from public 2026 season data
// and Top 20 projections, not official HLTV numbers.
export const SEASON_2026 = {
  zywoo:    {perf:99, impact:98, stage:96, note:"精英赛事、精英淘汰赛、决赛阶段 Rating 全部第 1；Kraków、Cluj 两站 MVP。"},
  donk:     {perf:98, impact:99, stage:92, note:"对阵 Top20 Rating 1.36；Astana MVP；Cologne 阶段 3 打出 1.53 Rating。"},
  m0nesy:   {perf:95, impact:96, stage:99, note:"Cologne Major MVP + 冠军；对阵 Top20 Rating 1.25，决赛关键回合拉满。"},
  flamez:   {perf:94, impact:91, stage:90, note:"精英赛事 1.21、决赛阶段 1.23；全年高下限，TOP4 的主要理由。"},
  ropz:     {perf:91, impact:88, stage:93, note:"BLAST Rotterdam MVP；Vitality 多站深走，淘汰赛稳定输出。"},
  kscerato: {perf:90, impact:88, stage:85, note:"全年 175 张地图；残局胜利 61 次；三站 EVP，超高出勤与下限。"},
  sh1ro:    {perf:91, impact:88, stage:81, note:"基础 Rating 仍高，但下半年状态回落，赛场影响力明显打折。"},
  kyousuke: {perf:89, impact:88, stage:85, note:"对阵 Top10 Rating 1.26；连续三站 EVP，Falcons 的第二火力点。"},
  molodoy:  {perf:88, impact:85, stage:84, note:"KPR 0.76、多杀回合占比 19.5%；四站 EVP，纯输出型赛季。"},
  niko:     {perf:84, impact:84, stage:93, note:"BLAST Bounty MVP；Cologne Major EVP + 决赛，生涯圆梦加成。"},
  wicadia:  {perf:84, impact:82, stage:80, note:"Aurora 火力核心，全年稳定高位输出。"},
  makazze:  {perf:84, impact:82, stage:78, note:"NAVI 新核，爆发力强，但精英赛事样本仍偏少。"},
  wonderful:{perf:85, impact:81, stage:77, note:"近三个月对阵 Top20 Rating 1.24；下半年状态神勇，但前半程拖累。"},
  spinx:    {perf:83, impact:81, stage:79, note:"MOUZ 核心，全年下限高，关键局影响力略逊一线超巨。"},
  xertion:  {perf:82, impact:80, stage:78, note:"MOUZ 指挥，体系价值高；个人爆发力不是强项。"},
  heavygod: {perf:81, impact:80, stage:77, note:"G2 大腿，年中强势；队伍整体成绩限制了上限。"},
  jimpphat: {perf:82, impact:79, stage:76, note:"Aurora 稳定核心，输出可靠，但缺少高权重荣誉。"},
  frozen:   {perf:81, impact:79, stage:78, note:"FaZe 稳定输出点，全年波动小。"},
  yekindar: {perf:80, impact:78, stage:79, note:"FURIA 体系关键拼图，牺牲数据换团队上限。"},
  b1t:      {perf:80, impact:78, stage:76, note:"NAVI 高下限辅助，稳定但年度声量有限。"}
};
export const SEASON_WEIGHTS = {perf:.45, impact:.35, stage:.20};

export const MAPS = [
  {id:"ancient",name:"Ancient",w:{aim:.22,util:.34,iq:.26,clutch:.13,cons:.05}},
  {id:"nuke",name:"Nuke",w:{aim:.18,util:.24,iq:.38,clutch:.15,cons:.05}},
  {id:"mirage",name:"Mirage",w:{aim:.40,util:.18,iq:.20,clutch:.17,cons:.05}},
  {id:"inferno",name:"Inferno",w:{aim:.26,util:.30,iq:.24,clutch:.15,cons:.05}},
  {id:"anubis",name:"Anubis",w:{aim:.30,util:.24,iq:.26,clutch:.15,cons:.05}},
  {id:"dust2",name:"Dust II",w:{aim:.44,util:.14,iq:.20,clutch:.17,cons:.05}},
  {id:"cache",name:"Cache",w:{aim:.36,util:.22,iq:.24,clutch:.13,cons:.05}}
];

export const METRIC_META = [
  {key:"firepower", label:"火力"},
  {key:"tactics", label:"战术"},
  {key:"utility", label:"道具"},
  {key:"clutch", label:"残局"},
  {key:"consistency", label:"稳定"},
  {key:"chem", label:"默契"}
];

export const STORAGE_KEY = "cs-roster-lab.v2";
export const DEMO_LINEUP = {igl:"twistzz",awp:"zywoo",entry:"donk",lurker:"ropz",support:"mezii"};
