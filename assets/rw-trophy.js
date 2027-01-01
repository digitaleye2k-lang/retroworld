/* RETRO WORLD — PROFILE & TROPHIES (v2, Dec 2026)
   One simple panel: Trophies · Daily · Profile. ~100 hand-picked trophies, levels & XP,
   daily check-in streak, weekly quests, showcase, small bottom pop-ups with cute sounds.
   Everything stays on this device (localStorage via the page's profile store). */
(()=>{
'use strict';
let R=null;
function boot(){R=window.RWP;if(!R||boot.done)return;boot.done=true;try{init()}catch(e){console.error('trophy room',e)}}

const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};

/* ---------- date helpers ---------- */
const pad=n=>String(n).padStart(2,'0');
const keyOf=t=>t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate());
const parseKey=k=>{const a=String(k).split('-').map(Number);return new Date(a[0],a[1]-1,a[2])};
const addDays=(k,n)=>{const t=parseKey(k);t.setDate(t.getDate()+n);return keyOf(t)};
const diffDays=(a,b)=>Math.round((Date.UTC(...b.split('-').map((x,i)=>i===1?x-1:+x))-Date.UTC(...a.split('-').map((x,i)=>i===1?x-1:+x)))/864e5);
const weekStart=k=>{const t=parseKey(k);return addDays(k,-((t.getDay()+6)%7))};
const today=()=>R.dayKey();
function untilMidnight(){const n=new Date(),m=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1);return m-n}
function untilMonday(){const n=new Date(),d=(8-n.getDay())%7||7,m=new Date(n.getFullYear(),n.getMonth(),n.getDate()+d);return m-n}
function hms(ms){const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h>=24?Math.floor(h/24)+'d '+(h%24)+'h':h+'h '+pad(m)+'m'}
function seeded(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);h^=h>>>16;return(h>>>0)/4294967296}}

/* ---------- tiers / ranks ---------- */
const TIERS={bronze:{tok:25,xp:40,col:'#e0904a',name:'BRONZE',rar:'COMMON'},silver:{tok:75,xp:90,col:'#cfd9ee',name:'SILVER',rar:'RARE'},
  gold:{tok:200,xp:200,col:'#ffd23f',name:'GOLD',rar:'EPIC'},platinum:{tok:600,xp:500,col:'#8ff7ff',name:'PLATINUM',rar:'LEGENDARY'}};
const TIER_ORDER=['bronze','silver','gold','platinum'];
const RANKS=[[1,'ROOKIE','#9aa0c9'],[3,'ARCADE KID','#67ff67'],[6,'PIXEL PUNK','#00ffff'],[10,'CABINET REGULAR','#4aa8ff'],[15,'HIGH SCORER','#c18bff'],
  [20,'COIN CRUSHER','#ff2bd6'],[25,'ARCADE ACE','#ff8a3d'],[30,'NEON LEGEND','#ffe85c'],[40,'GRAND MASTER','#ff4b64'],[50,'RETRO GOD','#8ff7ff']];
const needFor=l=>150+l*50;
function levelInfo(xp){let l=1,rem=xp;while(l<99&&rem>=needFor(l)){rem-=needFor(l);l++}return{level:l,into:rem,need:needFor(l)}}
function rankOf(l){let r=RANKS[0];RANKS.forEach(x=>{if(l>=x[0])r=x});return{title:r[1],col:r[2],at:r[0]}}

/* ---------- per-profile state ---------- */
const REWARDS=[{t:50,x:20},{t:75,x:25},{t:100,x:30},{t:150,x:40},{t:200,x:50},{t:300,x:60},{t:600,x:150,chest:1}];
function rw(p){
  if(!p)return null;
  const r=p.rw=p.rw&&typeof p.rw==='object'?p.rw:{};
  r.v=1;r.xp=r.xp||0;r.pinned=Array.isArray(r.pinned)?r.pinned:[];r.flags=r.flags||{};r.cnt=r.cnt||{};
  r.streak=r.streak||{last:null,count:0,best:0,freeze:1};
  r.streak.freeze=r.streak.freeze==null?1:r.streak.freeze;
  r.recent=Array.isArray(r.recent)?r.recent:[];
  r.week=r.week||{};r.gotd=r.gotd||{};r.pd=r.pd||{};
  return r;
}
function rollWeek(p){
  const r=rw(p),wk=weekStart(today());
  if(r.week.key!==wk){
    r.week={key:wk,plays:0,uniq:[],wins:0,finishes:0,points:0,daily:0,checkins:0,gotd:0,claimed:{},swept:false,quests:makeQuests(p,wk)};
  }
  if(!r.week.quests||!r.week.quests.length||r.week.quests.some(q=>!qdef(q.k)))r.week.quests=makeQuests(p,wk);
  return r.week;
}
const QPOOL=[
  {k:'uniq',icon:'🎮',name:'ARCADE TOURIST',txt:n=>'Play '+n+' different games',min:6,max:9,tok:300,xp:60,val:w=>w.uniq.length},
  {k:'wins',icon:'🏆',name:'WINNING STREAK',txt:n=>'Win '+n+' games',min:4,max:7,tok:400,xp:80,val:w=>w.wins},
  {k:'finishes',icon:'🏁',name:'FINISH WHAT YOU START',txt:n=>'Finish '+n+' game sessions',min:10,max:16,tok:350,xp:70,val:w=>w.finishes},
  {k:'points',icon:'💰',name:'POINT RUSH',txt:n=>'Bank '+R.fmt(n)+' points',min:3000,max:6000,step:500,tok:400,xp:80,val:w=>w.points},
  {k:'checkins',icon:'🔥',name:'SHOW UP',txt:n=>'Check in on '+n+' different days',min:4,max:6,tok:400,xp:80,val:w=>w.checkins},
  {k:'plays',icon:'🕹️',name:'INSERT COINS',txt:n=>'Start '+n+' game sessions',min:15,max:25,tok:300,xp:60,val:w=>w.plays}
];
function makeQuests(p,wk){
  const rng=seeded(wk+'|'+p.id),pool=QPOOL.slice(),out=[];
  while(out.length<4&&pool.length){
    const d=pool.splice(Math.floor(rng()*pool.length),1)[0],st=d.step||1;
    const n=Math.round((d.min+Math.floor(rng()*(d.max-d.min+1)))/st)*st;
    out.push({k:d.k,target:n});
  }
  return out;
}
const qdef=k=>QPOOL.find(q=>q.k===k);

/* ---------- Game of the Day ---------- */
function eligibleGames(p){
  return $$('button.play[data-game]').map(b=>b.dataset.game).filter((g,i,a)=>a.indexOf(g)===i)
    .filter(id=>!/popshot|crimson|dust|beat-up/.test(id)).filter(id=>{try{return R.unlocked(p,id)}catch(e){return true}}).sort();
}
function gotdId(p){
  const list=eligibleGames(p);if(!list.length)return null;
  const rng=seeded('gotd|'+today());return list[Math.floor(rng()*list.length)];
}
const nameOf=id=>(R.titles&&R.titles[id])||id.replace(/\.html$/,'').replace(/-/g,' ').toUpperCase();
const thumbOf=id=>'assets/thumbs/'+id.replace(/\.html$/,'')+'.jpg';

/* ---------- stats helpers for trophy tests ---------- */
const st=(p,id)=>(p.stats&&p.stats[id])||null;
const playedN=(p,id)=>{const s=st(p,id);return s?(s.plays||0):0};
const ZTA=(p,k)=>{const s=st(p,'zerotorque.html');return !!(s&&s.achievements&&s.achievements[k])};
const IVA=(p,k)=>{const s=st(p,'iron-veil.html');return !!(s&&s.achievements&&s.achievements[k])};
const bestN=(p,id)=>{const s=st(p,id);return s&&typeof s.best==='number'?s.best:0};
const winsN=(p,id)=>{const s=st(p,id);return s?(s.wins||0):0};
const allPlayed=(p,ids)=>ids.every(i=>playedN(p,i)>0);
const cntPlayed=(p,ids)=>ids.filter(i=>playedN(p,i)>0).length;
const CNT=(p,k)=>(rw(p).cnt[k]||0);
const lvlOf=p=>levelInfo(totalXp(p)).level;
const ACH=(p,id,k)=>{const s=st(p,id);return !!(s&&s.achievements&&s.achievements[k])};
const GF='gun-fu.html',SF='stick-fury.html',SP='shadow-protocol.html',LS='last-stand.html',BK='breakout-45.html',STICKG=[GF,SF,SP];
const NEWG=['grid-guardians.html','sky-hop.html','neon-sudoku.html'];
const RLM='realm-rise.html',RR='rail-rush.html',DG='dead-ground.html',KC='kitty-climb.html',CRS='crownstone.html',SO='stick-ops.html',GBL='ghostblade.html',BR3='block-rig-3d.html',NR='neon-rift.html',NR2='neon-rift-2.html';
const ACHNR=(p,k)=>ACH(p,NR,k)||ACH(p,NR2,k),PLNR=p=>playedN(p,NR)+playedN(p,NR2),BNR=p=>Math.max(bestN(p,NR),bestN(p,NR2));

/* ---------- new trophies ---------- */
const N=(id,icon,name,desc,tier,cat,test,prog,hidden)=>({id,icon,name,desc,tier,cat,test,prog,hidden:!!hidden,fresh:true});
const NEW_DEFS=[
  // streaks
  N('streak_3','🔥','WARMING UP','Check in 3 days in a row.','bronze','STREAK',(a,p)=>rw(p).streak.best>=3,p=>[rw(p).streak.best,3]),
  N('streak_7','📆','WEEK WARRIOR','Reach a 7-day check-in streak.','silver','STREAK',(a,p)=>rw(p).streak.best>=7,p=>[rw(p).streak.best,7]),
  N('streak_14','⚡','FORTNIGHT FIGHTER','Reach a 14-day check-in streak.','gold','STREAK',(a,p)=>rw(p).streak.best>=14,p=>[rw(p).streak.best,14]),
  N('streak_30','🌋','MONTHLY MACHINE','Reach a 30-day check-in streak.','platinum','STREAK',(a,p)=>rw(p).streak.best>=30,p=>[rw(p).streak.best,30]),
  N('streak_60','♾️','UNSTOPPABLE','Reach a 60-day check-in streak.','platinum','STREAK',(a,p)=>rw(p).streak.best>=60,p=>[rw(p).streak.best,60]),
  N('checkins_10','🚪','REGULAR VISITOR','Check in on 10 different days.','silver','STREAK',(a,p)=>CNT(p,'checkins')>=10,p=>[CNT(p,'checkins'),10]),
  N('checkins_50','🏠','SECOND HOME','Check in on 50 different days.','gold','STREAK',(a,p)=>CNT(p,'checkins')>=50,p=>[CNT(p,'checkins'),50]),
  // weekly + daily
  N('week_1','🗓️','WEEKLY WINNER','Complete a weekly quest.','silver','QUESTS',(a,p)=>CNT(p,'weekly')>=1,p=>[CNT(p,'weekly'),1]),
  N('week_10','🎖️','QUEST RUNNER','Complete 10 weekly quests.','gold','QUESTS',(a,p)=>CNT(p,'weekly')>=10,p=>[CNT(p,'weekly'),10]),
  N('sweep_1','🧹','FULL SWEEP','Complete all 4 weekly quests in one week.','gold','QUESTS',(a,p)=>CNT(p,'sweep')>=1,p=>[CNT(p,'sweep'),1]),
  N('sweep_4','👑','SWEEP MASTER','Sweep the weekly quests 4 times.','platinum','QUESTS',(a,p)=>CNT(p,'sweep')>=4,p=>[CNT(p,'sweep'),4]),
  N('perfect_1','🎯','TRIPLE THREAT','Finish all 3 daily challenges in one day.','silver','QUESTS',(a,p)=>CNT(p,'perfect')>=1,p=>[CNT(p,'perfect'),1]),
  N('perfect_7','💫','PERFECT WEEK','Finish all 3 daily challenges on 7 different days.','gold','QUESTS',(a,p)=>CNT(p,'perfect')>=7,p=>[CNT(p,'perfect'),7]),
  N('gotd_1','⭐','GAME OF THE DAY','Finish the Game of the Day.','bronze','EXPLORER',(a,p)=>CNT(p,'gotd')>=1,p=>[CNT(p,'gotd'),1]),
  N('gotd_7','🌟','DAILY DRIVER','Finish the Game of the Day 7 times.','silver','EXPLORER',(a,p)=>CNT(p,'gotd')>=7,p=>[CNT(p,'gotd'),7]),
  N('gotd_30','💎','GAME-A-DAY','Finish the Game of the Day 30 times.','gold','EXPLORER',(a,p)=>CNT(p,'gotd')>=30,p=>[CNT(p,'gotd'),30]),
  // levels
  N('lvl_5','🔰','RISING STAR','Reach Level 5.','bronze','RANK',(a,p)=>lvlOf(p)>=5,p=>[lvlOf(p),5]),
  N('lvl_10','🛡️','CABINET REGULAR','Reach Level 10.','silver','RANK',(a,p)=>lvlOf(p)>=10,p=>[lvlOf(p),10]),
  N('lvl_20','⚔️','COIN CRUSHER','Reach Level 20.','gold','RANK',(a,p)=>lvlOf(p)>=20,p=>[lvlOf(p),20]),
  N('lvl_30','🏆','NEON LEGEND','Reach Level 30.','platinum','RANK',(a,p)=>lvlOf(p)>=30,p=>[lvlOf(p),30]),
  // new games
  N('td_win','🛰️','GRID COMMANDER','Survive all 25 waves in Grid Guardians.','gold','CHAMPION',(a,p)=>winsN(p,'grid-guardians.html')>=1,null),
  N('td_play','🧱','FIRST TOWER','Start Grid Guardians 3 times.','bronze','COLLECTOR',(a,p)=>playedN(p,'grid-guardians.html')>=3,p=>[playedN(p,'grid-guardians.html'),3]),
  N('hop_500','🚀','SKY CLIMBER','Score 500 in Sky Hop.','bronze','SCORE',(a,p)=>bestN(p,'sky-hop.html')>=500,p=>[bestN(p,'sky-hop.html'),500]),
  N('hop_2500','🌌','ORBIT BOUND','Score 2,500 in Sky Hop.','gold','SCORE',(a,p)=>bestN(p,'sky-hop.html')>=2500,p=>[bestN(p,'sky-hop.html'),2500]),
  N('sudoku_win','🧩','PUZZLE MIND','Solve a Sudoku board.','silver','CHAMPION',(a,p)=>(winsN(p,'golden-sudoku.html')+winsN(p,'neon-sudoku.html'))>=1,null),
  N('sudoku_10','🧠','SUDOKU SAGE','Solve 10 Sudoku boards.','gold','CHAMPION',(a,p)=>(winsN(p,'golden-sudoku.html')+winsN(p,'neon-sudoku.html'))>=10,p=>[(winsN(p,'golden-sudoku.html')+winsN(p,'neon-sudoku.html')),10]),
  // stick mania: gun fu, stick fury, shadow protocol
  N('gf_play','🔫','FIRST BLOOD','Play Gun Fu.','bronze','STICK MANIA',(a,p)=>playedN(p,GF)>=1,null),
  N('gf_tut','🎓','GUN FU GRADUATE','Finish the Gun Fu tutorial.','bronze','STICK MANIA',(a,p)=>ACH(p,GF,'tut'),null),
  N('gf_ch1','🚪','KICKED THE DOOR IN','Clear Chapter 1 of Gun Fu.','bronze','STICK MANIA',(a,p)=>ACH(p,GF,'ch1'),null),
  N('gf_ch3','⚓','DOCKS CLEARED','Clear Chapter 3 of Gun Fu.','silver','STICK MANIA',(a,p)=>ACH(p,GF,'ch3'),null),
  N('gf_steal','🚗','GRAND THEFT STICKMAN','Steal an enemy car on the Gun Fu highway.','silver','STICK MANIA',(a,p)=>ACH(p,GF,'steal'),null),
  N('gf_heli','🚁','ANTI-AIR','Shoot down the helicopter gunship in Gun Fu.','gold','STICK MANIA',(a,p)=>ACH(p,GF,'heli'),null),
  N('gf_hwy','🛣️','KING OF THE ROAD','Beat Diesel Jack on the Gun Fu highway.','gold','STICK MANIA',(a,p)=>ACH(p,GF,'hwy'),null),
  N('gf_don','🎩','THE UNDERWORLD FALLS','Clear the final chapter of Gun Fu.','platinum','STICK MANIA',(a,p)=>ACH(p,GF,'ch7'),null),
  N('gf_hall10','🔨','HAMMER TIME','Reach wave 10 in the Gun Fu endless hallway.','gold','STICK MANIA',(a,p)=>ACH(p,GF,'hall10'),null),
  N('gf_score','💥','BODY COUNT','Score 20,000 in Gun Fu.','silver','SCORE',(a,p)=>bestN(p,GF)>=20000,p=>[bestN(p,GF),20000]),
  N('sf_win','🥋','FIRST KNOCKOUT','Win a fight in Stick Fury.','bronze','STICK MANIA',(a,p)=>ACH(p,SF,'win')||winsN(p,SF)>=1,null),
  N('sf_10','👊','DOJO REGULAR','Win 10 fights in Stick Fury.','silver','STICK MANIA',(a,p)=>winsN(p,SF)>=10,p=>[winsN(p,SF),10]),
  N('sf_arcade','👹','DEMON SLAYER','Clear arcade mode in Stick Fury.','gold','STICK MANIA',(a,p)=>ACH(p,SF,'arcade'),null),
  N('sp_m1','🕶️','ERASED NO MORE','Complete a mission in Shadow Protocol.','bronze','STICK MANIA',(a,p)=>ACH(p,SP,'m1'),null),
  N('sp_td','🤫','SILENT HANDS','Do 5 takedowns in one Shadow Protocol mission.','silver','STICK MANIA',(a,p)=>ACH(p,SP,'td5'),null),
  N('sp_m5','🏢','HALFWAY UP','Complete mission 5 of Shadow Protocol.','silver','STICK MANIA',(a,p)=>ACH(p,SP,'m5'),null),
  N('sp_s','✨','STYLE OVER EVERYTHING','Earn an S rank in Shadow Protocol.','gold','STICK MANIA',(a,p)=>ACH(p,SP,'rankS'),null),
  N('sp_all','🗼','PROTOCOL COMPLETE','Finish the last mission of Shadow Protocol.','platinum','STICK MANIA',(a,p)=>ACH(p,SP,'m10'),null),
  N('stick_all','🕺','STICK MANIAC','Play Gun Fu, Stick Fury and Shadow Protocol.','silver','STICK MANIA',(a,p)=>allPlayed(p,STICKG),p=>[cntPlayed(p,STICKG),3]),
  N('stick_legend','🏅','STICK LEGEND','Finish Gun Fu, Stick Fury arcade and Shadow Protocol.','platinum','STICK MANIA',(a,p)=>ACH(p,GF,'ch7')&&ACH(p,SF,'arcade')&&ACH(p,SP,'m10'),p=>[(ACH(p,GF,'ch7')?1:0)+(ACH(p,SF,'arcade')?1:0)+(ACH(p,SP,'m10')?1:0),3]),
  N('ls_play','💥','BOOTS ON THE GROUND','Play Stickman: Last Stand.','bronze','STICK MANIA',(a,p)=>playedN(p,LS)>=1,null),
  N('ls_special','☄️','LAST STAND!','Unleash the LAST STAND orbital strike.','bronze','STICK MANIA',(a,p)=>ACH(p,LS,'special'),null),
  N('ls_m1','🌴','JUNGLE CLEARED','Destroy IRONROOT in Stickman: Last Stand.','silver','STICK MANIA',(a,p)=>ACH(p,LS,'level1'),null),
  N('ls_m3','🏭','FOUNDRY DOWN','Destroy the FOUNDRY TITAN in Stickman: Last Stand.','gold','STICK MANIA',(a,p)=>ACH(p,LS,'level3'),null),
  N('ls_nohit','🛡️','UNTOUCHABLE','Finish a Last Stand mission without taking damage.','gold','STICK MANIA',(a,p)=>ACH(p,LS,'nohit'),null),
  N('ls_win','🎖️','THE LAST SOLDIER','Defeat OVERLORD ZERO and win Stickman: Last Stand.','platinum','STICK MANIA',(a,p)=>ACH(p,LS,'victory'),null),
  N('bk_play','🪖','NEW KRIEGIE','Play Breakout \'45.','bronze','BREAKOUT \'45',(a,p)=>playedN(p,BK)>=1,null),
  N('bk_tools','🥄','TOOLS OF THE TRADE','Grind a trowel and show it to Kowalski in Breakout \'45.','bronze','BREAKOUT \'45',(a,p)=>ACH(p,BK,'mission2'),null),
  N('bk_orders','📜','PAPER TRAIL','Steal the evacuation orders from the Kommandantur.','silver','BREAKOUT \'45',(a,p)=>ACH(p,BK,'mission4'),null),
  N('bk_out','🌲','BEYOND THE WIRE','Get outside the wire in Breakout \'45.','silver','BREAKOUT \'45',(a,p)=>ACH(p,BK,'outside'),null),
  N('bk_tunnel','⛏️','TOM, DICK OR HARRY','Escape through Kowalski\'s tunnel and reach Sweden.','gold','BREAKOUT \'45',(a,p)=>ACH(p,BK,'route_tunnel'),null),
  N('bk_bluff','🎭','PAPERS, PLEASE','Walk out the main gate in disguise and reach Sweden.','gold','BREAKOUT \'45',(a,p)=>ACH(p,BK,'route_disguise'),null),
  N('bk_ghost','👻','NEVER CAUGHT','Make the home run without ever being caught.','gold','BREAKOUT \'45',(a,p)=>ACH(p,BK,'clean'),null),
  N('bk_win','⛵','HOME RUN','Escape Stalag Waldheim and reach Sweden.','platinum','BREAKOUT \'45',(a,p)=>ACH(p,BK,'escaped'),null),
  // kitty climb
  N('rr_play','🚇','ALL ABOARD','Play Rail Rush.','bronze','RAIL RUSH',(a,p)=>playedN(p,RR)>=1,null),
  N('rr_1k','🏃','YARD DASHER','Run 1,000 m in one Rail Rush run.','bronze','RAIL RUSH',(a,p)=>ACH(p,RR,'m1000'),null),
  N('rr_coins','🪙','COIN COLLECTOR','Grab 100 coins in one Rail Rush run.','bronze','RAIL RUSH',(a,p)=>ACH(p,RR,'coin100'),null),
  N('rr_board','🛹','BOARD RIDER','Ride a hoverboard in Rail Rush.','bronze','RAIL RUSH',(a,p)=>ACH(p,RR,'board'),null),
  N('rr_jet','🚀','ROCKET RUNNER','Fly with the jetpack in Rail Rush.','silver','RAIL RUSH',(a,p)=>ACH(p,RR,'pw_jet'),null),
  N('rr_3k','🚄','EXPRESS LINE','Run 3,000 m in one Rail Rush run.','silver','RAIL RUSH',(a,p)=>ACH(p,RR,'m3000'),null),
  N('rr_runner','👟','NEW KICKS','Unlock a new runner in Rail Rush.','silver','RAIL RUSH',(a,p)=>ACH(p,RR,'runner'),null),
  N('rr_50k','🏆','RAIL LEGEND','Score 50,000 in Rail Rush.','gold','RAIL RUSH',(a,p)=>ACH(p,RR,'s50k')||bestN(p,RR)>=50000,p=>[Math.min(bestN(p,RR),50000),50000]),
  N('rr_6k','⚡','NON-STOP','Run 6,000 m in one Rail Rush run.','platinum','RAIL RUSH',(a,p)=>ACH(p,RR,'m6000'),null),
  N('dg_play','🏝️','WASHED ASHORE','Play Dead Ground.','bronze','DEAD GROUND',(a,p)=>playedN(p,DG)>=1,null),
  N('dg_kill1','🧟','FIRST BLOOD','Kill a zombie in Dead Ground.','bronze','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_kill1'),null),
  N('dg_craft','⚒️','HANDY','Craft something in Dead Ground.','bronze','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_craft'),null),
  N('dg_night1','🌙','FIRST NIGHT','Survive your first night in Dead Ground.','bronze','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_night1'),null),
  N('dg_tent','⛺','HOME BASE','Build a tent to respawn at in Dead Ground.','bronze','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_tent'),null),
  N('dg_bench','🛠️','WORKSHOP','Build a workbench in Dead Ground.','silver','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_bench'),null),
  N('dg_base','🧱','FORTIFIED','Build 12 walls and doors in Dead Ground.','silver','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_base'),null),
  N('dg_gun','🔫','ARMED','Get a gun in Dead Ground.','silver','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_gun'),null),
  N('dg_military','🎖️','RAIDER','Loot a military crate in Dead Ground.','silver','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_military'),null),
  N('dg_kill50','💀','HORDE BREAKER','Kill 50 zombies in Dead Ground.','silver','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_kill50'),null),
  N('dg_day4','☀️','SURVIVOR','Reach day 4 in Dead Ground.','gold','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_day4')||bestN(p,DG)>=4,p=>[Math.min(bestN(p,DG),4),4]),
  N('dg_kill250','⚰️','ZOMBIE SLAYER','Kill 250 zombies in Dead Ground.','gold','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_kill250'),null),
  N('dg_day8','🏚️','HARDENED','Reach day 8 in Dead Ground.','gold','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_day8')||bestN(p,DG)>=8,p=>[Math.min(bestN(p,DG),8),8]),
  N('dg_day15','👑','KING OF THE ISLAND','Reach day 15 in Dead Ground.','platinum','DEAD GROUND',(a,p)=>ACH(p,DG,'dg_day15')||bestN(p,DG)>=15,p=>[Math.min(bestN(p,DG),15),15]),
  N('crs_play','💎','FIRST FACET','Play Crownstone.','bronze','CROWNSTONE',(a,p)=>playedN(p,CRS)>=1,null),
  N('crs_10k','👑','JEWELLER','Score 10,000 in Crownstone.','silver','CROWNSTONE',(a,p)=>bestN(p,CRS)>=10000,p=>[Math.min(bestN(p,CRS),10000),10000]),
  N('crs_50k','💍','CROWN JEWELS','Score 50,000 in Crownstone.','gold','CROWNSTONE',(a,p)=>bestN(p,CRS)>=50000,p=>[Math.min(bestN(p,CRS),50000),50000]),
  N('zt_play','🏎️','IGNITION','Play ZEROTORQUE.','bronze','ZEROTORQUE',(a,p)=>playedN(p,'zerotorque.html')>=1,null),
  N('zt_finish','🏁','CHEQUERED FLAG','Finish a race in ZEROTORQUE.','bronze','ZEROTORQUE',(a,p)=>ZTA(p,'zt_finish'),null),
  N('zt_podium','🥉','PODIUM FINISH','Finish in the top three in a ZEROTORQUE race.','silver','ZEROTORQUE',(a,p)=>ZTA(p,'zt_podium'),null),
  N('zt_win','🏆','FIRST PAST THE FLAG','Win a race in ZEROTORQUE.','gold','ZEROTORQUE',(a,p)=>ZTA(p,'zt_win'),null),
  N('zt_clean_win','✨','CLEAN SWEEP','Win a ZEROTORQUE race without a single incident.','gold','ZEROTORQUE',(a,p)=>ZTA(p,'zt_clean_win'),null),
  N('zt_new_car','🔑','NEW KEYS','Buy a new car at the ZEROTORQUE dealership.','silver','ZEROTORQUE',(a,p)=>ZTA(p,'zt_new_car'),null),
  N('iv_play','🎖️','BEHIND ENEMY LINES','Play IRON VEIL.','bronze','IRON VEIL',(a,p)=>playedN(p,'iron-veil.html')>=1,null),
  N('iv_m1','⚓','QUIET HARBOUR','Complete Operation 01 in IRON VEIL.','silver','IRON VEIL',(a,p)=>IVA(p,'iron_veil_mission_1_clear'),null),
  N('iv_ghost','👻','GHOST OF THE VEIL','Finish an IRON VEIL mission without raising a single alarm.','gold','IRON VEIL',(a,p)=>IVA(p,'iron_veil_ghost'),null),
  N('iv_srank','🏅','S-RANK OPERATIVE','Earn an S rating on an IRON VEIL mission.','gold','IRON VEIL',(a,p)=>IVA(p,'iron_veil_s_rank'),null),
  N('iv_all','🎗️','OPERATION LONG NIGHT','Complete all six IRON VEIL operations.','platinum','IRON VEIL',(a,p)=>[1,2,3,4,5,6].every(i=>IVA(p,'iron_veil_mission_'+i+'_clear')),p=>[[1,2,3,4,5,6].filter(i=>IVA(p,'iron_veil_mission_'+i+'_clear')).length,6]),
  N('nrun_play','⚡','ROOFTOP COURIER','Play NEON//RUNNER.','bronze','NEON//RUNNER',(a,p)=>playedN(p,'neon-runner.html')>=1,null),
  N('nr_5k','🌀','GRAVITY BENDER','Score 5,000 in NEON//RUNNER.','silver','NEON//RUNNER',(a,p)=>bestN(p,'neon-runner.html')>=5000,p=>[Math.min(bestN(p,'neon-runner.html'),5000),5000]),
  N('nr_clear','🏙️','NEON DISTRICT SAVED','Defeat the Sentinel and clear Level 01 in NEON//RUNNER.','gold','NEON//RUNNER',(a,p)=>{const s=st(p,'neon-runner.html');return !!(s&&s.achievements&&s.achievements.neon_district_clear)},null),
  N('plus_quetzal','🐍','QUETZAL','Play Quetzal.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'quetzal.html')>=1,null),
  N('plus_ricochet_nova','🌌','RICOCHET NOVA','Play Ricochet Nova.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'ricochet-nova.html')>=1,null),
  N('plus_gilded_sigil','⚗️','GILDED SIGIL','Play Gilded Sigil.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'gilded-sigil.html')>=1,null),
  N('plus_pufflings','🐡','PUFFLINGS','Play Pufflings.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'pufflings.html')>=1,null),
  N('plus_tomekeeper','📜','TOMEKEEPER','Play Tomekeeper.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'tomekeeper.html')>=1,null),
  N('plus_sparkwright','🎆','SPARKWRIGHT','Play Sparkwright.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'sparkwright.html')>=1,null),
  N('plus_grand_vault','💰','GRAND VAULT','Play Grand Vault.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'grand-vault.html')>=1,null),
  N('plus_nebula_magnet','🧲','NEBULA MAGNET','Play Nebula Magnet.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'nebula-magnet.html')>=1,null),
  N('plus_astra_bounce','✨','ASTRA BOUNCE','Play Astra Bounce.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'astra-bounce.html')>=1,null),
  N('plus_opal_lagoon','🫧','OPAL LAGOON','Play Opal Lagoon.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'opal-lagoon.html')>=1,null),
  N('plus_jade_dynasty','🀄','JADE DYNASTY','Play Jade Dynasty.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'jade-dynasty.html')>=1,null),
  N('plus_royal_ludo','🎲','ROYAL LUDO','Play Royal Ludo.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'royal-ludo.html')>=1,null),
  N('plus_imperial_snooker','🎱','IMPERIAL SNOOKER','Play Imperial Snooker.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'imperial-snooker.html')>=1,null),
  N('plus_royal_spider','🕷️','ROYAL SPIDER','Play Royal Spider.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'royal-spider.html')>=1,null),
  N('plus_serpents_ladders','🪜','SERPENTS & LADDERS','Play Serpents & Ladders.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'serpents-ladders.html')>=1,null),
  N('plus_grandmaster_chess','♟️','GRANDMASTER CHESS','Play Grandmaster Chess.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'grandmaster-chess.html')>=1,null),
  N('plus_royal_checkers','👑','ROYAL CHECKERS','Play Royal Checkers.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'royal-checkers.html')>=1,null),
  N('plus_imperial_dominoes','🁫','IMPERIAL DOMINOES','Play Imperial Dominoes.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'imperial-dominoes.html')>=1,null),
  N('plus_naval_battleships','🚢','NAVAL BATTLESHIPS','Play Naval Battleships.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'naval-battleships.html')>=1,null),
  N('plus_imperial_pinball','🎰','IMPERIAL PINBALL','Play Imperial Pinball.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'imperial-pinball.html')>=1,null),
  N('plus_royal_rally','🏓','ROYAL RALLY','Play Royal Rally.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'royal-rally.html')>=1,null),
  N('plus_blade_dojo','🍉','BLADE DOJO','Play Blade Dojo.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'blade-dojo.html')>=1,null),
  N('plus_skycrest','🐦','SKYCREST','Play Skycrest.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'skycrest.html')>=1,null),
  N('plus_viper_3d','🐍','VIPER 3D','Play Viper 3D.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'viper-3d.html')>=1,null),
  N('plus_supersonic','⚽','SUPERSONIC STRIKERS','Play Supersonic Strikers.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'supersonic-strikers.html')>=1,null),
  N('plus_royal_siege','🏰','ROYAL SIEGE','Play Royal Siege.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'royal-siege.html')>=1,null),
  N('plus_resonance','🧩','RESONANCE','Play Resonance.','bronze','RETRO WORLD PLUS',(a,p)=>playedN(p,'resonance.html')>=1,null),
  N('mono_all','⬛','BLACK AND WHITE','Play all five Mono Five games.','silver','MONO FIVE',(a,p)=>['mono-rally.html','mono-stacks.html','mono-snake.html','mono-siege.html','mono-maze.html'].every(id=>playedN(p,id)>=1),p=>[['mono-rally.html','mono-stacks.html','mono-snake.html','mono-siege.html','mono-maze.html'].filter(id=>playedN(p,id)>=1).length,5]),
  N('solitaire_win','♠️','CARD SHARP','Win a game of Solitaire.','silver','SOLITAIRE FIVE',(a,p)=>winsN(p,'classic-solitaire.html')>=1,null),
  N('classic_all','🃏','FULL DECK','Play all five Solitaire Five games.','silver','SOLITAIRE FIVE',(a,p)=>['classic-solitaire.html','classic-mahjong.html','classic-freecell.html','classic-tripeaks.html','classic-spider.html'].every(id=>playedN(p,id)>=1),p=>[['classic-solitaire.html','classic-mahjong.html','classic-freecell.html','classic-tripeaks.html','classic-spider.html'].filter(id=>playedN(p,id)>=1).length,5]),
  N('golden_all','🌻','GOLDEN HAND','Play all five Golden Five puzzles.','silver','GOLDEN FIVE',(a,p)=>['golden-word.html','golden-tiles.html','golden-sudoku.html','golden-pairs.html','golden-chime.html'].every(id=>playedN(p,id)>=1),p=>[['golden-word.html','golden-tiles.html','golden-sudoku.html','golden-pairs.html','golden-chime.html'].filter(id=>playedN(p,id)>=1).length,5]),
  N('pocket_all','🖐️','FULL HAND','Play all five Pocket Five puzzles.','silver','POCKET FIVE',(a,p)=>['pocket-snap.html','pocket-slide.html','pocket-drop.html','pocket-link.html','pocket-flip.html'].every(id=>playedN(p,id)>=1),p=>[['pocket-snap.html','pocket-slide.html','pocket-drop.html','pocket-link.html','pocket-flip.html'].filter(id=>playedN(p,id)>=1).length,5]),
  N('plus_all','🏛️','PLUS COLLECTOR','Play all 27 Retro World Plus games.','gold','RETRO WORLD PLUS',(a,p)=>['quetzal.html','ricochet-nova.html','gilded-sigil.html','pufflings.html','tomekeeper.html','sparkwright.html','grand-vault.html','nebula-magnet.html','astra-bounce.html','opal-lagoon.html','jade-dynasty.html','royal-ludo.html','imperial-snooker.html','royal-spider.html','serpents-ladders.html','grandmaster-chess.html','royal-checkers.html','imperial-dominoes.html','naval-battleships.html','imperial-pinball.html','royal-rally.html','blade-dojo.html','skycrest.html','viper-3d.html','royal-siege.html','resonance.html','supersonic-strikers.html'].filter(id=>playedN(p,id)>=1).length>=27,p=>{const L=['quetzal.html','ricochet-nova.html','gilded-sigil.html','pufflings.html','tomekeeper.html','sparkwright.html','grand-vault.html','nebula-magnet.html','astra-bounce.html','opal-lagoon.html','jade-dynasty.html','royal-ludo.html','imperial-snooker.html','royal-spider.html','serpents-ladders.html','grandmaster-chess.html','royal-checkers.html','imperial-dominoes.html','naval-battleships.html','imperial-pinball.html','royal-rally.html','blade-dojo.html','skycrest.html','viper-3d.html','royal-siege.html','resonance.html','supersonic-strikers.html'];return [L.filter(id=>playedN(p,id)>=1).length,27]}),
  N('kc_play','🐱','FIRST PAWS','Play Kitty Climb.','bronze','KITTY CLIMB',(a,p)=>playedN(p,KC)>=1,null),
  N('kc_roof','🌇','ROOFTOP RAMBLER','Climb to the Sunset Rooftops (70 m) in Kitty Climb.','bronze','KITTY CLIMB',(a,p)=>ACH(p,KC,'roof')||bestN(p,KC)>=70,p=>[Math.min(bestN(p,KC),70),70]),
  N('kc_wall','🧗','PARKOUR PAWS','Do 10 wall jumps in one Kitty Climb run.','bronze','KITTY CLIMB',(a,p)=>ACH(p,KC,'wall10'),null),
  N('kc_sky','☁️','HEAD IN THE CLOUDS','Reach the Cotton-Candy Sky (170 m) in Kitty Climb.','silver','KITTY CLIMB',(a,p)=>ACH(p,KC,'sky')||bestN(p,KC)>=170,p=>[Math.min(bestN(p,KC),170),170]),
  N('kc_fish','🐟','FISH FEAST','Catch 50 fish in one Kitty Climb run.','silver','KITTY CLIMB',(a,p)=>ACH(p,KC,'fish50'),null),
  N('kc_cats','😺','CAT COLLECTOR','Climb with every cat in Kitty Climb.','silver','KITTY CLIMB',(a,p)=>ACH(p,KC,'allcats'),null),
  N('kc_power','🧶','FULLY POWERED','Have the feather and the yarn active at the same time.','silver','KITTY CLIMB',(a,p)=>ACH(p,KC,'powered'),null),
  N('kc_space','🌙','SPACE CAT','Reach Starry Space (300 m) in Kitty Climb.','gold','KITTY CLIMB',(a,p)=>ACH(p,KC,'space')||bestN(p,KC)>=300,p=>[Math.min(bestN(p,KC),300),300]),
  N('kc_moon','🍭','SWEET TOOTH','Reach the Candy Moon (420 m) in Kitty Climb.','gold','KITTY CLIMB',(a,p)=>ACH(p,KC,'moon')||bestN(p,KC)>=420,p=>[Math.min(bestN(p,KC),420),420]),
  N('kc_nebula','🌈','RAINBOW RIDER','Reach the Rainbow Nebula (560 m) in Kitty Climb.','gold','KITTY CLIMB',(a,p)=>ACH(p,KC,'nebula')||bestN(p,KC)>=560,p=>[Math.min(bestN(p,KC),560),560]),
  N('kc_kingdom','👑','ROYAL WHISKERS','Reach the Kitty Kingdom (720 m) in Kitty Climb.','platinum','KITTY CLIMB',(a,p)=>ACH(p,KC,'kingdom')||bestN(p,KC)>=720,p=>[Math.min(bestN(p,KC),720),720]),
  N('kc_500','🚀','COSMIC KITTY','Climb 500 m in Kitty Climb.','platinum','KITTY CLIMB',(a,p)=>ACH(p,KC,'m500')||bestN(p,KC)>=500,p=>[Math.min(bestN(p,KC),500),500]),
  // stick ops: blackout
  N('so_play','🪖','ECHO-6 DEPLOYED','Deploy on a Stick Ops: Blackout mission.','bronze','STICK OPS',(a,p)=>playedN(p,SO)>=1,null),
  N('so_m1','🌙','NIGHTFALL','Rescue SPARROW in Stick Ops mission 1.','bronze','STICK OPS',(a,p)=>ACH(p,SO,'m1'),null),
  N('so_m3','💡','LIGHTS OUT','Complete BLACKOUT, Stick Ops mission 3.','silver','STICK OPS',(a,p)=>ACH(p,SO,'m3'),null),
  N('so_m5','✈️','SKYFALL','Complete SKYFALL, Stick Ops mission 5.','silver','STICK OPS',(a,p)=>ACH(p,SO,'m5'),null),
  N('so_clean','🫡','NOBODY LEFT BEHIND','Finish a Stick Ops mission without dying.','gold','STICK OPS',(a,p)=>ACH(p,SO,'nodeath'),null),
  N('so_s','⭐','S-RANK OPERATOR','Earn an S rank in Stick Ops.','gold','STICK OPS',(a,p)=>ACH(p,SO,'rankS'),null),
  N('so_win','☀️','BLACK SUN DOWN','Finish the Stick Ops: Blackout campaign.','platinum','STICK OPS',(a,p)=>ACH(p,SO,'campaign'),null),
  // ghostblade
  N('gb_play','🗡️','INTO THE SHADOWS','Start a Ghostblade mission.','bronze','GHOSTBLADE',(a,p)=>playedN(p,GBL)>=1,null),
  N('gb_m1','🏯','FIRST CONTRACT','Complete the first Ghostblade mission.','bronze','GHOSTBLADE',(a,p)=>ACH(p,GBL,'m1'),null),
  N('gb_air','🦅','DEATH FROM ABOVE','Land an air assassination in Ghostblade.','silver','GHOSTBLADE',(a,p)=>ACH(p,GBL,'air'),null),
  N('gb_m5','🌕','HALF MOON','Complete Ghostblade mission 5.','silver','GHOSTBLADE',(a,p)=>ACH(p,GBL,'m5'),null),
  N('gb_ghost','👤','NEVER THERE','Finish a Ghostblade mission undetected, with no bodies found and no alarms.','gold','GHOSTBLADE',(a,p)=>ACH(p,GBL,'ghost'),null),
  N('gb_s','💮','BLADE MASTER','Earn an S rank in Ghostblade.','gold','GHOSTBLADE',(a,p)=>ACH(p,GBL,'rankS'),null),
  N('gb_win','⛩️','THE CITY IS YOURS','Finish all ten Ghostblade missions.','platinum','GHOSTBLADE',(a,p)=>ACH(p,GBL,'campaign'),null),
  // block rig 3d
  N('br3_play','🧊','THIRD DIMENSION','Play Block Rig 3D.','bronze','BLOCK RIG 3D',(a,p)=>playedN(p,BR3)>=1,null),
  N('br3_legs','🦿','WALKER IN 3D','Finish a Block Rig 3D level with a walker.','bronze','BLOCK RIG 3D',(a,p)=>ACH(p,BR3,'legs'),null),
  N('br3_lv5','🛠️','3D GARAGE HERO','Clear 5 Block Rig 3D levels.','silver','BLOCK RIG 3D',(a,p)=>ACH(p,BR3,'lv5'),null),
  N('br3_jets','🚀','3D ROCKET MECHANIC','Finish a Block Rig 3D level using jets.','silver','BLOCK RIG 3D',(a,p)=>ACH(p,BR3,'jets'),null),
  N('br3_lv10','🏁','3D MASTER BUILDER','Clear all 10 Block Rig 3D levels.','gold','BLOCK RIG 3D',(a,p)=>ACH(p,BR3,'lv10'),null),
  N('br3_stars','🌟','PERFECT RIG 3D','Earn all 30 stars in Block Rig 3D.','platinum','BLOCK RIG 3D',(a,p)=>ACH(p,BR3,'stars30'),null),
  // neon rift
  N('nr_play','🔷','ENTER THE RIFT','Play Neon Rift.','bronze','NEON RIFT',(a,p)=>PLNR(p)>=1,null),
  N('nr_w4','🔶','WARMED UP','Reach wave 4 in Neon Rift.','bronze','NEON RIFT',(a,p)=>ACHNR(p,'wave4')||ACHNR(p,'wave8'),null),
  N('nr_boss','💠','RIFT BREAKER','Destroy a Neon Rift boss.','silver','NEON RIFT',(a,p)=>ACHNR(p,'boss'),null),
  N('nr_w12','🔺','DEEP RIFT','Reach wave 12 in Neon Rift.','gold','NEON RIFT',(a,p)=>ACHNR(p,'wave12'),null),
  N('nr_score','🎶','ON THE BEAT','Score 25,000 in Neon Rift.','gold','NEON RIFT',(a,p)=>BNR(p)>=25000,p=>[BNR(p),25000]),
  N('nr_w16','🌀','RIFT LORD','Reach wave 16 in Neon Rift.','platinum','NEON RIFT',(a,p)=>ACHNR(p,'wave16'),null),
  // secrets
  N('night_owl','🦉','NIGHT OWL','Play a game between midnight and 5 AM.','silver','SECRET',(a,p)=>!!rw(p).flags.night,null,true),
  N('early_bird','🐦','EARLY BIRD','Play a game between 5 AM and 8 AM.','silver','SECRET',(a,p)=>!!rw(p).flags.early,null,true),
  N('weekend_warrior','🏖️','WEEKEND WARRIOR','Play on a Saturday and a Sunday.','silver','SECRET',(a,p)=>!!(rw(p).flags.sat&&rw(p).flags.sun),null,true),
  N('comeback','🔙','THE RETURN','Come back after a week away.','gold','SECRET',(a,p)=>!!rw(p).flags.comeback,null,true),
  N('one_more','🔁','ONE MORE GAME','Finish 5 sessions in a single day.','bronze','SECRET',(a,p)=>(rw(p).cnt.maxFinishDay||0)>=5,null,true),
  N('marathon_day','🏃','ARCADE ALL-NIGHTER','Start 20 sessions in a single day.','gold','SECRET',(a,p)=>(rw(p).cnt.maxPlayDay||0)>=20,null,true),
  N('frozen','🧊','SAVED BY THE FREEZE','Miss a day and keep your streak with a Streak Freeze.','silver','SECRET',(a,p)=>!!rw(p).flags.froze,null,true)
];

/* ---------- classify the old trophies (tier / category / progress) from their test source ---------- */
const LADDER={unique:[[24,'gold'],[12,'silver']],wins:[[100,'platinum'],[50,'gold'],[25,'silver']],plays:[[500,'platinum'],[200,'gold'],[100,'silver']],
  points:[[250000,'platinum'],[100000,'gold'],[25000,'silver']],tokens:[[10000,'platinum'],[5000,'gold'],[1000,'silver']],
  challenges:[[50,'gold'],[20,'silver'],[10,'silver']],maxScore:[[10000,'gold'],[2000,'silver']],finishes:[[50,'gold'],[20,'silver']]};
const KINDCAT={unique:'EXPLORER',plays:'EXPLORER',wins:'CHAMPION',finishes:'CHAMPION',points:'SCORE',maxScore:'SCORE',challenges:'QUESTS',tokens:'QUESTS'};
const PLAT=new Set(['cartridge_master','fang_campaign_clear','popshot_campaign_clear']);
const GOLD=new Set(['hellbyte_win','galactic_win','boss_win','pixel_racer_campaign','hover_bike_campaign','road_blaster_campaign','epic_trinity','premium_sky_reward','premium_galactic_reward','premium_hellbyte_reward','deep_catalog','almost_everywhere']);
function classify(t){
  if(t.tier)return;
  const src=String(t.test);let m;
  t.tier='bronze';t.cat='COLLECTOR';
  if((m=src.match(/a\.(unique|wins|plays|points|tokens|challenges|maxScore|finishes)>=(\d+)/))){
    const kind=m[1],n=+m[2];t.cat=KINDCAT[kind];
    (LADDER[kind]||[]).some(r=>{if(n>=r[0]){t.tier=r[1];return true}});
    t.prog=(a)=>[a[kind==='unique'?'unique':kind],n];t.progA=true;
  }else if((m=src.match(/playedAll\(p,\[([^\]]*)\]\)/))){
    const ids=(m[1].match(/'[^']+'/g)||[]).map(x=>x.slice(1,-1));t.tier=ids.length>=4?'silver':'bronze';t.cat='COLLECTOR';
    t.prog=p=>[cntPlayed(p,ids),ids.length];
  }else if((m=src.match(/bestAtLeast\(p,'([^']+)',([\d_]+)\)/))){
    const n=+m[2];t.tier='silver';t.cat='SCORE';t.prog=p=>[bestN(p,m[1]),n];
  }else if(/hasWon|campaign_complete|world_clear|stage_clear|contract_clear/.test(src)){t.tier='silver';t.cat='CHAMPION'}
  else if(/gamesWithPlays/.test(src)){t.tier='silver';t.cat='EXPLORER'}
  else if(/hasPlayed/.test(src)){t.tier='bronze';t.cat='COLLECTOR'}
  else if(/hasGameAchievement/.test(src)){t.tier='silver';t.cat='COLLECTOR'}
  if(t.id==='first_coin'||t.id==='first_win')t.tier='bronze';
  if(PLAT.has(t.id))t.tier='platinum';else if(GOLD.has(t.id))t.tier='gold';
  if(/^mafia_/.test(t.id))t.cat='COLLECTOR';
}
function progress(t,a,p){
  try{
    if(!t.prog)return null;
    const r=t.progA?t.prog(a):t.prog(p,a);
    if(!r)return null;return[Math.min(r[0]||0,r[1]),r[1]];
  }catch(e){return null}
}
const xpOf=t=>(TIERS[t.tier]||TIERS.bronze).xp;
function totalXp(p){
  const r=rw(p);let x=r.xp||0;
  R.defs.forEach(t=>{if(p.trophies&&p.trophies[t.id])x+=xpOf(t)});
  return x;
}

/* ---------- the hand-picked trophy list (~100) ----------
   [id, group, tier override (legacy trophies had none), description override]
   Old unlocks of trophies not on this list stay in the save file but are no longer shown. */
const G_LIFE='ARCADE LIFE',G_ACT='ACTION & ADVENTURE',G_RACE='RACING & SPORTS',G_PUZ='PUZZLES & BOARD GAMES',G_ARC='ARCADE CLASSICS';
const GROUPS=[[G_LIFE,'🕹️'],[G_ACT,'⚔️'],[G_RACE,'🏁'],[G_PUZ,'🧩'],[G_ARC,'👾']];
const CURATED=[
  ['first_coin',G_LIFE,'bronze','Play your first game.'],['cabinet_hopper',G_LIFE,'bronze'],['explorer',G_LIFE,'silver'],['half_world',G_LIFE,'silver'],
  ['almost_everywhere',G_LIFE,'gold'],['cartridge_master',G_LIFE,'platinum','Play 100 different games.'],
  ['first_win',G_LIFE,'bronze'],['ten_wins',G_LIFE,'silver'],['fifty_wins',G_LIFE,'gold'],['hundred_wins',G_LIFE,'platinum'],
  ['century',G_LIFE,'silver','Start 100 games.'],['five_hundred_credits',G_LIFE,'gold','Start 500 games.'],['favorite',G_LIFE,'bronze'],
  ['streak_3',G_LIFE],['streak_7',G_LIFE],['streak_30',G_LIFE],['week_1',G_LIFE],['sweep_1',G_LIFE],
  ['lvl_5',G_LIFE],['lvl_10',G_LIFE],['lvl_20',G_LIFE],['lvl_30',G_LIFE],
  ['night_owl',G_LIFE],['early_bird',G_LIFE],['weekend_warrior',G_LIFE],['comeback',G_LIFE],
  // action & adventure
  ['gf_don',G_ACT],['sf_arcade',G_ACT],['sp_all',G_ACT],['ls_win',G_ACT],['bk_win',G_ACT],['dg_day8',G_ACT],['so_m3',G_ACT],['so_win',G_ACT],
  ['gb_m5',G_ACT],['gb_win',G_ACT],['iv_m1',G_ACT],['iv_all',G_ACT],['jg_win',G_ACT,'gold'],['lu_win',G_ACT,'gold'],['hellbyte_win',G_ACT,'gold'],
  ['win_sandblade',G_ACT,'gold'],['win_silentwire',G_ACT,'silver'],['kc_sky',G_ACT],['kc_space',G_ACT],['nr_clear',G_ACT],
  ['block_all',G_ACT,'gold'],['br3_lv10',G_ACT],['surv_win',G_ACT],['td_win',G_ACT],['nr_boss',G_ACT],
  // racing & sports
  ['zt_finish',G_RACE],['zt_win',G_RACE],['apex_win',G_RACE,'silver'],['pixel_racer_campaign',G_RACE,'gold'],['road_blaster_campaign',G_RACE,'gold'],
  ['pod_champion',G_RACE,'gold'],['rr_3k',G_RACE],['win_bowling',G_RACE,'silver'],['win_hoops',G_RACE,'silver'],['win_penalty',G_RACE,'silver'],
  ['win_tennis',G_RACE,'silver'],['win_tabletennis',G_RACE,'silver'],['win_air',G_RACE,'silver'],['galactic_win',G_RACE,'gold'],
  ['win_archery',G_RACE,'silver'],['win_dart',G_RACE,'silver'],['ring_champ',G_RACE,'gold'],
  // puzzles & board games
  ['win_snooker',G_PUZ,'silver'],['win_chess',G_PUZ,'gold'],['win_checkers',G_PUZ,'silver'],['win_ludo',G_PUZ,'bronze'],['win_snakes',G_PUZ,'bronze'],
  ['win_c4',G_PUZ,'bronze'],['win_reversi',G_PUZ,'silver'],['win_bj',G_PUZ,'silver'],['sudoku_win',G_PUZ],['win_word',G_PUZ,'bronze'],
  ['win_flood',G_PUZ,'silver'],['win_slide',G_PUZ,'silver'],['win_pipe',G_PUZ,'silver'],['win_mines',G_PUZ,'silver'],['puzzle_mind',G_PUZ,'gold'],
  ['perfect_memory',G_PUZ,'silver'],['tile_titan',G_PUZ,'gold'],['crs_10k',G_PUZ],['plus_all',G_PUZ],
  // arcade classics
  ['win_pellet',G_ARC,'gold'],['score_rock',G_ARC,'silver'],['score_raptor',G_ARC,'silver'],['score_slice',G_ARC,'bronze'],['score_tower',G_ARC,'silver'],
  ['flap_five',G_ARC,'bronze'],['pinball_1500',G_ARC,'gold'],['catapult_750',G_ARC,'silver'],['win_frog',G_ARC,'bronze'],['win_ninja',G_ARC,'silver'],
  ['whack_champ',G_ARC,'silver'],['win_clicker',G_ARC,'silver'],['win_hunter',G_ARC,'silver'],['win_beat',G_ARC,'silver'],['hop_500',G_ARC]
];
const SECRET_IDS=['night_owl','early_bird','weekend_warrior','comeback'];
let OLD_DEFS=[];
function curate(){
  OLD_DEFS=R.defs.slice();
  const byId=new Map(OLD_DEFS.map(t=>[t.id,t]));const out=[];
  CURATED.forEach(([id,grp,tier,desc])=>{const t=byId.get(id);if(!t)return;
    t.cat=grp;if(tier)t.tier=tier;if(!t.tier)t.tier='silver';if(desc)t.desc=desc;if(SECRET_IDS.includes(id))t.hidden=true;out.push(t)});
  R.defs.length=0;out.forEach(t=>R.defs.push(t));   // same array the page evaluates, so only these unlock now
}
/* one-time: keep everyone's level when the trophy list shrinks */
function migrate(p){
  if(!p)return;const r=rw(p);if(r.v2)return;
  let old=0,now=0;const has=id=>p.trophies&&p.trophies[id];
  OLD_DEFS.forEach(t=>{if(has(t.id))old+=xpOf(t)});
  R.defs.forEach(t=>{if(has(t.id))now+=xpOf(t)});
  if(old>now)r.xp=(r.xp||0)+(old-now);
  r.v2=1;r.lvlSeen=levelInfo(totalXp(p)).level;
}

/* ---------- sounds (cute, short, from the site's own sfx) ---------- */
const SFX={small:'assets/sfx/mus_musicbox_chime_quick.mp3',big:'assets/sfx/mus_vibraphone_chime.mp3',level:'assets/sfx/retro_power_up.mp3',coin:'assets/sfx/heart_collect.mp3'};
const sfxCache={};
function muted(){try{return localStorage.getItem('rwMute')==='1'||localStorage.getItem('rw_muted')==='1'||document.documentElement.classList.contains('rw-muted')}catch(e){return false}}
function sound(k){
  if(muted())return;
  try{const a=(sfxCache[k]=sfxCache[k]||new Audio(SFX[k]));a.volume=k==='level'?.35:.45;a.currentTime=0;const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{})}catch(e){}
}

/* ---------- small bottom pop-ups ---------- */
let popQ=[],popBusy=false;
function popup(o){popQ.push(o);if(!popBusy)nextPop()}
function nextPop(){
  const o=popQ.shift();if(!o){popBusy=false;return}popBusy=true;
  let host=$('#rwxToasts');if(!host){host=el('div');host.id='rwxToasts';host.setAttribute('aria-live','polite');document.body.appendChild(host)}
  // sit above the one-time cookie notice if it's showing
  const nb=$('#rwNotice');host.style.bottom=nb&&nb.offsetParent!==null?(innerHeight-nb.getBoundingClientRect().top+10)+'px':'';
  const col=o.col||(TIERS[o.tier]||{}).col||'#ffd23f';
  const d=el('button','rwx-toast '+(o.tier||''),'<span class="rwx-toast-ic">'+o.icon+'</span><span class="rwx-toast-tx"><small>'+esc(o.kicker)+'</small><b>'+esc(o.title)+'</b></span>');
  d.type='button';d.style.setProperty('--c',col);host.appendChild(d);
  requestAnimationFrame(()=>requestAnimationFrame(()=>d.classList.add('in')));
  sound(o.snd||(o.tier==='gold'||o.tier==='platinum'?'big':'small'));
  d.addEventListener('click',()=>{if(!RoomOpen())openRoom(o.tab||'trophies')});
  setTimeout(()=>{d.classList.remove('in');setTimeout(()=>{d.remove();nextPop()},300)},o.ms||2600);
}
const RoomOpen=()=>{const m=$('#rwtRoom');return !!(m&&m.classList.contains('open'))};

/* ---------- XP / level ---------- */
function addXp(p,n,quiet){
  const r=rw(p),before=levelInfo(totalXp(p)).level;
  r.xp=(r.xp||0)+n;
  const after=levelInfo(totalXp(p)).level;
  if(r.lvlSeen==null)r.lvlSeen=before;
  if(after>r.lvlSeen){if(!quiet)levelUp(p,after);r.lvlSeen=after}
}
function checkLevel(p,quiet){
  const r=rw(p),l=levelInfo(totalXp(p)).level;
  if(r.lvlSeen==null){r.lvlSeen=l;return}
  if(l>r.lvlSeen){if(!quiet)levelUp(p,l);r.lvlSeen=l}
}
function levelUp(p,l){
  const rk=rankOf(l);rw(p).lvlSeen=l;
  popup({icon:'⬆️',kicker:'LEVEL UP',title:'Level '+l+(rk.at===l?' · '+rk.title:''),col:rk.col,snd:'level',tab:'trophies',ms:3000});
}

/* ---------- daily check-in (XP only) ---------- */
const DAY_XP=[20,25,30,40,50,60,150];
function checkinInfo(p){
  const s=rw(p).streak,t=today();
  if(s.last===t)return{claimed:true,count:s.count,day:((s.count-1)%7+7)%7};
  let will=1,froze=false;
  if(s.last){const gap=diffDays(s.last,t);
    if(gap===1)will=s.count+1;
    else if(gap>1){const missed=gap-1;if(s.freeze>=missed){will=s.count+1;froze=true}}}
  return{claimed:false,will,froze,day:(will-1)%7,count:s.count};
}
function streakNow(p){
  const r=rw(p),s=r.streak;if(!s.last)return 0;
  if(s.last===today())return s.count;
  return diffDays(s.last,today())<=1+(s.freeze||0)?s.count:0;
}
function claimCheckin(){
  const p=R.active();if(!p)return;const r=rw(p),s=r.streak,info=checkinInfo(p);if(info.claimed)return;
  const t=today(),gap=s.last?diffDays(s.last,t):0;
  if(info.froze){s.freeze-=gap-1;r.flags.froze=true}
  if(s.last&&gap>7)r.flags.comeback=true;
  s.count=info.will;s.best=Math.max(s.best||0,s.count);s.last=t;
  const xp=DAY_XP[(s.count-1)%7];
  if(s.count%7===0)s.freeze=Math.min(2,(s.freeze||0)+1);
  r.cnt.checkins=(r.cnt.checkins||0)+1;
  const w=rollWeek(p);w.checkins++;
  addXp(p,xp);
  R.evaluate(p,true);R.save();
  popup({icon:'🔥',kicker:s.count+'-day streak',title:'+'+xp+' XP · see you tomorrow!',col:'#ff8a3d',snd:'coin',tab:'daily'});
  refreshAll();
}

/* ---------- weekly quests (XP only) ---------- */
function questVal(p,q){const d=qdef(q.k);return Math.min(q.target,d?d.val(rollWeek(p)):0)}
function claimQuest(i){
  const p=R.active();if(!p)return;const r=rw(p),w=rollWeek(p),q=w.quests[i],d=qdef(q.k);
  if(!d||w.claimed[i]||questVal(p,q)<q.target)return;
  w.claimed[i]=true;r.cnt.weekly=(r.cnt.weekly||0)+1;addXp(p,d.xp*2);
  popup({icon:d.icon,kicker:'Quest complete',title:d.name+' · +'+d.xp*2+' XP',col:'#36f2ff',snd:'coin',tab:'daily'});
  const all=w.quests.every((x,j)=>w.claimed[j]);
  if(all&&!w.swept){w.swept=true;r.cnt.sweep=(r.cnt.sweep||0)+1;addXp(p,300);
    popup({icon:'🧹',kicker:'All quests done!',title:'Weekly bonus · +300 XP',col:'#ffd23f',snd:'big',tab:'daily'})}
  R.evaluate(p,true);R.save();refreshAll();
}

/* ---------- game events ---------- */
function onGame(ev){
  const d=ev.detail,p=R.active();if(!p||!d)return;
  const r=rw(p),w=rollWeek(p),t=today(),now=new Date(),h=now.getHours();
  if(r.pd.day!==t)r.pd={day:t,xp:0,plays:0,fin:0};
  const room=()=>r.pd.xp<60;
  if(d.type==='start'){
    w.plays++;if(!w.uniq.includes(d.gameId))w.uniq.push(d.gameId);
    r.pd.plays++;r.cnt.maxPlayDay=Math.max(r.cnt.maxPlayDay||0,r.pd.plays);
    if(room()){r.pd.xp+=2;r.xp+=2}
    if(h<5)r.flags.night=true;else if(h<8)r.flags.early=true;
    if(now.getDay()===6)r.flags.sat=true;if(now.getDay()===0)r.flags.sun=true;
  }
  if(d.type==='finish'){
    w.finishes++;r.pd.fin++;r.cnt.maxFinishDay=Math.max(r.cnt.maxFinishDay||0,r.pd.fin);
    const v=Number(d.value);if(Number.isFinite(v)&&d.higherBetter!==false)w.points+=Math.max(0,Math.min(5000,v));
    if(d.result==='win'){w.wins++;if(room()){r.pd.xp+=15;r.xp+=15}}
    if(room()){r.pd.xp+=6;r.xp+=6}
  }
}
function onAfter(){const p=R.active();if(!p)return;checkLevel(p);R.save();refreshAll()}

/* ---------- unlock pop-ups (called by the page's trophy check) ---------- */
function unlocked(list){
  const p=R.active();if(p){const r=rw(p);list.forEach(t=>{r.recent.unshift({id:t.id,at:Date.now()})});r.recent=r.recent.slice(0,12);r.unseen=(r.unseen||0)+list.length;checkLevel(p)}
  const sorted=list.slice().sort((a,b)=>TIER_ORDER.indexOf(b.tier||'bronze')-TIER_ORDER.indexOf(a.tier||'bronze'));
  sorted.slice(0,2).forEach(t=>popup({icon:t.icon,kicker:'Trophy unlocked · '+(TIERS[t.tier]||TIERS.bronze).name.toLowerCase(),title:t.name,tier:t.tier,tab:'trophies'}));
  if(sorted.length>2)popup({icon:'🏆',kicker:'And more!',title:'+'+(sorted.length-2)+' more trophies',tier:'silver',tab:'trophies'});
  setTimeout(refreshAll,50);
}

/* ---------- the panel ---------- */
let room,curTab='trophies',show='all',creating=false;
function buildRoom(){
  room=el('div');room.id='rwtRoom';room.setAttribute('aria-hidden','true');room.setAttribute('role','dialog');room.setAttribute('aria-modal','true');room.setAttribute('aria-label','Your profile and trophies');
  room.innerHTML='<div class="rwx-win"><button type="button" class="rwx-x" aria-label="Close">×</button><div class="rwx-body"></div></div>';
  document.body.appendChild(room);
  $('.rwx-x',room).addEventListener('click',closeRoom);
  room.addEventListener('click',e=>{if(e.target===room)closeRoom()});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&RoomOpen())closeRoom()});
}
function openRoom(tab){
  const p=R.active();
  creating=!p;
  if(tab)curTab=tab;
  if(!['trophies','daily','me'].includes(curTab))curTab=curTab==='quests'?'daily':'trophies';
  if(p){migrate(p);rollWeek(p);R.evaluate(p,false);rw(p).unseen=0;R.save()}
  room.classList.add('open');room.setAttribute('aria-hidden','false');document.body.classList.add('rwx-lock');
  render();
  setTimeout(()=>{const f=$('.rwx-tabs .on',room)||$('#rwxName',room);if(f)f.focus()},50);
}
function closeRoom(){room.classList.remove('open');room.setAttribute('aria-hidden','true');document.body.classList.remove('rwx-lock');refreshAll()}

function counts(p){const out={total:R.defs.length,done:0};R.defs.forEach(t=>{if(p.trophies&&p.trophies[t.id])out.done++});return out}
function medal(t,has){
  const T=TIERS[t.tier]||TIERS.bronze,secret=t.hidden&&!has;
  return '<span class="rwx-medal '+t.tier+(has?' has':'')+'" style="--c:'+T.col+'"><i>'+(secret?'❓':t.icon)+'</i></span>';
}
function head(p){
  const li=levelInfo(totalXp(p)),rk=rankOf(li.level),av=R.avatar(p.avatar),c=counts(p),pct=Math.round(100*li.into/li.need);
  return '<div class="rwx-head" style="--rk:'+rk.col+'"><button type="button" class="rwx-av" data-tab="me" title="Change picture">'+esc(av.icon)+'</button>'+
    '<div class="rwx-who"><b>'+esc(p.name)+'</b><span>Level '+li.level+' · <em>'+rk.title+'</em></span><div class="rwx-xp" title="'+li.into+' / '+li.need+' XP"><i style="width:'+pct+'%"></i></div></div>'+
    '<div class="rwx-stats"><span><b>🏆 '+c.done+'</b>/'+c.total+'</span><span><b>🔥 '+streakNow(p)+'</b> day'+(streakNow(p)===1?'':'s')+'</span></div></div>'+
    '<div class="rwx-tabs" role="tablist">'+[['trophies','🏆 Trophies'],['daily','🔥 Daily'+(attention(p)?' <i class="rwx-dot"></i>':'')],['me','👤 Profile']].map(([k,l])=>'<button type="button" role="tab" aria-selected="'+(curTab===k)+'" class="'+(curTab===k?'on':'')+'" data-tab="'+k+'">'+l+'</button>').join('')+'</div>';
}
function render(){
  if(!room)return;const body=$('.rwx-body',room),p=R.active();
  if(creating||!p){renderCreate(body,!p);return}
  let h=head(p)+'<div class="rwx-pane">';
  h+=({trophies:paneTrophies,daily:paneDaily,me:paneMe})[curTab](p)+'</div>';
  body.innerHTML=h;bind(body,p);
}

/* trophies */
function paneTrophies(p){
  const a=R.agg(p),r=rw(p);let h='';
  const pins=r.pinned.map(id=>R.defs.find(t=>t.id===id)).filter(t=>t&&p.trophies[t.id]);
  h+='<div class="rwx-show"><small>Showcase</small>'+[0,1,2].map(i=>{const t=pins[i];return t?'<div class="rwx-sc">'+medal(t,true)+'<b>'+esc(t.name)+'</b></div>':'<div class="rwx-sc empty"><span class="rwx-medal"><i>📌</i></span><b>Pin a trophy</b></div>'}).join('')+'</div>';
  h+='<div class="rwx-filter">'+[['all','All'],['has','Earned'],['todo','To do']].map(([k,l])=>'<button type="button" data-show="'+k+'" class="'+(show===k?'on':'')+'">'+l+'</button>').join('')+'</div>';
  GROUPS.forEach(([g,ic])=>{
    let list=R.defs.filter(t=>t.cat===g);const done=list.filter(t=>p.trophies[t.id]).length;
    if(show==='has')list=list.filter(t=>p.trophies[t.id]);if(show==='todo')list=list.filter(t=>!p.trophies[t.id]);
    if(!list.length)return;
    list.sort((x,y)=>(p.trophies[y.id]?1:0)-(p.trophies[x.id]?1:0)||TIER_ORDER.indexOf(x.tier)-TIER_ORDER.indexOf(y.tier));
    h+='<h3 class="rwx-h"><span>'+ic+' '+g.toLowerCase()+'</span><em>'+done+' / '+R.defs.filter(t=>t.cat===g).length+'</em></h3><div class="rwx-grid">';
    list.forEach(t=>{const has=!!p.trophies[t.id],secret=t.hidden&&!has,pr=!has&&!secret?progress(t,a,p):null,pin=r.pinned.includes(t.id);
      h+='<div class="rwx-t'+(has?' has':'')+'" title="'+esc(secret?'Secret trophy':t.desc)+'">'+medal(t,has)+'<b>'+esc(secret?'Secret':t.name)+'</b><small>'+esc(secret?'Keep playing to discover it':t.desc)+'</small>'+
        (pr&&pr[0]>0?'<span class="rwx-bar"><i style="width:'+Math.round(100*pr[0]/pr[1])+'%"></i></span>':'')+
        (has?'<button type="button" class="rwx-pin'+(pin?' on':'')+'" data-pin="'+esc(t.id)+'" aria-label="'+(pin?'Unpin':'Pin to showcase')+'">'+(pin?'📌':'📍')+'</button>':'')+'</div>'});
    h+='</div>';
  });
  return h;
}
/* daily */
function paneDaily(p){
  const r=rw(p),ci=checkinInfo(p),w=rollWeek(p);let h='';
  h+='<div class="rwx-card"><div class="rwx-card-h"><b>Daily check-in</b><small>'+(ci.claimed?'Back in '+hms(untilMidnight()):'Come every day to build your streak')+'</small></div><div class="rwx-days">';
  DAY_XP.forEach((x,i)=>{const done=ci.claimed?i<=ci.day:i<ci.day,now=!ci.claimed&&i===ci.day;
    h+='<div class="rwx-day'+(done?' done':'')+(now?' now':'')+(i===6?' big':'')+'"><small>Day '+(i+1)+'</small><span>'+(done?'✓':i===6?'🎁':'🔥')+'</span><b>+'+x+'</b></div>'});
  h+='</div><button type="button" class="rwx-btn" id="rwxClaim"'+(ci.claimed?' disabled':'')+'>'+(ci.claimed?'✓ Checked in today':'Check in · +'+DAY_XP[ci.day]+' XP')+'</button>'+
    '<p class="rwx-note">❄️ '+(r.streak.freeze||0)+' streak freeze'+((r.streak.freeze||0)===1?'':'s')+': a freeze saves your streak if you miss a day. You get one every 7 days.</p></div>';
  h+='<div class="rwx-card"><div class="rwx-card-h"><b>Weekly quests</b><small>New quests in '+hms(untilMonday())+'</small></div>';
  w.quests.forEach((q,i)=>{const d=qdef(q.k);if(!d)return;const v=questVal(p,q),done=v>=q.target,cl=!!w.claimed[i],pc=Math.round(100*v/q.target);
    h+='<div class="rwx-q'+(cl?' claimed':done?' ready':'')+'"><span class="rwx-q-ic">'+(cl?'✓':d.icon)+'</span><div><b>'+d.txt(q.target)+'</b><span class="rwx-bar"><i style="width:'+pc+'%"></i></span><small>'+R.fmt(v)+' / '+R.fmt(q.target)+'</small></div>'+
      (cl?'<em>Done</em>':'<button type="button" class="rwx-btn sm" data-claim="'+i+'"'+(done?'':' disabled')+'>+'+d.xp*2+' XP</button>')+'</div>'});
  h+='<p class="rwx-note">Finish all '+w.quests.length+' for a <b>+300 XP</b> weekly bonus'+(w.swept?' ✓':'')+'.</p></div>';
  return h;
}
/* profile */
function avatarGrid(sel){
  return '<div class="rwx-avs" role="radiogroup" aria-label="Pick a picture">'+R.idn.avatars.map(a=>'<button type="button" role="radio" aria-checked="'+(a.id===sel)+'" data-av="'+esc(a.id)+'" title="'+esc(a.name)+'" class="'+(a.id===sel?'on':'')+'">'+a.icon+'</button>').join('')+'</div>';
}
function paneMe(p){
  const store=R.store(),list=Object.values(store.profiles||{}),ag=R.agg(p);let h='';
  h+='<div class="rwx-card"><div class="rwx-card-h"><b>Name &amp; picture</b></div><div class="rwx-name"><input id="rwxName" maxlength="24" value="'+esc(p.name)+'" aria-label="Player name"><button type="button" class="rwx-btn sm" id="rwxSaveName">Save</button></div>'+avatarGrid(p.avatar)+'</div>';
  h+='<div class="rwx-mini"><span><b>'+R.fmt(ag.unique)+'</b>games played</span><span><b>'+R.fmt(ag.plays)+'</b>sessions</span><span><b>'+R.fmt(ag.wins)+'</b>wins</span></div>';
  h+='<div class="rwx-card"><div class="rwx-card-h"><b>Players on this device</b><small>Great for families: everyone gets their own trophies</small></div><div class="rwx-players">'+
    list.map(q=>{const li=levelInfo(totalXp(q));return '<button type="button" class="rwx-pl'+(q.id===p.id?' on':'')+'" data-switch="'+esc(q.id)+'"><span>'+esc(R.avatar(q.avatar).icon)+'</span><b>'+esc(q.name)+'</b><small>Level '+li.level+'</small></button>'}).join('')+
    '<button type="button" class="rwx-pl add" id="rwxAdd"><span>＋</span><b>New player</b><small>Start fresh</small></button></div>'+
    (list.length>1?'<div class="rwx-del" id="rwxDelWrap"><button type="button" class="rwx-link danger" id="rwxDel">Delete '+esc(p.name)+'…</button></div>':'')+'</div>';
  h+='<div class="rwx-card"><div class="rwx-card-h"><b>Backup</b><small>Your progress is saved on this device only, never on our servers</small></div>'+
    '<div class="rwx-row"><button type="button" class="rwx-btn ghost" id="rwxExport">⬇ Download backup</button><button type="button" class="rwx-btn ghost" id="rwxImport">⬆ Restore backup</button></div>'+
    '<p class="rwx-note">Clearing your browser or private browsing can erase it, so download a backup now and then. It also moves your progress to another browser or device.</p>'+
    '<div class="rwx-id"><small>Retro ID</small><code>'+esc(R.serial(p))+'</code><button type="button" class="rwx-link" id="rwxCopy">Copy</button></div></div>';
  return h;
}
/* first time / new player */
let pick=null;
function renderCreate(body,first){
  const avs=R.idn.avatars;if(!pick||!avs.some(a=>a.id===pick))pick=avs[Math.floor(Math.random()*Math.min(24,avs.length))].id;
  const av=R.avatar(pick);
  body.innerHTML='<div class="rwx-create"><div class="rwx-big-av">'+esc(av.icon)+'</div><h2>'+(first?'Make your player':'New player')+'</h2>'+
    '<p>Collect trophies, level up and keep a daily streak. No sign-up, no email: it all stays on this device.</p>'+
    '<input id="rwxName" maxlength="24" placeholder="Your player name" aria-label="Player name" autocomplete="off">'+avatarGrid(pick)+
    '<button type="button" class="rwx-btn big" id="rwxGo">Start playing ▶</button>'+
    '<div class="rwx-row c">'+(first?'<button type="button" class="rwx-link" id="rwxImport">Restore a backup instead</button>':'<button type="button" class="rwx-link" id="rwxBack">← Back</button>')+'</div></div>';
  const go=()=>{const n=$('#rwxName',body).value.trim();if(!n){$('#rwxName',body).focus();$('#rwxName',body).classList.add('bad');return}
    const q=R.create(n,pick);creating=false;curTab='trophies';migrate(q);rollWeek(q);R.evaluate(q,false);checkLevel(q,true);R.save();render();refreshAll();sound('coin')};
  $('#rwxGo',body).addEventListener('click',go);
  $('#rwxName',body).addEventListener('keydown',e=>{if(e.key==='Enter')go()});
  $$('[data-av]',body).forEach(b=>b.addEventListener('click',()=>{pick=b.dataset.av;$('.rwx-big-av',body).textContent=R.avatar(pick).icon;$$('[data-av]',body).forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',on)})}));
  const im=$('#rwxImport',body);if(im)im.addEventListener('click',restore);
  const bk=$('#rwxBack',body);if(bk)bk.addEventListener('click',()=>{creating=false;render()});
}
function restore(){const b=$('#profileImport');if(b)b.click();const f=$('#profileImportFile');if(f){f.addEventListener('change',()=>setTimeout(()=>{creating=false;const p=R.active();if(p){migrate(p);R.save()}if(RoomOpen())render();refreshAll()},500),{once:true})}}

function bind(body,p){
  $$('[data-tab]',body).forEach(b=>b.addEventListener('click',()=>{curTab=b.dataset.tab;render();const t=$('.rwx-tabs .on',room);if(t)t.focus()}));
  $$('[data-show]',body).forEach(b=>b.addEventListener('click',()=>{show=b.dataset.show;render()}));
  $$('[data-pin]',body).forEach(b=>b.addEventListener('click',()=>togglePin(b.dataset.pin)));
  const c=$('#rwxClaim',body);if(c)c.addEventListener('click',claimCheckin);
  $$('[data-claim]',body).forEach(b=>b.addEventListener('click',()=>claimQuest(+b.dataset.claim)));
  // profile
  const nm=$('#rwxName',body),sv=$('#rwxSaveName',body);
  if(nm&&sv){const save=()=>{const v=R.clean(nm.value);p.name=v;R.save();try{R.idn.refresh()}catch(e){}render();popup({icon:'✏️',kicker:'Saved',title:'Hi, '+v+'!',col:'#36f2ff',snd:'coin',tab:'me',ms:1800})};
    sv.addEventListener('click',save);nm.addEventListener('keydown',e=>{if(e.key==='Enter')save()})}
  $$('.rwx-pane [data-av]',body).forEach(b=>b.addEventListener('click',()=>{p.avatar=b.dataset.av;R.save();try{R.idn.refresh()}catch(e){}render()}));
  $$('[data-switch]',body).forEach(b=>b.addEventListener('click',()=>{if(b.dataset.switch===p.id)return;R.switchTo(b.dataset.switch);const q=R.active();migrate(q);rollWeek(q);R.evaluate(q,false);checkLevel(q,true);R.save();render();refreshAll();popup({icon:R.avatar(q.avatar).icon,kicker:'Now playing as',title:q.name,col:'#36f2ff',snd:'coin',tab:'me',ms:1800})}));
  const add=$('#rwxAdd',body);if(add)add.addEventListener('click',()=>{creating=true;pick=null;render()});
  const del=$('#rwxDel',body);if(del)del.addEventListener('click',()=>{$('#rwxDelWrap',body).innerHTML='<span>Delete <b>'+esc(p.name)+'</b> and all their trophies? This can’t be undone.</span><button type="button" class="rwx-btn sm danger" id="rwxDelYes">Delete</button><button type="button" class="rwx-link" id="rwxDelNo">Cancel</button>';
    $('#rwxDelYes',body).addEventListener('click',()=>{if(R.remove(p.id)){const q=R.active();if(q){migrate(q);R.save()}render();refreshAll()}});$('#rwxDelNo',body).addEventListener('click',render)});
  const ex=$('#rwxExport',body);if(ex)ex.addEventListener('click',()=>{const b=$('#profileExport');if(b)b.click()});
  const im=$('#rwxImport',body);if(im)im.addEventListener('click',restore);
  const cp=$('#rwxCopy',body);if(cp)cp.addEventListener('click',()=>{try{navigator.clipboard.writeText(R.serial(p));cp.textContent='Copied ✓'}catch(e){}});
}
function togglePin(id){
  const p=R.active();if(!p)return;const r=rw(p),i=r.pinned.indexOf(id);
  if(i>=0)r.pinned.splice(i,1);else{r.pinned.push(id);if(r.pinned.length>3)r.pinned.shift()}
  R.save();render();
}

/* ---------- header buttons ---------- */
let tbtn;
function buildBtn(){
  const pb=$('#profileBtn');if(!pb||!pb.parentNode)return;
  tbtn=el('button','rwt-launch','<span class="rwt-launch-ic">🏆</span><span class="rwt-launch-tx"><b id="rwtLvl">TROPHIES</b><small id="rwtSub"></small></span><i class="rwt-dot" hidden></i>');
  tbtn.type='button';tbtn.id='rwtBtn';tbtn.setAttribute('aria-label','Open trophies');
  pb.parentNode.insertBefore(tbtn,pb.nextSibling);
  tbtn.addEventListener('click',()=>openRoom('trophies'));
  // the profile button opens the same panel (runs before the page's old profile screens)
  document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('#profileBtn');if(!b)return;e.preventDefault();e.stopImmediatePropagation();openRoom('me')},true);
}
function attention(p){
  const w=rollWeek(p);
  if(!checkinInfo(p).claimed)return true;
  return w.quests.some((q,i)=>!w.claimed[i]&&qdef(q.k)&&questVal(p,q)>=q.target);
}
function refreshBtn(){
  if(!tbtn)return;const p=R.active(),dot=$('.rwt-dot',tbtn);
  if(!p){dot.hidden=true;return}
  const li=levelInfo(totalXp(p)),rk=rankOf(li.level);
  $('#rwtLvl').textContent='LV '+li.level;tbtn.title='Level '+li.level+' · '+rk.title+' · trophies';
  tbtn.style.setProperty('--rk',rk.col);dot.hidden=!attention(p)&&!(rw(p).unseen>0);
}
function refreshAll(){
  try{refreshBtn()}catch(e){}
  if(room&&RoomOpen()&&!creating){const pane=$('.rwx-body',room),sy=pane.scrollTop,f=document.activeElement;if(f&&f.id==='rwxName')return;render();pane.scrollTop=sy}
}

/* ---------- init ---------- */
function init(){
  R.defs.forEach(classify);
  NEW_DEFS.forEach(n=>{if(!R.defs.some(t=>t.id===n.id))R.defs.push(n)});
  curate();
  window.RWP_UI={unlocked,openRoom,closeRoom};
  R.openOnboarding=()=>openRoom('me');R.openProfile=()=>openRoom('me');
  // older page code may still open the retired sign-up / profile / chooser screens: show the new panel instead
  ['onboardingModal','profileModal','profileChooserModal'].forEach(id=>{const m=document.getElementById(id);if(!m)return;
    new MutationObserver(()=>{if(m.classList.contains('open')){m.classList.remove('open');m.setAttribute('aria-hidden','true');document.body.classList.remove('onboarding-open','profile-open','profile-chooser-open');if(!RoomOpen())openRoom('me')}}).observe(m,{attributes:true,attributeFilter:['class']})});
  buildRoom();buildBtn();
  window.addEventListener('rw-game-event',onGame);window.addEventListener('rw-after-event',onAfter);
  const p=R.active();
  if(p){migrate(p);rollWeek(p);const fresh=rw(p).lvlSeen==null;R.evaluate(p,!fresh);checkLevel(p,true);R.save()}
  refreshAll();
  setInterval(()=>{if(document.hidden)return;const q=R.active();if(q)rollWeek(q);refreshBtn()},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAll()});
}
window.addEventListener('rw-bridge-ready',boot);
if(window.RWP)boot();else window.addEventListener('load',()=>setTimeout(boot,0));
})();
