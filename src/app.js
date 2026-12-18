(function(){
'use strict';
/* ============ 数据与状态 ============ */
var FACT=DATA.factory, POL=DATA.police, SIGHT=DATA.sight, DAILY=DATA.daily, PIPE=DATA.pipeline, VAULT=DATA.vault;
var EXPAND=DATA.expand, CONNECT=DATA.connect, OREO=DATA.oreo, BOOKR=DATA.review, BRANCH=DATA.branch;
var KEY='writer_en_v1';
var prog;
try{ prog=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){ prog={}; }
prog.days=prog.days||{}; prog.sentences=prog.sentences||[]; prog.works=prog.works||[];
prog.vault=prog.vault||[]; prog.vaultUsed=prog.vaultUsed||{};
prog.police=prog.police||{done:0,best:0};
prog.factory=prog.factory||{best:{},scaf:0,done:0};
prog.sight=prog.sight||{};
prog.stars=prog.stars||0;
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(prog)); }catch(e){} }

/* ============ 工具 ============ */
function $(s,el){ return (el||document).querySelector(s); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i];a[i]=a[j];a[j]=t; } return a; }
function sample(a,n){ return shuffle(a).slice(0,n); }
function pad2(n){ return ('0'+n).slice(-2); }
function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
function dateOff(ds,n){ var p=ds.split('-'); var d=new Date(+p[0],+p[1]-1,+p[2]); d.setDate(d.getDate()+n); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
function markToday(){ prog.days[todayStr()]=(prog.days[todayStr()]||0)+1; save(); }
function streak(){ var n=0,d=new Date();
  if(!prog.days[todayStr()]) d.setDate(d.getDate()-1);
  for(var g=0;g<400;g++){ var ds=d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
    if(!prog.days[ds]) break;
    n++; d.setDate(d.getDate()-1); }
  return n; }
function addStars(n){ prog.stars+=n; save(); }
function parentCard(title,lines){
  var s='<div class="panel parentcard"><h3>👨‍👩‍👧 给爸爸妈妈 · '+esc(title)+'</h3><ul>';
  for(var i=0;i<lines.length;i++) s+='<li>'+esc(lines[i])+'</li>';
  s+='</ul></div>';
  return s; }
function normKey(s){ return String(s).toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,'_').replace(/^_|_$/g,''); }
function capOk(t){ return /^[A-Z]/.test(t.trim()); }
function endOk(t){ return /[.!?]$/.test(t.trim()); }
function dotText(t){ var s=String(t==null?'':t).trim(); return endOk(s)?s:s+'.'; }
function punctBase(q){ return String(q.text==null?'':q.text).replace(/[.!?]+$/,''); }
function punctText(q){ return punctBase(q)+q.a; }

/* ============ 音频 ============ */
var curAudio=null, SEQTO=null;
var TOASTT=null;
function toast(msg){
  var el=document.getElementById('toast');
  if(!el){ el=document.createElement('div'); el.id='toast'; document.body.appendChild(el); }
  el.textContent=msg; el.className='show';
  if(TOASTT) clearTimeout(TOASTT);
  TOASTT=setTimeout(function(){ el.className=''; },2600); }
function speakEN(text){
  if(!('speechSynthesis' in window)){ toast('这台设备不能朗读，跟着文字读一读吧'); return; }
  try{ var u=new SpeechSynthesisUtterance(text); u.lang='en-GB'; u.rate=.75;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); }catch(e){ toast('这台设备不能朗读，跟着文字读一读吧'); } }
function stopAudio(){ if(SEQTO){ clearTimeout(SEQTO); SEQTO=null; }
  if(curAudio){ try{ curAudio.pause(); }catch(e){} curAudio=null; }
  if('speechSynthesis' in window){ try{ window.speechSynthesis.cancel(); }catch(e){} } }
function playKey(k,cb,orig){
  stopAudio();
  var say=(orig==null?k.slice(2).replace(/_/g,' '):String(orig));
  var src=AUDIO[k];
  if(src&&typeof Audio!=='undefined'){
    curAudio=new Audio(src);
    try{ var pr=curAudio.play(); if(pr&&pr.catch) pr.catch(function(){ speakEN(say); }); }catch(e){ speakEN(say); }
    if(cb) curAudio.onended=cb;
  } else { speakEN(say); if(cb) setTimeout(cb,1300); } }
function playText(t,cb){ playKey('w:'+normKey(t),cb,t); }
/* 功能词特殊读音（借用 p12 音标）：孤立读 'a' 会读成字母名 /eɪ/，实际读音是弱读 /ə/ */
var SOUNDOVR={a:['p12']};
function playWordAudio(w){
  var o=SOUNDOVR[String(w).toLowerCase()];
  if(o){ playPhonemes(o); return; }
  playText(w); }
function playSeq(list,gap){
  stopAudio(); var i=0;
  function nx(){ if(i>=list.length) return; var t=list[i]; i++;
    playText(t,function(){ SEQTO=setTimeout(nx,gap||550); }); }
  nx(); }
function playPhonemes(ids){
  /* 音标连播：ids=['p23','p04']，onended 链式 */
  stopAudio(); var i=0;
  function nx(){ if(i>=ids.length) return; var id=ids[i]; i++;
    var src=AUDIO[id];
    if(src&&typeof Audio!=='undefined'){
      curAudio=new Audio(src);
      curAudio.onended=nx;
      try{ var pr=curAudio.play(); if(pr&&pr.catch) pr.catch(function(){ nx(); }); }catch(e){ nx(); }
    } else { SEQTO=setTimeout(nx,300); } }
  nx(); }

/* ============ 视图骨架 ============ */
var app, NAV=[];
function show(html){ app.innerHTML=html; try{ window.scrollTo(0,0); }catch(e){} }
function topbar(title,right,noBack){
  return '<div class="topbar">'
    +(noBack?'':'<button class="tb-back" data-act="back">‹</button>')
    +'<div class="tb-title">'+title+'</div><div class="tb-right">'+(right||'')+'</div></div>'; }
function nav(k){ NAV.push(viewNow); stopAudio(); renderMain(k); }
var viewNow={k:'home'};
function renderMain(k){
  viewNow={k:k};
  if(k==='home') renderHome();
  else if(k==='factory'){ if(FA&&FA.run) renderFactoryQ(); else if(prog.factory.run) resumeFactory(); else renderFactoryIntro(); }
  else if(k==='police'){ if(CP&&CP.run) renderPoliceQ(); else if(prog.police.run) resumePolice(); else renderPoliceIntro(); }
  else if(k==='sight') renderSightHome();
  else if(k==='daily'){ if(DLC) renderDailyCloze(); else renderDaily(); }
  else if(k==='pipe') WP.scene?renderPipeStep():renderPipeHome();
  else if(k==='vault') renderVault();
  else if(k==='expand') (EX&&EX.run)?renderExpandPlay():renderExpandHome();
  else if(k==='connect') (CNX&&CNX.run)?renderConnectQ():renderConnectHome();
  else if(k==='oreo') (OR&&OR.run)?renderOreoStep():renderOreoHome();
  else if(k==='review') (BK&&BK.run)?renderReviewStep():renderReviewHome();
  else if(k==='branch') (BR&&BR.run)?renderBranchStep():renderBranchHome();
  else if(k==='works') renderWorks(); }
function back(){ stopAudio(); var p=NAV.pop(); viewNow=p||{k:'home'};
  if(p) renderMain(p.k); else renderHome(); }
function home(){ stopAudio(); NAV=[]; viewNow={k:'home'}; renderHome(); }
function dotsHtml(n,cur){ var s='';
  for(var i=0;i<n;i++) s+='<i class="'+(i<cur?'ok':(i===cur?'on':''))+'"></i>'; return s; }

/* ============ 首页 ============ */
var MODS=[
  {k:'factory',ico:'🏭',nm:'句子工厂',ds:'彩色词块，拼出英文句',cls:'',st:'第一阶'},
  {k:'police',ico:'👮',nm:'大写句号警察',ds:'修好 20 个坏句子',cls:'',st:'第一阶'},
  {k:'sight',ico:'🚂',nm:'高频词仓库',ds:'认一认 · 拼一拼 · 复习',cls:'',st:'第一阶'},
  {k:'daily',ico:'🌱',nm:'今日一句',ds:'先说后写，每天一句',cls:'',st:'第一阶'},
  {k:'vault',ico:'📦',nm:'单词保险箱',ds:'拼一拼，查到它',cls:'',st:'第一阶'},
  {k:'pipe',ico:'🖼️',nm:'写话流水线',ds:'看图写话六步走',cls:'c2',st:'第二阶'},
  {k:'expand',ico:'🎲',nm:'句子变变变',ds:'掷骰子，把短句喂胖',cls:'c2',st:'第二阶'},
  {k:'connect',ico:'🚂',nm:'故事接龙',ds:'选对连接词，故事才继续',cls:'c2',st:'第二阶'},
  {k:'oreo',ico:'🍪',nm:'OREO 小饼干',ds:'四层说出我的想法',cls:'c3',st:'第三阶'},
  {k:'review',ico:'📖',nm:'小小书评家',ds:'读完一本书，写出书评',cls:'c3',st:'第三阶'},
  {k:'branch',ico:'🔀',nm:'双结局故事',ds:'写两个结局，让家人选',cls:'c3',st:'第三阶'},
  {k:'works',ico:'🏆',nm:'我的作品集',ds:'',cls:'c3',st:'全部'}
];
function dueReviews(){ var n=0,t=todayStr();
  for(var i=0;i<prog.sentences.length;i++){ if(prog.sentences[i].next&&prog.sentences[i].next<=t) n++; }
  return n; }
function sightDue(){ var n=0,t=todayStr();
  for(var w in prog.sight){ if(prog.sight[w].next&&prog.sight[w].next<=t) n++; }
  return n; }
function renderHome(){
  var due=dueReviews(), swd=sightDue();
  var cards='';
  for(var i=0;i<MODS.length;i++){ var m=MODS[i];
    var ds=m.ds;
    if(m.k==='daily') ds=todayDone()?'今天已写 ✔ 还可以再写一句':(due?('有 '+due+' 句该复习啦'):m.ds);
    if(m.k==='sight'&&swd) ds='有 '+swd+' 个词该复习啦';
    if(m.k==='works') ds=prog.works.length+' 篇作品 · '+prog.sentences.length+' 句小话';
    if(m.k==='vault') ds='保险箱 '+prog.vault.length+' 词';
    cards+='<button class="card '+m.cls+'" data-act="nav" data-k="'+m.k+'">'
      +'<div class="ico">'+m.ico+'</div><div class="nm">'+m.nm+'</div>'
      +'<div class="ds">'+esc(ds)+'</div><span class="st">'+m.st+'</span></button>'; }
  show('<div class="hero"><h1>✏️ 小作家工坊 EN</h1>'
    +'<div class="sub">Write It Clear → Write It Vivid → Write As Yourself</div>'
    +'<div class="stats"><span>⭐ '+prog.stars+'</span><span>🔥 连续 '+streak()+' 天</span><span>📦 保险箱 '+prog.vault.length+' 词</span></div></div>'
    +'<div class="grid">'+cards+'</div>'); }

/* ============ 模块一：句子工厂 ============ */
var FA=null;
var ROLLAB={who:'WHO 谁',do:'DO 做什么',what:'WHAT 做什么了',where:'WHERE 在哪里'};
var SCAFN=['全彩提示','去色挑战','听写模式'];
function facList(lv){ var out=[];
  for(var i=0;i<FACT.scenes.length;i++) if(FACT.scenes[i].lv===lv) out.push(FACT.scenes[i]);
  return out; }
function saveFactoryRun(next){
  if(!FA) return;
  prog.factory.run={lv:FA.lv,ids:(FA.list||[]).map(function(s){return s.id;}),i:(next?FA.i+1:FA.i),right:FA.right||0};
  save(); }
function factoryRunValid(){
  var r=prog.factory.run; if(!r||!r.ids||!r.ids.length||r.i==null) return false;
  if(r.i<0||r.i>r.ids.length) return false;
  var all=facList(r.lv),map={}; for(var j=0;j<all.length;j++) map[all[j].id]=all[j];
  for(var q=0;q<r.ids.length;q++) if(!map[r.ids[q]]) return false;
  return true; }
function resumeFactory(){
  if(!factoryRunValid()){ prog.factory.run=null; save(); renderFactoryIntro(); return; }
  var r=prog.factory.run,all=facList(r.lv),map={};
  for(var j=0;j<all.length;j++) map[all[j].id]=all[j];
  FA={lv:r.lv,list:r.ids.map(function(id){return map[id];}),i:r.i,right:r.right||0,bad:0,run:true,seq:[]};
  nextFacQ(); }
function renderFactoryIntro(){
  var lvls='';
  for(var i=0;i<FACT.levels.length;i++){ var L=FACT.levels[i];
    var best=prog.factory.best[L.lv]||0;
    lvls+='<button class="btn ghost" style="flex:1" data-act="fa-lv" data-lv="'+L.lv+'">'
      +'<b>'+L.name+'</b><br><span style="font-size:11px;font-weight:400">'+L.desc+'</span><br>'
      +'<span style="font-size:11px;font-weight:400">最好 '+best+'/10</span></button>'
      +(i===FACT.levels.length-1?'':''); }
  var scafs='';
  for(var s=0;s<3;s++)
    scafs+='<button class="scaf '+(prog.factory.scaf===s?'on':'')+'" data-act="fa-sc" data-s="'+s+'">'+SCAFN[s]+'</button>';
  show(topbar('🏭 句子工厂','⭐ '+prog.stars)
    +(factoryRunValid()?'<div class="panel"><button class="btn big" data-act="fa-resume">▶️ 继续上一轮（第 '+Math.min((prog.factory.run.i||0)+1,10)+'/10 句）</button></div>':'')
    +'<div class="tip">词块有颜色：<b style="color:#b04a7d">粉色=谁</b>，<b style="color:#2d5f96">蓝色=做什么</b>，<b style="color:#2e7d43">绿色=做什么了</b>，<b style="color:#a05e14">橙色=在哪里</b>。点词块会说话，按顺序拼出句子！</div>'
    +'<div class="panel"><div class="btnrow">'+lvls+'</div></div>'
    +'<div class="panel"><h3>🎚 挑战档位</h3><div class="scafrow">'+scafs+'</div>'
    +'<div class="gl" style="text-align:center;margin-top:6px">一轮答对 8 题以上，颜色提示自动退一档</div></div>'
    +'<div class="panel"><div class="gl">闭环：拼对 10 题 → 🏆 作品集点亮 Sentence Star 徽章</div></div>'); }
function startFactory(lv){
  var list=sample(facList(lv),10);
  FA={lv:lv, list:list, i:0, right:0, bad:0, run:true, seq:[]};
  prog.factory.run=null;
  nextFacQ(); }
function nextFacQ(){
  if(FA.i>=FA.list.length) return renderFactoryEnd();
  var sc=FA.list[FA.i];
  FA.placed=0; FA.wrong=0; FA.ans=false; FA.shake=-1; FA.seq=[];
  FA.usedBank={};
  FA.bank=shuffle(sc.blocks.map(function(b,i2){ return i2; }));
  saveFactoryRun(false);
  renderFactoryQ(); }
function renderFactoryQ(){
  var sc=FA.list[FA.i];
  var scaf=prog.factory.scaf;
  var strip='';
  for(var i=0;i<sc.blocks.length;i++){
    if(i<FA.placed){ var b=sc.blocks[i];
      strip+='<span class="wblk '+(scaf===0?b.r:'plain')+'" style="display:inline-block;padding:6px 12px;font-size:22px;margin:2px">'+esc(b.t)+'</span> '; }
    else strip+='<span class="ph" style="font-size:26px">＿＿</span> '; }
  var bank='';
  for(var j=0;j<FA.bank.length;j++){ var bi=FA.bank[j]; var bl=sc.blocks[bi];
    if(FA.usedBank[bi]) continue;
    var cls=scaf===0?bl.r:'plain';
    if(FA.shake===bi) cls+=' wrong';
    bank+='<button class="wblk '+cls+'" data-act="fa-blk" data-bi="'+bi+'">'+esc(bl.t)+'</button>'; }
  var legend='';
  if(scaf===0){ legend='<div class="rolelegend">';
    var ks=['who','do','what','where'];
    for(var r=0;r<ks.length;r++) legend+='<span class="rl '+FACT.roles[ks[r]]+'">'+ROLLAB[ks[r]]+'</span>';
    legend+='</div>'; }
  var audioBtn=scaf===2?'<div class="btnrow"><button class="btn ghost big" data-act="fa-audio">🔊 再听一遍整句</button></div>':'';
  var doneHtml=FA.ans
    ? '<div class="fdb ok">🎉 拼对啦！<span class="en" style="font-size:18px">'+esc(sc.sent)+'</span></div>'
      +'<div class="btnrow"><button class="btn big" data-act="fa-next">'+(FA.i===FA.list.length-1?'看成绩':'下一句')+' ›</button></div>'
    :'<div class="gl" style="text-align:center">'+(scaf===2?'听一听，把句子拼出来！':'点词块，按顺序拼出句子')+'</div>';
  var editBtns=FA.ans?'':'<div class="btnrow" style="margin-top:10px">'
    +'<button class="btn ghost" data-act="fa-undo"'+(FA.seq&&FA.seq.length?'':' disabled')+'>↩️ 撤销上一块</button>'
    +'<button class="btn ghost" data-act="fa-redo"'+(FA.placed?'':' disabled')+'>🔄 重拼本句</button></div>';
  show(topbar('🏭 句子工厂','第 '+(FA.i+1)+'/'+FA.list.length+' 句 · '+SCAFN[scaf])
    +'<div class="dots">'+dotsHtml(FA.list.length,FA.i)+'</div>'
    +'<div class="panel"><div class="emoji-scene">'+sc.emoji+'</div>'+legend
    +'<div class="sentstrip en" style="margin-top:10px">'+strip+'</div>'
    +'<div class="bank" id="fa-bank">'+bank+'</div>'
    +audioBtn+editBtns
    +'<div id="fa-fdb">'+doneHtml+'</div></div>');
  if(scaf===2&&!FA.ans){ setTimeout(function(){ playText(sc.sent); },450); } }
function facBlk(bi){
  if(FA.ans) return;
  var sc=FA.list[FA.i];
  var want=sc.blocks[FA.placed];
  var got=sc.blocks[bi];
  if(want&&got&&want.t===got.t){
    FA.usedBank[bi]=1;
    FA.seq.push(bi);
    FA.placed++;
    playText(got.t);
    if(FA.placed>=sc.blocks.length){
      FA.ans=true;
      if(FA.wrong===0) FA.right++;
      FA.bad=Math.max(0,FA.bad);
      saveFactoryRun(true);
      setTimeout(function(){ playText(sc.sent); },700);
      renderFactoryQ();
    } else renderFactoryQ();
  } else {
    FA.wrong++;
    FA.shake=bi;
    renderFactoryQ();
    var qi=FA.i;
    setTimeout(function(){ if(FA&&FA.i===qi&&!FA.ans&&FA.shake===bi){ FA.shake=-1; renderFactoryQ(); } },420); } }
function facUndo(){
  if(!FA||FA.ans||!FA.seq||!FA.seq.length) return;
  var bi=FA.seq.pop(); delete FA.usedBank[bi];
  FA.placed=Math.max(0,FA.placed-1);
  renderFactoryQ(); }
function facRedo(){
  if(!FA||FA.ans) return;
  FA.usedBank={}; FA.placed=0; FA.wrong=0; FA.shake=-1; FA.seq=[];
  renderFactoryQ(); }
function renderFactoryEnd(){
  var st=FA.right>=10?3:(FA.right>=8?2:1);
  var old=prog.factory.best[FA.lv]||0;
  if(FA.right>old) prog.factory.best[FA.lv]=FA.right;
  var fade=false;
  if(FA.right>=8&&prog.factory.scaf<2){ prog.factory.scaf++; fade=true; }
  prog.factory.done++; markToday(); addStars(st); prog.factory.run=null; save();
  show(topbar('🏭 成绩','')
    +'<div class="panel result"><div class="r1">拼句完成！</div>'
    +'<div class="r2">'+FA.right+' / '+FA.list.length+'</div>'
    +'<div class="stars">'+new Array(st+1).join('⭐')+'</div>'
    +(fade?'<div class="fdb ok">🎯 达标！颜色提示退一档：'+SCAFN[prog.factory.scaf]+'</div>':'')
    +'<div class="gl">'+(FA.right>=8?'句子的小火车开起来啦！':'再拼一轮，顺序会越来越熟。')+'</div>'
    +'<div class="btnrow"><button class="btn big" data-act="fa-lv" data-lv="'+FA.lv+'">🔁 同级再来一轮</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="nav" data-k="factory">回工厂</button></div></div>');
  FA.run=false; }

/* ============ 模块二：大写句号警察 ============ */
var CP=null;
var KINDN={cap:'开头要大写',dot:'句末要句号',bigI:'I 永远大写'};
function savePoliceRun(next){
  if(!CP) return;
  prog.police.run={i:(next?CP.i+1:CP.i),right:CP.right||0};
  save(); }
function policeRunValid(){
  var r=prog.police.run; return !!(r&&r.i!=null&&r.i>=0&&r.i<=POL.q.length); }
function resumePolice(){
  if(!policeRunValid()){ prog.police.run=null; save(); renderPoliceIntro(); return; }
  var r=prog.police.run;
  CP={i:r.i,right:r.right||0,run:true,bad:-1};
  if(CP.i>=POL.q.length) renderPoliceEnd(); else renderPoliceQ(); }
function renderPoliceIntro(){
  if(!policeRunValid()) CP={i:0,right:0,run:false};
  var rows=[['Aa','句子的第一个字母要大写'],['.','一句话说完了，句末穿小鞋 .'],['?','问问题用问号 ?'],['I','英语里的「我」永远是大写 I']];
  var ch='';
  for(var i=0;i<rows.length;i++)
    ch+='<span class="chip" style="font-size:16px"><b>'+rows[i][0]+'</b> '+rows[i][1]+'</span>';
  show(topbar('👮 大写句号警察','最好成绩 '+prog.police.best+'/20')
    +'<div class="tip">警官手册：看到句子先找三件事——<b>开头大写了吗？句末穿鞋了吗？I 大写了吗？</b></div>'
    +'<div class="panel"><h3>警官手册</h3><div class="chips">'+ch+'</div></div>'
    +'<div class="panel"><button class="btn big" data-act="cp-start">🚨 开始巡逻（20 关）</button></div>'
    +(policeRunValid()?'<div class="panel"><button class="btn big" data-act="cp-resume">▶️ 继续上一轮（第 '+Math.min((prog.police.run.i||0)+1,20)+'/20 关）</button></div>':'')); }
function fixedSent(q){
  var ws=q.words.slice();
  if(q.err>=0) ws[q.err]=q.fix;
  var s=ws.join(' ');
  if((q.err!==-1||q.fix==='.')&&!endOk(s)) s+='.';
  return s; }
function renderPoliceQ(){
  var q=POL.q[CP.i];
  savePoliceRun(false);
  CP.tries=0; CP.show=false; CP.bad=-1;
  var head=topbar('👮 大写句号警察','第 '+(CP.i+1)+'/20 关')
    +'<div class="dots">'+dotsHtml(20,CP.i)+'</div>';
  if(q.type==='judge'){
    show(head+'<div class="panel">'
      +'<div class="gl" style="text-align:center">听一听读一读：这是<b>完整的句子</b>还是<b>没说完的碎片</b>？</div>'
      +'<div class="punct-text" style="margin-top:8px;text-align:center">'+esc(q.a==='sent'?dotText(q.text):q.text)+'</div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="cp-audio">🔊 听一听</button></div>'
      +'<div class="judgebtns"><button class="opt" data-act="cp-j" data-k="sent">Sentence<small>完整的句子</small></button>'
      +'<button class="opt" data-act="cp-j" data-k="frag">Not a sentence<small>没说完的碎片</small></button></div>'
      +'<div id="cp-fdb"></div></div>');
    setTimeout(function(){ playText(q.a==='sent'?dotText(q.text):q.text); },400); }
  else if(q.type==='fix'){
    var ws='';
    for(var i=0;i<q.words.length;i++){
      var cls='fixword'+(CP.bad===i?' hit':'');
      ws+='<button class="'+cls+'" data-act="cp-w" data-i="'+i+'">'+esc(q.words[i])+'</button> '; }
    ws+='<button class="fixword end" data-act="cp-w" data-i="-1">▢</button>';
    show(head+'<div class="panel">'
      +'<div class="gl" style="text-align:center">句子里有一个错，点它！（句子没穿鞋就点 ▢）</div>'
      +'<div class="punct-text" style="margin-top:8px;text-align:center" id="cp-line">'+ws+'</div>'
      +'<div id="cp-fdb"></div></div>'); }
  else{
    show(head+'<div class="panel">'
      +'<div class="gl" style="text-align:center">这句话问的还是说的？给它穿上对的鞋</div>'
      +'<div class="punct-text" style="margin-top:8px;text-align:center">'+esc(punctBase(q))+'<span style="color:#b8860b">▢</span></div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="cp-audio">🔊 听一听</button></div>'
      +'<div class="judgebtns"><button class="opt" data-act="cp-p" data-k=".">.<small>在说一件事</small></button>'
      +'<button class="opt" data-act="cp-p" data-k="?">?<small>在问问题</small></button></div>'
      +'<div id="cp-fdb"></div></div>');
    setTimeout(function(){ playText(punctText(q)); },400); } }
function cpNextBtn(){ return '<div class="btnrow"><button class="btn big" data-act="cp-next">'+(CP.i===19?'看报告':'下一关')+' ›</button></div>'; }
function cpJudge(k){
  var q=POL.q[CP.i], ok=(k===q.a);
  if(ok) CP.right++;
  savePoliceRun(true);
  var fdb=$('#cp-fdb');
  if(fdb) fdb.innerHTML='<div class="fdb '+(ok?'ok':'no')+'">'+(ok?'破案正确！':'应该选 <b>'+(q.a==='sent'?'Sentence 完整的句子':'Not a sentence 碎片')+'</b>。')+esc(q.why||'')+'</div>'+cpNextBtn();
  if(q.a==='sent') setTimeout(function(){ playText(dotText(q.text)); },500); }
function cpWord(i){
  var q=POL.q[CP.i];
  if(q.type!=='fix'||CP.show) return;
  i=parseInt(i,10);
  if(i===q.err){
    CP.show=true;
    if(CP.tries===0) CP.right++;
    savePoliceRun(true);
    var line=$('#cp-line');
    if(line) line.innerHTML='<span style="font-size:26px"><b class="fixword good">'+esc(fixedSent(q))+'</b></span>';
    var fdb=$('#cp-fdb');
    if(fdb) fdb.innerHTML='<div class="fdb ok">🎉 修好啦！'+esc(q.why||'')+'</div>'+cpNextBtn();
    setTimeout(function(){ playText(fixedSent(q)); },400); }
  else {
    CP.tries++; CP.bad=i;
    var line2=$('#cp-line');
    if(line2){ var btns=line2.children;
      for(var b=0;b<btns.length;b++){
        if(btns[b].getAttribute&&parseInt(btns[b].getAttribute('data-i'),10)===i) btns[b].className='fixword hit'; }
      setTimeout(function(){ if(!CP.show){ btns=line2.children;
        for(var b2=0;b2<btns.length;b2++){
          if(btns[b2].getAttribute&&parseInt(btns[b2].getAttribute('data-i'),10)===i) btns[b2].className='fixword'+(parseInt(btns[b2].getAttribute('data-i'),10)===-1?' end':''); } } },450); }
    if(CP.tries>=2){ CP.show=true; savePoliceRun(true);
      var line3=$('#cp-line');
      if(line3) line3.innerHTML='<span style="font-size:26px"><b class="fixword good">'+esc(fixedSent(q))+'</b></span>';
      var fdb2=$('#cp-fdb');
      if(fdb2) fdb2.innerHTML='<div class="fdb no">错了两处啦，正确答案亮出来了：'+esc(q.why||'')+'</div>'+cpNextBtn(); } } }
function cpPunct(k){
  var q=POL.q[CP.i], ok=(k===q.a);
  if(ok) CP.right++;
  savePoliceRun(true);
  var fdb=$('#cp-fdb');
  if(fdb) fdb.innerHTML='<div class="fdb '+(ok?'ok':'no')+'">'+(ok?'穿对鞋啦！':'应该用 <b>'+esc(q.a)+'</b>。')+esc(q.why||'')+'</div>'+cpNextBtn();
  setTimeout(function(){ playText(punctText(q)); },500); }
function renderPoliceEnd(){
  if(CP.right>prog.police.best) prog.police.best=CP.right;
  prog.police.done++; markToday();
  var st=CP.right>=18?3:(CP.right>=14?2:1);
  addStars(st); prog.police.run=null; save();
  show(topbar('👮 巡逻报告','')
    +'<div class="panel result"><div class="r1">巡逻结束！</div>'
    +'<div class="r2">'+CP.right+' / 20</div>'
    +'<div class="stars">'+new Array(st+1).join('⭐')+'</div>'
    +'<div class="gl">'+(CP.right>=18?'Cap Cop 上岗！句子的帽子和小鞋都穿对了。':'口诀：开头大写、句末穿鞋、I 永远大写。再来一轮！')+'</div>'
    +'<div class="btnrow"><button class="btn big" data-act="cp-start">🔁 再巡逻一轮</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="home">回主页</button></div></div>');
  CP.run=false; }

/* ============ 模块三：高频词仓库 ============ */
var SW=null;
var TILEX=['s','t','n','m','r','l','d','g','p','b','c','k','f','h','w','a','e','i','o','u'];
function sightWords(g){ return SIGHT.words[g]||[]; }
function wordState(w){ return prog.sight[w.toLowerCase()]||null; }
function isDue(w){ var s=wordState(w); return !!(s&&s.next&&s.next<=todayStr()); }
function renderSightHome(){
  if(SW&&SW.run){ if(SW.phase==='spell') return renderSightCurrent(); return showSightWord(); }
  var g=SWL.grade, tabs='';
  for(var i=0;i<SIGHT.groups.length;i++){ var G=SIGHT.groups[i];
    tabs+='<button class="gbtn '+(g===G.key?'on':'')+'" data-act="sw-grade" data-g="'+G.key+'">'+G.name+'</button>'; }
  var ws=sightWords(g), chips='', learned=0, due=0;
  for(var j=0;j<ws.length;j++){ var w=ws[j].w, st=wordState(w);
    if(st) learned++;
    if(isDue(w)) due++;
    chips+='<button class="wtag '+(isDue(w)?'due':(st?'on':''))+'" data-act="sw-play" data-w="'+esc(w)+'">'+esc(w)+'</button>'; }
  var dueN=totalDue();
  show(topbar('🚂 高频词仓库','已学 '+totalLearned()+' 词')
    +'<div class="tip">这些词英语书里天天见。流程：<b>认一认 → 字母块拼一拼 → 过几天回来复习</b>。一天最多学 5 个新词。</div>'
    +'<div class="panel"><div class="gradebtns">'+tabs+'</div>'
    +'<div class="wordrow" style="margin-top:10px">'+chips+'</div>'
    +'<div class="gl" style="margin-top:6px">'+g.toUpperCase()+' 组：'+learned+' / '+ws.length+' 已学'+(due?' · 到期复习 '+due+' 个':'')+'</div></div>'
    +'<div class="panel"><div class="btnrow">'
    +'<button class="btn big" data-act="sw-learn" '+(newToday()>=5?'disabled':'')+'">🆕 学新词（今天还能学 '+(5-newToday())+' 个）</button></div>'
    +'<div class="btnrow"><button class="btn green big" data-act="sw-review" '+(dueN?'':'disabled')+'>🔁 复习到期（'+dueN+' 个）</button></div>'
    +(newToday()>=5?'<div class="gl" style="text-align:center;margin-top:6px">今天的 5 个新词学完啦，明天再来，或去复习巩固</div>':'')+'</div>'); }
var SWL={grade:'prek'};
function totalLearned(){ var n=0; for(var w in prog.sight){ if(prog.sight[w].next) n++; } return n; }
function totalDue(){ var n=0,t=todayStr();
  for(var w in prog.sight){ if(prog.sight[w].next&&prog.sight[w].next<=t) n++; } return n; }
function newToday(){ var n=0,t=todayStr();
  for(var w in prog.sight){ if(prog.sight[w].d===t) n++; } return n; }
function hlSent(sent,w){
  return esc(sent).replace(new RegExp('(^|\\W)('+w.replace(/\W/g,'')+')(\\W|$)','i'),'$1<b>$2</b>$3'); }
var SWKINDS=['card','spell','cloze'];
function dayDiff(a,b){ var p1=a.split('-'),p2=b.split('-');
  var d1=new Date(+p1[0],+p1[1]-1,+p1[2]), d2=new Date(+p2[0],+p2[1]-1,+p2[2]);
  return Math.round((d2-d1)/86400000); }
function sightReason(w){
  var st=wordState(w); if(!st) return '';
  var parts=[];
  if(st.miss) parts.push('上次拼错过 '+st.miss+' 次');
  if(st.seen){ var ds=dayDiff(st.seen,todayStr()); if(ds>0) parts.push(ds+' 天没见'); }
  if(st.b>=4) parts.push('最后一轮，马上就是你自己的词啦');
  return parts.length?'why：'+parts.join(' · '):''; }
function showSightWord(){
  if(SW.mode==='review'&&SW.kind==='spell') return sightSpell();
  if(SW.mode==='review'&&SW.kind==='cloze') return sightCloze();
  return sightCard(); }
function startSightLearn(){
  var ws=sightWords(SWL.grade), pool=[];
  for(var i=0;i<ws.length;i++){ if(!wordState(ws[i].w)) pool.push(ws[i]); }
  var list=sample(pool,Math.min(5,5-newToday()));
  if(!list.length){ alert(SWL.grade==='prek'?'这一组都学完啦，换一组试试！':'这组学完啦，换一组或去复习！'); return; }
  SW={mode:'learn',grade:SWL.grade,list:list,i:0,phase:'card',kind:'card',run:true,built:[],wrong:0,done:0};
  sightCard(); }
function startSightReview(){
  var pool=[], seen={};
  var groups=['prek','k','g1'];
  for(var g=0;g<groups.length;g++){
    var ws=sightWords(groups[g]);
    for(var i=0;i<ws.length;i++){ var w=ws[i].w;
      if(isDue(w)&&!seen[w.toLowerCase()]){ seen[w.toLowerCase()]=1; pool.push(ws[i]); } } }
  pool.sort(function(a,b){ var sa=prog.sight[a.w.toLowerCase()],sb=prog.sight[b.w.toLowerCase()];
    return (sa&&sa.next||'')<(sb&&sb.next||'')?-1:1; });
  var list=pool.slice(0,10);
  if(!list.length) return;
  SW={mode:'review',grade:SWL.grade,list:list,i:0,phase:'card',kind:SWKINDS[0],run:true,built:[],wrong:0,done:0};
  showSightWord(); }
function sightCard(){
  var it=SW.list[SW.i];
  var em=vaultEmoji(it.w);
  var reason=(SW.mode==='review')?sightReason(it.w):'';
  show(topbar('🚂 '+(SW.mode==='learn'?'学新词':'复习'),(SW.i+1)+' / '+SW.list.length)
    +'<div class="dots">'+dotsHtml(SW.list.length,SW.i)+'</div>'
    +'<div class="panel"><div class="swcard">'
    +(reason?'<div class="gl" style="text-align:center;color:#3d6ea8">🧠 '+esc(reason)+'</div>':'')
    +(em?'<div class="em">'+em+'</div>':'')
    +'<div class="w">'+esc(it.w)+'</div>'
    +'<div class="s">💬 '+hlSent(it.s,it.w)+'</div>'
    +'<div class="btnrow"><button class="btn ghost" style="flex:1" data-act="sw-audio">🔊 听词</button>'
    +'<button class="btn ghost" style="flex:1" data-act="sw-sent">🔊 听句子</button></div>'
    +'<div class="btnrow"><button class="btn big" data-act="'+(SW.mode==='learn'?'sw-spell':'sw-next')+'">'+(SW.mode==='learn'?'🔤 用字母块拼一拼 ›':'✔️ 认识它，下一个 ›')+'</button></div>'
    +'</div></div>');
  setTimeout(function(){ playWordAudio(it.w); },400); }
function sightSpell(){
  var it=SW.list[SW.i];
  SW.phase='spell'; SW.built=[]; SW.wrong=0;
  var w=it.w.toLowerCase();
  var letters=w.split('');
  var have={}; for(var i=0;i<letters.length;i++) have[letters[i]]=1;
  var dis=[];
  var pool=shuffle(TILEX);
  for(var p=0;p<pool.length&&dis.length<2;p++){ if(!have[pool[p]]) dis.push(pool[p]); }
  SW.tiles=shuffle(letters.concat(dis));
  SW.word=w;
  renderSightSpell(); }
function renderSightSpell(){
  var it=SW.list[SW.i];
  var slots='';
  for(var i=0;i<SW.word.length;i++){
    var ch=SW.built[i];
    slots+='<span class="tslot '+(ch?'fill':'')+'">'+(ch?esc(ch):'')+'</span>'; }
  var bank='';
  for(var t=0;t<SW.tiles.length;t++){
    bank+='<button class="tile '+(SW.tileUsed&&SW.tileUsed[t]?'used':'')+(SW.badTile===t?' wrong':'')+'" data-act="sw-tile" data-t="'+t+'">'+esc(SW.tiles[t])+'</button>'; }
  show(topbar('🚂 拼单词',(SW.i+1)+' / '+SW.list.length)
    +'<div class="dots">'+dotsHtml(SW.list.length,SW.i)+'</div>'
    +'<div class="panel"><div class="swcard">'+(vaultEmoji(it.w)?'<div class="em" style="font-size:30px">'+vaultEmoji(it.w)+'</div>':'')
    +'<div class="gl" style="text-align:center">听声音，用字母块把它拼出来</div>'
    +'<div class="tilebuild">'+slots+'</div>'
    +'<div class="tilebank">'+bank+'</div>'
    +'<div id="sw-fdb">'
    +(SW.spellDone
      ?'<div class="fdb ok">🎉 拼对啦！<b>'+esc(it.w)+'</b>'+(SW.wrong?'（错了 '+SW.wrong+' 次，多听两遍就熟了）':'')+'</div>'
        +'<div class="btnrow"><button class="btn big" data-act="sw-next">'+(SW.i===SW.list.length-1?'完成':'下一个')+' ›</button></div>'
      :'<div class="btnrow"><button class="btn ghost big" data-act="sw-audio">🔊 再听一遍</button></div>')
    +'</div></div></div>');
  if(!SW.spellDone){ setTimeout(function(){ playWordAudio(it.w); },400); } }
function renderSightCurrent(){
  if(SW.mode==='review'&&SW.kind==='cloze') return renderSightCloze();
  return renderSightSpell(); }
function sightAdvance(it){
  /* 认读/拼写/挖空三型共用：升盒子 + 记 seen */
  var rec;
  if(SW.mode==='learn'){
    rec={b:1,next:dateOff(todayStr(),1),d:todayStr()};
  } else {
    rec=prog.sight[it.w.toLowerCase()]||{b:1};
    rec.b=Math.min(4,rec.b+1);
    rec.next=dateOff(todayStr(),[1,3,7,30][rec.b-1]);
  }
  rec.seen=todayStr();
  prog.sight[it.w.toLowerCase()]=rec;
  SW.done++; save(); }
function swTile(t){
  if(SW.spellDone) return;
  t=parseInt(t,10);
  if(SW.tileUsed&&SW.tileUsed[t]) return;
  var need=SW.word.charAt(SW.built.length);
  var got=SW.tiles[t];
  SW.tileUsed=SW.tileUsed||{};
  if(got===need){
    SW.tileUsed[t]=1; SW.built.push(got);
    if(SW.built.length>=SW.word.length){
      SW.spellDone=true;
      var it=SW.list[SW.i];
      sightAdvance(it);
      setTimeout(function(){ playWordAudio(it.w); },400); }
    renderSightCurrent();
  } else {
    SW.wrong++; SW.badTile=t;
    var st0=prog.sight[SW.word];
    if(st0){ st0.miss=(st0.miss||0)+1; save(); }
    renderSightCurrent();
    var wi=SW.i;
    setTimeout(function(){ if(SW&&SW.i===wi&&SW.phase==='spell'&&!SW.spellDone&&SW.badTile===t){ SW.badTile=-1; renderSightCurrent(); } },420); } }
function sightCloze(){
  var it=SW.list[SW.i];
  SW.phase='spell'; SW.built=[]; SW.wrong=0;
  var w=it.w.toLowerCase();
  var letters=w.split('');
  var have={}; for(var i=0;i<letters.length;i++) have[letters[i]]=1;
  var dis=[];
  var pool=shuffle(TILEX);
  for(var p=0;p<pool.length&&dis.length<2;p++){ if(!have[pool[p]]) dis.push(pool[p]); }
  SW.tiles=shuffle(letters.concat(dis));
  SW.word=w;
  renderSightCloze(); }
function renderSightCloze(){
  var it=SW.list[SW.i];
  var reason=sightReason(it.w);
  var re=new RegExp('(^|\\W)('+SW.word.replace(/\W/g,'')+')(\\W|$)','i');
  var parts=it.s.replace(re,'$1￮$3');
  var segs=parts.split('￮');
  var slots='';
  for(var i=0;i<SW.word.length;i++){
    var ch=SW.built[i];
    slots+='<span class="tslot '+(ch?'fill':'')+'">'+(ch?esc(ch):'')+'</span>'; }
  var bank='';
  for(var t=0;t<SW.tiles.length;t++){
    bank+='<button class="tile '+(SW.tileUsed&&SW.tileUsed[t]?'used':'')+(SW.badTile===t?' wrong':'')+'" data-act="sw-tile" data-t="'+t+'">'+esc(SW.tiles[t])+'</button>'; }
  show(topbar('🚂 原句挖空',(SW.i+1)+' / '+SW.list.length)
    +'<div class="dots">'+dotsHtml(SW.list.length,SW.i)+'</div>'
    +'<div class="panel">'
    +(reason?'<div class="gl" style="text-align:center;color:#3d6ea8">🧠 '+esc(reason)+'</div>':'')
    +'<div class="punct-text en" style="text-align:center">'+esc(segs[0])+'<b style="color:#d0652c">'+slots+'</b>'+esc(segs[1]||'')+'</div>'
    +'<div class="gl" style="text-align:center">你自己学过的句子里，这个词不见了——拼回来！</div>'
    +'<div id="sw-fdb">'
    +(SW.spellDone
      ?'<div class="fdb ok">🎉 填对了！<b>'+esc(it.w)+'</b>'+(SW.wrong?'（错了 '+SW.wrong+' 次，多听两遍就熟了）':'')+'</div>'
        +'<div class="btnrow"><button class="btn big" data-act="sw-next">'+(SW.i===SW.list.length-1?'完成':'下一个')+' ›</button></div>'
      :'<div class="btnrow"><button class="btn ghost big" data-act="sw-sent">🔊 听一遍原句</button></div>')
    +'</div>'
    +'<div class="tilebank">'+bank+'</div></div>');
  if(!SW.spellDone){ setTimeout(function(){ playText(it.s); },400); } }
function swNext(){
  if(SW.mode==='review'&&SW.kind==='card'&&SW.phase==='card'&&!SW.spellDone){
    sightAdvance(SW.list[SW.i]); }
  SW.i++;
  if(SW.i>=SW.list.length) return renderSightEnd();
  SW.phase='card'; SW.spellDone=false; SW.tileUsed={}; SW.built=[];
  SW.kind=(SW.mode==='review')?SWKINDS[SW.i%3]:'card';
  showSightWord(); }
function renderSightEnd(){
  var st=SW.done>=SW.list.length?3:(SW.done>=SW.list.length-2?2:1);
  markToday(); addStars(st); save();
  var words=[];
  for(var i=0;i<SW.list.length;i++) words.push(SW.list[i].w);
  show(topbar('🚂 完成','')
    +'<div class="panel result"><div class="r1">'+(SW.mode==='learn'?'新词学完！':'复习完成！')+'</div>'
    +'<div class="r2">'+SW.done+' / '+SW.list.length+'</div>'
    +'<div class="stars">'+new Array(st+1).join('⭐')+'</div>'
    +'<div class="gl">'+(SW.mode==='learn'?'明天它们会出现在「复习」里':'高频词越来越熟了')+'</div>'
    +'<div class="btnrow"><button class="btn big" data-act="sw-back">回仓库</button></div></div>'
    +parentCard('今晚的高频词',
        ['让孩子把这 '+SW.list.length+' 个词各读一遍：'+words.slice(0,5).join(' / ')+(words.length>5?' …':''),
         '指着词让孩子造一个口头小句子（不用写）',
         '只提醒，不代说，不催快']));
  SW.run=false; }
function vaultEmoji(w){
  var lo=w.toLowerCase();
  for(var i=0;i<VAULT.words.length;i++) if(VAULT.words[i].w===lo) return VAULT.words[i].em||'';
  return ''; }

/* ============ 模块四：今日一句 EN ============ */
var DL=null;
function todayDone(){ var t=todayStr();
  for(var i=0;i<prog.sentences.length;i++) if(prog.sentences[i].d===t) return true;
  return false; }
function newDL(){ var t=todayStr();
  var seed=new Date().getDate()+prog.sentences.length;
  DL={p:DAILY.frames[seed%DAILY.frames.length],step:0,hint:'',checks:[false,false,false]}; }
function renderDaily(){
  if(!DL) newDL();
  var due=[],t=todayStr(),i;
  for(i=prog.sentences.length-1;i>=0;i--){
    var r=prog.sentences[i];
    if(r.next&&r.next<=t) due.push(r); }
  var dueHtml='';
  if(due.length){
    dueHtml='<div class="panel"><h3>🔁 旧句子复习（'+due.length+' 句到期）</h3>';
    for(i=0;i<Math.min(due.length,3);i++){ (function(r){
      var ri=prog.sentences.indexOf(r);
      dueHtml+='<div class="hist"><div class="hrow"><div class="en" style="font-size:17px">'+esc(r.text)+'</div>'
        +'<div class="meta">'+r.d+' 写的 · 第 '+(r.box||1)+' 轮复习 · 出声读一遍或填空都能过关</div>'
        +(DLC&&DLC.idx===ri?'' :'<div class="btnrow"><button class="btn green" data-act="dl-rev" data-i="'+ri+'">✔️ 读过了</button>'
        +'<button class="btn blue" data-act="dl-cloze" data-i="'+ri+'">✏️ 填空复习</button></div>')
        +'</div></div>'; })(due[i]); }
    dueHtml+='</div>'; }
  var hints='';
  for(var h=0;h<DL.p.hints.length;h++){
    hints+='<button class="chip '+(DL.hint===DL.p.hints[h]?'on':'')+'" data-act="dl-hint" data-t="'+esc(DL.p.hints[h])+'">'+esc(DL.p.hints[h])+'</button>'; }
  if(DL.step===0){
    show(topbar('🌱 今日一句','第 1 步 · 说')
      +'<div class="prompt"><div class="plus gl">今天的句型</div>'
      +'<div class="frame en">'+esc(DL.p.f)+'</div></div>'
      +'<div class="panel"><div class="gl" style="text-align:center">挑一个想说的话题（点它会说话），先大声说完整</div>'
      +'<div class="chips" style="justify-content:center">'+hints+'</div>'
      +(DL.hint?'<div class="punct-text en" style="text-align:center;font-size:20px">'+esc(modelSent())+'</div>':'')
      +'<div class="rec-row">'
      +(REC.ok
        ?(REC.active
          ?'<button class="btn-rec recording" data-act="dl-rec">⏹️</button><span class="gl">录音中…说完点一下停止</span>'
          :'<button class="btn-rec" data-act="dl-rec">⏺️</button><span class="gl">把句子说出来录下来</span>')
        :'<div style="width:100%"><button class="btn green" style="width:100%" data-act="dl-shadow">🥷 影子跟读：听 → 嘴里说 → 再听</button>'
          +(DL.shadowOn?'<div class="shadowring">👄 大声说出来！</div>':'')+'</div>')
      +'</div>'
      +(REC.ok&&REC.blob?'<div class="rec-row"><button class="btn green" data-act="dl-mine">▶️ 听我说的</button></div>':'')
      +'<div class="btnrow"><button class="btn big" data-act="dl-said">🗣️ 我说完了，去写 ›</button></div>'
      +'</div>'+dueHtml); }
  else if(DL.step===1){
    show(topbar('🌱 今日一句','第 2 步 · 写')
      +'<div class="prompt" style="padding:10px"><div class="gl en" style="text-align:center;font-size:18px">'+esc(DL.p.f)+'</div></div>'
      +'<div class="panel"><textarea class="ta en" id="dl-text" placeholder="把刚才说的写下来。第一个字母大写，句末穿小鞋！">'+esc(DL.text||DL.p.start)+'</textarea>'
      +'<div class="chips" style="justify-content:center">'+hints+'</div>'
      +'<div class="btnrow"><button class="btn ghost" style="flex:1" data-act="dl-vault">📦 顺手查个词</button></div>'
      +'<div class="btnrow"><button class="btn big" data-act="dl-w">下一步 · 自查 ›</button></div></div>'
      +dueHtml); }
  else if(DL.step===2){
    var txt=(($('#dl-text')&&$('#dl-text').value)||DL.text||'');
    DL.text=txt;
    var cOk=capOk(txt), eOk=endOk(txt);
    show(topbar('🌱 今日一句','第 3 步 · 出声自查')
      +'<div class="panel"><div class="punct-text en" style="font-size:22px;text-align:center">'+esc(txt)+'</div>'
      +'<div class="checkrow '+(DL.checks[0]?'on':'')+'" data-act="dl-check" data-i="0"><span class="box">✓</span>我用手指着，出声读了一遍</div>'
      +'<div class="checkrow '+(DL.checks[1]?'on':'')+'" data-act="dl-check" data-i="1"><span class="box">✓</span>第一个字母大写了 '+(cOk?'✔':'')+'</div>'
      +'<div class="checkrow '+(DL.checks[2]?'on':'')+'" data-act="dl-check" data-i="2"><span class="box">✓</span>句末穿上小鞋 . ! ? '+(eOk?'✔':'')+'</div>'
      +((!cOk||!eOk)?'<div class="tip">'+(!cOk?'咦，开头的字母还没戴帽子（大写）。':'')+(!eOk?'句子还没穿小鞋——句末的 . ! ? 呢？':'')+'</div>':'')
      +'<div class="btnrow"><button class="btn big" data-act="dl-done">🎉 写好啦</button></div></div>'
      +dueHtml); }
  else{
    var s=DL.stars;
    show(topbar('🌱 今日一句','完成')
      +'<div class="panel result"><div class="stars">'+new Array(s+1).join('⭐')+'</div>'
      +'<div class="r1">'+(s>=3?'满分小作家！':(s===2?'很棒的一句！':'写出来就是胜利！'))+'</div>'
      +'<div class="gl">过几天它会出现在「复习」里，出声读一遍就能再得 ⭐</div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="dl-new">➕ 今天再写一句（选做）</button></div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="home">回主页</button></div></div>'
      +parentCard('今晚的一分钟',['让孩子把这句读给家人听一遍：'+((DL.text||'').slice(0,60)),
        '问一问：「为什么这么写呀？」让孩子自己讲',
        '夸具体的地方（比如开头大写了、句末有小鞋），不挑错'])
      +dueHtml); } }
function modelSent(){ return DL.p.start+DL.hint+(endOk(DL.hint)?'':'.'); }
var DLC=null; /* 今日一句填空复习状态 */
function dlClozeStart(i){
  var r=prog.sentences[i];
  if(!r) return;
  var words=String(r.text).match(/[A-Za-z]{4,}/g)||[];
  var word='';
  for(var w=0;w<words.length;w++) if(words[w].length>word.length) word=words[w];
  if(!word) return dlReview(i);
  var letters=word.toLowerCase().split('');
  var have={}; for(var li=0;li<letters.length;li++) have[letters[li]]=1;
  var dis=[], pool=shuffle(TILEX);
  for(var p=0;p<pool.length&&dis.length<2;p++){ if(!have[pool[p]]) dis.push(pool[p]); }
  DLC={idx:i,word:word.toLowerCase(),built:[],tiles:shuffle(letters.concat(dis)),done:false,bad:-1};
  renderDailyCloze(); }
function renderDailyCloze(){
  var r=prog.sentences[DLC.idx];
  var slots='';
  for(var i=0;i<DLC.word.length;i++){
    var ch=DLC.built[i];
    slots+='<span class="tslot '+(ch?'fill':'')+'">'+(ch?esc(ch):'')+'</span>'; }
  var bank='';
  for(var t=0;t<DLC.tiles.length;t++){
    bank+='<button class="tile '+(DLC.used&&DLC.used[t]?'used':'')+(DLC.bad===t?' wrong':'')+'" data-act="dl-ctile" data-t="'+t+'">'+esc(DLC.tiles[t])+'</button>'; }
  var re=new RegExp('(^|\\W)('+DLC.word+')(\\W|$)','i');
  var parts=r.text.replace(re,'$1￮$3').split('￮');
  show(topbar('🌱 填空复习','你自己写的句子')
    +'<div class="panel">'
    +'<div class="punct-text en" style="text-align:center">'+esc(parts[0])+'<b style="color:#d0652c">'+slots+'</b>'+esc(parts[1]||'')+'</div>'
    +'<div class="gl" style="text-align:center">'+(DLC.done?'🎉 填对了！':'缺的词拼回来')+'</div>'
    +'<div id="dlc-fdb">'
    +(DLC.done
      ?'<div class="btnrow"><button class="btn big" data-act="dl-cdone">✔️ 过关，回今日一句</button></div>'
      :'<div class="btnrow"><button class="btn ghost big" data-act="dl-caudio">🔊 听一遍原句</button></div>')
    +'</div>'
    +'<div class="tilebank">'+bank+'</div></div>');
  if(!DLC.done){ setTimeout(function(){ playText(r.text); },400); } }
function dlClozeTile(t){
  if(DLC.done) return;
  t=parseInt(t,10);
  if(DLC.used&&DLC.used[t]) return;
  var need=DLC.word.charAt(DLC.built.length);
  DLC.used=DLC.used||{};
  if(DLC.tiles[t]===need){
    DLC.used[t]=1; DLC.built.push(need);
    if(DLC.built.length>=DLC.word.length){ DLC.done=true; playText(DLC.word); }
    renderDailyCloze();
  } else {
    DLC.bad=t;
    renderDailyCloze();
    setTimeout(function(){ if(DLC&&DLC.bad===t&&!DLC.done){ DLC.bad=-1; renderDailyCloze(); } },420); } }
function dlClozeDone(){ DLC=null; renderDaily(); }
function dlDone(){
  var txt=(DL.text||'').trim();
  var cOk=capOk(txt), eOk=endOk(txt);
  var s=1+(cOk?1:0)+(eOk?1:0);
  DL.stars=s;
  var rec={d:todayStr(),text:txt,frame:DL.p.f,next:dateOff(todayStr(),1),box:1,stars:s};
  prog.sentences.push(rec);
  markToday(); addStars(1); save();
  DL.step=3; renderDaily(); }
function dlReview(i){
  var r=prog.sentences[i];
  if(!r||r.next>todayStr()) return;
  r.box=Math.min(4,(r.box||1)+1);
  r.next=dateOff(todayStr(),[1,3,7,30][(r.box||1)-1]);
  addStars(1); save();
  renderDaily(); }

/* ============ 模块五：写话流水线 EN ============ */
var WP={scene:null,pic:null,step:1,ans:{},cards:[],focus:0,said:false,timer:0,timerId:null,read:{}};
var REC={ok:false,mr:null,blob:null,active:false,chunks:[]};
try{ REC.ok=!!(window.MediaRecorder&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia); }catch(e){}
function renderPipeHome(){
  WP.scene=null; WP.pic=null; WP.step=1; WP.read={};
  var cards='';
  for(var i=0;i<PIPE.scenes.length;i++){ var sc=PIPE.scenes[i];
    cards+='<button class="scenebox" style="margin-bottom:12px" data-act="pp-scene" data-id="'+sc.id+'">'
      +sc.svg+'<div style="padding:8px 12px;font-weight:700;font-size:15px">🖼️ '+esc(sc.name)+'<span class="gl" style="float:right">去写话 ›</span></div></button>'; }
  show(topbar('🖼️ 写话流水线','Look · Find · Think · Say · Write · Read')
    +'<div class="tip">六步走，每一步都小到不会失败。先说后写，句子框帮你开头。这是<b>第二阶</b>的核心装备（v1 骨架版）。</div>'
    +cards
    +'<div class="panel"><label class="gl" style="display:block;margin-bottom:6px">📷 也可以用爸爸妈妈手机拍的照片：</label>'
    +'<input type="file" accept="image/*" id="pp-file" style="font-size:13px">'
    +'<div class="gl" style="margin-top:4px">选好照片后自动进入第一步（照片只保存在这台设备上）</div></div>');
  bindPipeFile(); }
function bindPipeFile(){
  var f=$('#pp-file');
  if(!f||!f.addEventListener) return;
  f.addEventListener('change',function(){
    var file=f.files&&f.files[0];
    if(!file) return;
    var fr=new FileReader();
    fr.onload=function(){
      var img=new Image();
      img.onload=function(){
        try{
          var w=Math.min(520,img.width), h=Math.round(img.height*w/img.width);
          var cv=document.createElement('canvas'); cv.width=w; cv.height=h;
          cv.getContext('2d').drawImage(img,0,0,w,h);
          WP.pic=cv.toDataURL('image/jpeg',.72);
        }catch(e){ WP.pic=fr.result; }
        WP.scene={id:'_up',name:'My Photo',svg:''};
        WP.step=1; WP.ans={}; WP.cards=[]; WP.read={}; WP.said=false;
        renderPipeStep(); };
      img.onerror=function(){ WP.pic=fr.result; WP.scene={id:'_up',name:'My Photo',svg:''}; WP.step=1; renderPipeStep(); };
      img.src=fr.result; };
    fr.readAsDataURL(file); }); }
var STEPNAME=['Look 整体看','Find 找要素','Think 想','Say 说','Write 写','Read 读'];
function renderPipeStep(){
  var head=topbar('🖼️ 写话流水线','第 '+WP.step+'/6 步 · '+STEPNAME[WP.step-1])
    +'<div class="dots">'+dotsHtml(6,WP.step-1)+'</div>';
  if(WP.step===1) return show(head+pipePic('')+'<div class="panel">'
    +'<div class="gl" style="text-align:center">Look：先整体看一眼——图上有谁？在干什么？</div>'
    +'<div class="field" style="margin-top:10px"><label>🙋 Who is in it? 图上有谁？</label><input type="text" id="pp-who" class="en" value="'+esc(WP.ans.who||'')+'" placeholder="e.g. A girl and a dog"></div>'
    +'<div class="field"><label>🎯 What are they doing? 在干什么？</label><input type="text" id="pp-what" class="en" value="'+esc(WP.ans.what||'')+'" placeholder="e.g. flying a kite"></div>'
    +'<div class="btnrow"><button class="btn big" data-act="pp-next">想好啦 ›</button></div></div>');
  if(WP.step===2){
    var H=WP.scene.hints;
    var a=WP.ans;
    if(!a.time) a.time=H.time[0];
    if(!a.place) a.place=H.place[0];
    if(!a.event) a.event=H.event[0];
    var rows=chipRowEN('⏰ When 什么时候',H.time,a.time,'time','')
      +chipRowEN('📍 Where 在哪里',H.place,a.place,'place','orange')
      +chipRowEN('🙋 Who 谁',H.people,a.who,'who','pink')
      +chipRowEN('🎯 What 做什么',H.event,a.event,'event','blue');
    return show(head+pipePic('')+'<div class="panel">'+rows
      +'<div class="tip">找齐四要素，句子就有了骨架。颜色和「句子工厂」一样：粉=谁，橙=哪里，蓝=做什么。</div>'
      +'<div class="btnrow"><button class="btn big" data-act="pp-next">要素找齐 ›</button></div></div>'); }
  if(WP.step===3){
    var causes=WP.scene.hints.cause;
    var thinks=WP.scene.hints.think||[];
    var says=WP.scene.hints.say||[];
    var ch='',th='',sh='';
    for(var i=0;i<causes.length;i++)
      ch+='<span class="chip ins" data-act="pp-cause" data-t="'+esc(causes[i])+'">＋'+esc(causes[i])+'</span>';
    for(var t2=0;t2<thinks.length;t2++)
      th+='<span class="chip ins" data-act="pp-think" data-t="'+esc(thinks[t2])+'">＋'+esc(thinks[t2])+'</span>';
    for(var s2=0;s2<says.length;s2++)
      sh+='<span class="chip ins" data-act="pp-say" data-t="'+esc(says[s2])+'">＋'+esc(says[s2])+'</span>';
    return show(head+pipePic('')+'<div class="panel">'
      +'<div class="gl" style="text-align:center">Think：画面外的事情，要靠小脑袋想</div>'
      +'<div class="field" style="margin-top:10px"><label>❓ Why? 这件事为什么发生？</label>'+ch
      +'<input type="text" id="pp-cause" class="en" value="'+esc(WP.ans.cause||'')+'" placeholder="选上面的，或自己写"></div>'
      +'<div class="field"><label>💭 What is he/she thinking? 心里在想什么？</label>'+th
      +'<input type="text" id="pp-think" class="en" value="'+esc(WP.ans.think||'')+'" placeholder="e.g. Fly higher!"></div>'
      +'<div class="field"><label>💬 What did someone say? 说了什么话？</label>'+sh
      +'<input type="text" id="pp-say" class="en" value="'+esc(WP.ans.say||'')+'" placeholder="e.g. Look! It is so high!"></div>'
      +'<div class="btnrow"><button class="btn big" data-act="pp-next">都想好了 ›</button></div></div>'); }
  if(WP.step===4){
    return show(head+'<div class="panel"><div class="saytimer">'
      +'<div class="clock" id="pp-clock">60</div>'
      +'<div class="gl">把整件事<b>口头</b>说一遍：who → where → what → 怎么样了</div>'
      +'<div class="btnrow"><button class="btn" data-act="pp-timer" id="pp-timerbtn">⏱️ 开始计时</button>'
      +'<button class="btn green" data-act="pp-said">🗣️ 我说完了</button></div></div>'
      +'<div class="tip">家长须知：孩子卡住时只提醒顺序（And then?），不代说、不催快。</div></div>'); }
  if(WP.step===5){
    if(!WP.cards.length){
      WP.cards=[];
      for(var c=0;c<PIPE.cards.length;c++) WP.cards.push({text:''});
      WP.cards[0].text=card0Prefill(); }
    var els='';
    for(var c2=0;c2<WP.cards.length;c2++){ var cd=PIPE.cards[c2];
      els+='<div class="scard"><h4>'+esc(cd.k)+'</h4><div class="hint">'+esc(cd.hint)+'</div>'
        +'<div class="framebar">'+esc(cd.frame)+'</div>'
        +'<textarea id="pp-c'+c2+'" class="en">'+esc(WP.cards[c2].text)+'</textarea></div>'; }
    var ins=factChips()+vaultChips();
    var n=0; for(var c3=0;c3<WP.cards.length;c3++) if(WP.cards[c3].text.trim()) n++;
    return show(head+'<div class="panel" style="padding:10px"><div class="gl" style="text-align:center">按说的顺序写下来。不会写的词去 📦 查！至少写满 3 张卡片。</div>'
      +'<div style="margin:6px 0 8px" class="chips">'+ins+'</div></div>'
      +els
      +'<div class="panel"><div class="btnrow"><button class="btn big" data-act="pp-next">写完，去读一遍 ›</button></div>'
      +'<div class="gl" style="text-align:center;margin-top:6px">已写 '+n+' / '+WP.cards.length+' 张</div></div>'); }
  if(WP.step===6){
    var sents=collectSents();
    var els2='';
    for(var i2=0;i2<sents.length;i2++){
      var bad=!capOk(sents[i2])||!endOk(sents[i2]);
      els2+='<div class="readsent '+(WP.read[i2]?'done':'')+'"><div class="txt '+(bad?'nocap':'')+'">'+esc(sents[i2])+'</div>'
        +'<button class="rd" data-act="pp-read" data-i="'+i2+'"><span class="b">'+(WP.read[i2]?'✅':'📖')+'</span>出声读</button></div>'; }
    var allread=true;
    for(var i3=0;i3<sents.length;i3++) if(!WP.read[i3]) allread=false;
    return show(head+'<div class="tip">出声读一遍：手指着，一句一句。红线的句子——开头没戴帽子或句末没穿鞋哦。</div>'
      +els2
      +'<div class="panel"><button class="btn green big" data-act="pp-fin" '+(allread?'':'disabled')+'>🏆 全部读过，收进作品集</button></div>'); } }
function pipePic(style){ var s='style="margin-bottom:12px;'+(style||'')+'"';
  if(WP.pic) return '<div class="scenebox" '+s+'><img src="'+WP.pic+'" alt="picture"></div>';
  if(WP.scene&&WP.scene.svg) return '<div class="scenebox" '+s+'>'+WP.scene.svg+'</div>';
  return ''; }
function chipRowEN(label,arr,sel,rk,roleCls){
  var s='<div class="field"><label>'+label+'</label><div class="chips">';
  for(var i=0;i<arr.length;i++)
    s+='<span class="chip '+roleCls+(arr[i]===sel?' on':'')+'" data-act="pp-chip" data-r="'+rk+'" data-t="'+esc(arr[i])+'">'+esc(arr[i])+'</span>';
  s+='</div>';
  s+='<input type="text" id="pp-free-'+rk+'" class="en" value="'+esc(sel||'')+'" placeholder="或者自己填一个">';
  s+='</div>';
  return s; }
function factChips(){
  var a=WP.ans, out='', seen={};
  var items=[a.who,a.event,a.place,a.time,a.cause,a.think,a.say].filter(function(x){return x;});
  for(var i=0;i<items.length;i++){ if(seen[items[i]]) continue; seen[items[i]]=1;
    out+='<span class="chip ins" data-act="pp-ins" data-t="'+esc(items[i])+'">＋'+esc(items[i])+'</span>'; }
  return out; }
function vaultChips(){
  var out='';
  for(var i=0;i<prog.vault.length&&i<8;i++){ var v=prog.vault[i];
    out+='<span class="chip ins" data-act="pp-ins" data-t="'+esc(v.w)+'" data-vu="1">＋'+esc(v.w)+'</span>'; }
  return out?'<div class="gl" style="flex-basis:100%;font-size:11px">📦 保险箱的词用掉一个少一个：</div>'+out:''; }
function card0Prefill(){
  var a=WP.ans, s='';
  if(a.time) s+=a.time+', ';
  if(a.place) s+=a.place+', ';
  return s; }
function collectSents(){
  var out=[];
  for(var i=0;i<WP.cards.length;i++){ var t=WP.cards[i].text.trim();
    if(t) out.push(t); }
  return out; }
function pipeNext(){
  if(WP.step===1){
    var w=$('#pp-who'), m=$('#pp-what');
    WP.ans.who=(w&&w.value||'').trim(); WP.ans.what=(m&&m.value||'').trim();
    if(!WP.ans.who||!WP.ans.what){ alert('先告诉工坊：Who 图上有谁？What 在干什么？'); return; } }
  else if(WP.step===2){
    var ks=['time','place','who','event'];
    for(var fi=0;fi<ks.length;fi++){ var fe=$('#pp-free-'+ks[fi]);
      if(fe&&fe.value.trim()) WP.ans[ks[fi]]=fe.value.trim(); } }
  else if(WP.step===3){
    var c=$('#pp-cause'),t2=$('#pp-think'),s2=$('#pp-say');
    WP.ans.cause=(c&&c.value||'').trim(); WP.ans.think=(t2&&t2.value||'').trim(); WP.ans.say=(s2&&s2.value||'').trim(); }
  else if(WP.step===5){
    for(var i=0;i<WP.cards.length;i++){ var el=$('#pp-c'+i);
      if(el) WP.cards[i].text=el.value; }
    var n=0; for(var j=0;j<WP.cards.length;j++) if(WP.cards[j].text.trim()) n++;
    if(n<3){ alert('至少写满 3 张卡片哦（说得出来就写得出来）'); return; }
    for(var k=0;k<WP.cards.length;k++){ var tx=WP.cards[k].text;
      for(var v=0;v<prog.vault.length;v++){ if(tx.toLowerCase().indexOf(prog.vault[v].w)>=0) prog.vaultUsed[prog.vault[v].w]=1; } }
    save(); }
  WP.step++; if(WP.step>6) WP.step=6;
  renderPipeStep(); }
function pipeTimer(){
  if(WP.timerId) return;
  WP.timer=60;
  var tick=function(){
    var c=$('#pp-clock');
    if(c) c.textContent=WP.timer;
    if(WP.timer<=0){ clearInterval(WP.timerId); WP.timerId=null;
      var b=$('#pp-timerbtn'); if(b) b.textContent='⏰ 时间到，说完了吗？';
      return; }
    WP.timer--; };
  WP.timerId=setInterval(tick,1000); tick(); }
function pipeFin(){
  var sents=collectSents();
  if(!sents.length) return;
  var first=!(hasWork('picture'));
  var wk={id:'w'+Date.now(),type:'picture',title:WP.scene.name,date:todayStr(),sents:sents,sceneId:WP.scene.id};
  if(WP.scene.id==='_up'&&WP.pic) wk.pic=WP.pic;
  prog.works.unshift(wk);
  try{ save(); }
  catch(e){ if(wk.pic){ wk.pic=null; try{ save(); }catch(e2){} } }
  markToday(); addStars(3); save();
  stopAudio();
  show(topbar('🏆 收进作品集','')
    +'<div class="panel result"><div class="stars">🎉</div>'
    +'<div class="r1">'+(first?'First Story 达成！':'又一篇作品诞生！')+'</div>'
    +'<div class="gl">'+sents.length+' 句话，从看到图到写成小故事，全是你自己完成的。</div>'
    +'<div class="btnrow"><button class="btn big" data-act="nav" data-k="works">👀 去作品集看看</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="pp-again">🖼️ 再写一幅</button></div></div>'
    +parentCard('今晚的小作家',['让孩子把小作品读给家人听（作品集里有 📢 按钮）',
      '读到卡住的地方只说「然后呢？」，不代读、不催快',
      '问一个画面外的问题：「他当时心里在想什么？」'])); }
function hasWork(t){ for(var i=0;i<prog.works.length;i++) if(prog.works[i].type===t) return true; return false; }

/* ============ 模块六：单词保险箱 ============ */
var VT={q:'',res:null};
function vaultEntry(w){ var lo=String(w).toLowerCase();
  for(var i=0;i<VAULT.words.length;i++) if(VAULT.words[i].w===lo) return VAULT.words[i];
  return null; }
function vaultPhrase(w){ var lo=String(w).toLowerCase();
  var ps=VAULT.phrases||[];
  for(var i=0;i<ps.length;i++) if(ps[i].w===lo) return ps[i];
  return null; }
function editDist(a,b){
  var m=a.length,n=b.length;
  if(!m) return n; if(!n) return m;
  var prev=[],cur=[],i,j;
  for(j=0;j<=n;j++) prev[j]=j;
  for(i=1;i<=m;i++){ cur[0]=i;
    for(j=1;j<=n;j++){
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a.charAt(i-1)===b.charAt(j-1)?0:1)); }
    prev=cur.slice(); }
  return prev[n]; }
function vaultSuggest(q){
  var lo=q.toLowerCase(), out=[];
  for(var i=0;i<VAULT.words.length;i++){ var w=VAULT.words[i].w;
    var d=editDist(lo,w);
    var cap=lo.length<=3?1:2;
    if(d<=cap) out.push({w:w,d:d,len:Math.abs(lo.length-w.length)}); }
  out.sort(function(x,y){ return x.d-y.d||x.len-y.len; });
  var top=[],seen={};
  for(var j=0;j<out.length&&top.length<4;j++){ if(seen[out[j].w]) continue; seen[out[j].w]=1; top.push(vaultEntry(out[j].w)); }
  return top; }
function renderVault(){
  var q=VT.q.trim().toLowerCase();
  var main='';
  if(q&&VT.res){
    if(VT.res.entry){ main=vaultCardHtml(VT.res.entry); }
    else if(VT.res.sugg&&VT.res.sugg.length){
      main='<div class="askpair">🤔 没查到 <b>'+esc(q)+'</b>。拼读一下，你想写的是不是：</div><div class="chargrid">';
      for(var i=0;i<VT.res.sugg.length;i++) main+=vaultCardHtml(VT.res.sugg[i],true);
      main+='</div>'; }
    else main='<div class="gl" style="text-align:center;margin-top:12px">没查到 <b>'+esc(q)+'</b>，也没有相近的词。换个拼法试试？</div>'; }
  var keys='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var keyrow='';
  for(var k=0;k<26;k++){ var L=keys.charAt(k);
    keyrow+='<button class="tile" style="width:38px;height:38px;font-size:17px;border-width:2px" data-act="v-key" data-l="'+L+'">'+L+'</button>'; }
  var shelf='';
  if(prog.vault.length){
    shelf='<div class="panel"><h3>📦 我的保险箱（'+prog.vault.length+' 词）</h3><div class="vaultrow">';
    for(var v=0;v<prog.vault.length;v++){ var w2=prog.vault[v];
      shelf+='<span class="vchar '+(prog.vaultUsed[w2.w]?'used':'')+'" data-act="v-play" data-w="'+esc(w2.w)+'">'+esc(w2.w)+'<small> '+(prog.vaultUsed[w2.w]?'已用掉':'')+' </small></span>'; }
    shelf+='</div><div class="gl" style="margin-top:8px">点词听发音；长按无效词请到句子中用掉它（点亮 ✨）。小圆点 × 可移出：<button class="btn ghost" style="font-size:12px;padding:4px 8px" data-act="v-del" data-w="'+esc(prog.vault[prog.vault.length-1].w)+'">移出最后一个</button></div></div>'; }
  show(topbar('📦 单词保险箱','存了 '+prog.vault.length+' 词')
    +'<div class="tip">不会写的词：像拼读一样拼出来（c-a-t），点查找。拼错也没关系，保险箱会猜你想写谁！</div>'
    +'<div class="panel"><div class="vqrow">'
    +'<input type="text" id="vq" class="en" placeholder="输入或点字母拼出单词" value="'+esc(VT.q)+'" autocomplete="off" autocapitalize="off" spellcheck="false">'
    +'<button class="btn" data-act="v-find">🔍 查</button></div>'
    +'<div class="tilebank" style="margin-top:10px">'+keyrow+'<button class="tile" style="width:52px;height:38px;font-size:16px;border-width:2px" data-act="v-back">⌫</button></div>'
    +main+'</div>'
    +shelf
    +'<div class="panel"><div class="gl">🔗 查到的词存进保险箱，写话时用掉——「会拼 → 会写」的闭环。拆音块可逐块发音，像拼读一样把词拼出来。</div></div>');
  var inp=$('#vq');
  if(inp&&inp.addEventListener){ inp.addEventListener('input',function(){ VT.q=inp.value; });
    inp.addEventListener('keydown',function(e){ if(e&&e.keyCode===13){ VT.q=inp.value; vaultFind(); } }); } }
function bdBlocksHtml(e){
  var bd=e.bd.split('|');
  var blocks='';
  for(var i=0;i<bd.length;i++){
    if(i>0) blocks+='<span class="bdblK plus">·</span>';
    blocks+='<button class="bdblK" data-act="v-bd" data-u="'+esc(bd[i])+'" data-w="'+esc(e.w)+'" data-i="'+i+'">'+esc(bd[i])+'</button>'; }
  return blocks; }
function vaultCardHtml(e,ask){
  var saved=inVault(e.w);
  if(e.ph){
    var ws=e.w.split(' ');
    var chips='';
    for(var c=0;c<ws.length;c++) chips+='<span class="chip ins" data-act="v-word" data-w="'+esc(ws[c])+'">'+esc(ws[c])+'</span>';
    return '<div class="charcard" data-act="v-card" data-w="'+esc(e.w)+'">'
      +'<div class="w">💬</div>'
      +'<div class="c" style="font-size:22px">'+esc(e.w)+'</div><div class="p">短语 · 整体记</div>'
      +'<div class="chips" style="justify-content:center">'+chips+'</div>'
      +(e.s?'<div class="gl en">💬 '+esc(e.s)+'</div>':'')
      +(saved&&!ask?'<span class="add">已入箱 ✔</span>':'<span class="add">点开看大卡</span>')
      +'</div>'; }
  return '<div class="charcard" data-act="v-card" data-w="'+esc(e.w)+'">'
    +'<div class="w">'+(e.em||'🔤')+'</div>'
    +'<div class="c">'+esc(e.w)+'</div><div class="p">'+esc(e.ipa||'')+'</div>'
    +'<div class="bdrow" style="margin:4px 0">'+bdBlocksHtml(e)+'</div>'
    +(e.s?'<div class="gl en">💬 '+esc(e.s)+'</div>':'')
    +(saved&&!ask?'<span class="add">已入箱 ✔</span>':'<span class="add">点开看大卡</span>')
    +'</div>'; }
function vaultFind(){
  var q=VT.q.trim().toLowerCase();
  if(!q){ VT.res=null; renderVault(); return; }
  var e=vaultEntry(q);
  if(!e){ var ph=vaultPhrase(q); if(ph) e={w:ph.w,ph:1,s:ph.s,em:'💬'}; }
  if(e) VT.res={entry:e,sugg:null};
  else VT.res={entry:null,sugg:vaultSuggest(q)};
  renderVault(); }
function vaultDetail(e){
  var saved=inVault(e.w);
  if(e.ph){
    var ws=e.w.split(' ');
    var chips='';
    for(var c=0;c<ws.length;c++) chips+='<span class="chip ins" data-act="v-word" data-w="'+esc(ws[c])+'">🔊 '+esc(ws[c])+'</span>';
    show(topbar('📦 '+esc(e.w),'⭐ '+prog.stars)
      +'<div class="panel"><div class="bigword">'
      +'<div class="zi">💬 '+esc(e.w)+'</div>'
      +'<div class="p" style="font-size:16px;color:#c07830">短语要整体记，不要一个词一个词拆</div></div>'
      +'<div class="chips" style="justify-content:center">'+chips+'</div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="v-word" data-w="'+esc(e.w)+'">🔊 整个短语读</button></div>'
      +(e.s?'<div class="field" style="margin-top:8px"><label>💬 例句</label><div class="punct-text en" style="text-align:center">'+esc(e.s)+'</div>'
        +'<div class="btnrow"><button class="btn ghost" style="flex:1" data-act="v-sent" data-s="'+esc(e.s)+'">🔊 听例句</button></div></div>':'')
      +'<div class="btnrow">'
      +(saved?'<button class="btn green big" disabled>已入箱 ✔</button>'
        :'<button class="btn green big" data-act="v-add" data-w="'+esc(e.w)+'">➕ 存进保险箱</button>')
      +'</div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="v-back-list">‹ 回保险箱</button></div>'
      +'</div>');
    setTimeout(function(){ playText(e.w); },350);
    return; }
  var blocks=bdBlocksHtml(e);
  show(topbar('📦 '+esc(e.w),'⭐ '+prog.stars)
    +'<div class="panel"><div class="bigword">'
    +'<div class="zi">'+(e.em||'')+' '+esc(e.w)+'</div>'
    +'<div class="p" style="font-size:20px;color:#c07830">'+esc(e.ipa||'')+'</div></div>'
    +'<div class="gl" style="text-align:center">点每一块，像拼读一样读出来，再连起来</div>'
    +'<div class="bdrow">'+blocks+'<button class="bdblK mid" data-act="v-word" data-w="'+esc(e.w)+'">🔊 整词读</button></div>'
    +(e.s?'<div class="field" style="margin-top:8px"><label>💬 例句</label><div class="punct-text en" style="text-align:center">'+esc(e.s)+'</div>'
      +'<div class="btnrow"><button class="btn ghost" style="flex:1" data-act="v-sent" data-s="'+esc(e.s)+'">🔊 听例句</button></div></div>':'')
    +'<div class="btnrow">'
    +(saved?'<button class="btn green big" disabled>已入箱 ✔</button>'
      :'<button class="btn green big" data-act="v-add" data-w="'+esc(e.w)+'">➕ 存进保险箱</button>')
    +'</div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="v-back-list">‹ 回保险箱</button></div>'
    +'</div>');
  setTimeout(function(){ playText(e.w); },350); }
function inVault(w){ for(var i=0;i<prog.vault.length;i++) if(prog.vault[i].w===w) return true; return false; }
function vaultAdd(w){
  if(inVault(w)) return;
  var e=vaultEntry(w);
  if(!e){ var ph=vaultPhrase(w); if(ph) e={w:ph.w,ph:1,s:ph.s}; }
  if(!e) return;
  if(e.ph) prog.vault.push({w:e.w,ph:1,d:todayStr()});
  else prog.vault.push({w:e.w,bd:e.bd,d:todayStr()});
  save(); vaultDetail(e); }
function vaultDelLast(){
  if(prog.vault.length){ prog.vault.pop(); save(); renderVault(); } }

/* ============ 模块七：作品集 ============ */
var WKO={};
var WKOP={};
function facBest(){ var b=0;
  for(var k in prog.factory.best) if(prog.factory.best[k]>b) b=prog.factory.best[k];
  return b; }
function badgeList(){
  return [
    {on:facBest()>=8,ico:'🏭',nm:'Sentence Star',tip:'句子工厂 ≥8/10'},
    {on:prog.police.best>=18,ico:'👮',nm:'Cap Cop',tip:'警察 ≥18/20'},
    {on:hasWork('picture'),ico:'🖼️',nm:'First Story',tip:'完成一篇看图写话'},
    {on:hasWork('opinion'),ico:'🍪',nm:'Opinion Star',tip:'写出 OREO 观点'},
    {on:hasWork('book'),ico:'📖',nm:'Book Worm',tip:'写出第一篇书评'},
    {on:hasWork('branch'),ico:'🔀',nm:'Story Twins',tip:'写出双结局故事'},
    {on:prog.vault.length>=100,ico:'📦',nm:'Word Collector 100',tip:'保险箱 '+prog.vault.length+'/100 词'}
  ]; }
function workBodyHtml(w,j,open){
  if(!open) return '<div class="s">'+esc(w.sents[0]||'')+'……</div>';
  var body='';
  if(w.type==='branch'&&w.f){
    body+='<div class="sent en">'+esc(w.sents[0])+'</div>'
      +'<div class="sent en" style="color:#3d6ea8;font-weight:700">🔀 '+esc(w.f.fork)+'</div>'
      +'<div class="btnrow"><button class="btn blue" style="flex:1" data-act="wk-pick" data-i="'+j+'" data-e="a">🔮 结局 A</button>'
      +'<button class="btn" style="flex:1" data-act="wk-pick" data-i="'+j+'" data-e="b">🌟 结局 B</button></div>'
      +(WKOP[w.id]==='a'?'<div class="sent en" style="border-left:4px solid #7db8e8;padding-left:8px">🔮 '+esc(w.f.a)+'</div>':'')
      +(WKOP[w.id]==='b'?'<div class="sent en" style="border-left:4px solid #ffb367;padding-left:8px">🌟 '+esc(w.f.b)+'</div>':'');
  } else if(w.type==='opinion'){
    var tags=['O','R','E','O'];
    for(var m=0;m<w.sents.length;m++){
      body+='<div class="readsent done"><span class="oreotag">'+tags[m]+'</span><div class="txt en" style="font-size:17px">'+esc(w.sents[m])+'</div></div>'; }
  } else if(w.type==='book'&&w.f){
    var rows=[['📖',w.f.title],['⭐',new Array((w.f.stars||0)+1).join('⭐')],['🙋',w.f.chars],['📍',w.f.setting],['💗',w.f.fav]];
    for(var r=0;r<rows.length;r++) if(rows[r][1])
      body+='<div class="sent">'+rows[r][0]+' '+esc(rows[r][1])+'</div>';
    if(w.f.quote) body+='<div class="sent en" style="font-style:italic">“'+esc(w.f.quote)+'”</div>';
    if(w.f.rec) body+='<div class="sent">📣 '+esc(w.f.rec)+'</div>';
  } else {
    for(var m2=0;m2<w.sents.length;m2++){
      var bad=!capOk(w.sents[m2])||!endOk(w.sents[m2]);
      body+='<div class="sent '+(bad?'bad':'')+'">'+esc(w.sents[m2])+'</div>'; } }
  body+='<div class="btnrow"><button class="btn ghost" data-act="wk-read" data-i="'+j+'">📢 读给家人听</button>'
    +'<button class="btn ghost" data-act="wk-del" data-i="'+j+'">🗑 删除</button></div>';
  return body; }
function renderWorks(){
  var bs=badgeList(), bh='';
  for(var i=0;i<bs.length;i++)
    bh+='<div class="badge '+(bs[i].on?'on':'')+'"><span class="b">'+bs[i].ico+'</span>'+bs[i].nm+'<br><small>'+esc(bs[i].tip)+'</small></div>';
  var ws='';
  for(var j=0;j<prog.works.length;j++){ var w=prog.works[j];
    var open=WKO[w.id];
    var svg='';
    if(w.sceneId&&w.sceneId!=='_up'){ for(var k=0;k<PIPE.scenes.length;k++) if(PIPE.scenes[k].id===w.sceneId) svg=PIPE.scenes[k].svg; }
    ws+='<div class="work">'+(svg||('pic' in w&&w.pic?'<img src="'+w.pic+'" style="width:70px;border-radius:8px;float:right;margin-left:8px">':''))
      +'<div class="t">'+esc(w.title)+'</div><div class="m">'+w.date+' · '+w.sents.length+' 句'
      +(open?'':' · 点开看')+'</div>'+workBodyHtml(w,j,open)
      +'<button style="width:100%;text-align:center;color:#b8860b;font-size:13px;padding:6px" data-act="wk-open" data-i="'+j+'">'+(open?'▲ 收起':'▼ 展开')+'</button></div>'; }
  var ss='';
  for(var n=prog.sentences.length-1;n>=0&&n>prog.sentences.length-11;n--){ var r=prog.sentences[n];
    ss+='<div class="hrow"><div class="en" style="font-size:16px">'+esc(r.text)+'</div><div class="meta">'+r.d+' · '+esc(r.frame||'')+'</div></div>'; }
  show(topbar('🏆 我的作品集','⭐ '+prog.stars)
    +'<div class="panel"><h3>🎖 徽章墙</h3><div class="badges">'+bh+'</div>'
    +'<div class="gl" style="margin-top:8px">七个徽章，从写清楚（Write It Clear）一路写到写出自己（Write As Yourself）。</div></div>'
    +(ws?'<h3 style="margin:6px 0 8px">✍️ 我的作品</h3>'+ws:'<div class="panel"><div class="gl" style="text-align:center">还没有作品。去「写话流水线」「OREO」「书评家」写下第一篇吧！</div></div>')
    +'<div class="panel"><h3>🌱 今日一句小花园（最近 10 句）</h3><div class="hist">'+(ss||'<div class="gl">空空的，等第一颗种子。</div>')+'</div></div>'); }

/* ============ 模块八：句子变变变（骰子扩句） ============ */
var EX=null;
function capFirst(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
function expandSent(sc,ch){
  return (ch.when?capFirst(ch.when)+', ':'')
    +sc.art+' '+(ch.look?ch.look+' ':'')+sc.noun+' '+sc.verb
    +(ch.where?' '+ch.where:'')+'.'; }
function renderExpandHome(){
  show(topbar('🎲 句子变变变','⭐ '+prog.stars)
    +'<div class="tip">掷骰子决定给句子加什么：<b>🎨 长什么样 · ⏰ 什么时候 · 📍 在哪里</b>。三次骰子，把小短句喂成大长句！</div>'
    +'<div class="panel"><div class="emoji-scene" style="font-size:64px;padding:6px 0">🐱 → 😺 夜里，那只小小的猫在沙发上睡觉。</div>'
    +'<button class="btn big" data-act="ex-start">🎲 开始变魔术（5 句）</button></div>'
    +'<div class="panel"><div class="gl">闭环：变出来的句子越长，说明你脑子里的「词的衣服」越多——这正是高手阶 Write It Vivid。</div></div>'); }
function startExpand(){
  EX={list:sample(EXPAND.scenes,5),i:0,ch:{},catN:0,order:null,phase:'dice',run:true,done:0,right:0};
  renderExpandPlay(); }
function renderExpandPlay(){
  if(EX.i>=EX.list.length) return renderExpandEnd();
  var sc=EX.list[EX.i];
  if(!EX.order){ EX.order=[]; var ks=[];
    for(var c=0;c<EXPAND.cats.length;c++) ks.push(EXPAND.cats[c].k);
    EX.order=shuffle(ks); }
  var sent=expandSent(sc,EX.ch);
  var todo='';
  for(var t=EX.catN;t<EX.order.length;t++){
    for(var c2=0;c2<EXPAND.cats.length;c2++) if(EXPAND.cats[c2].k===EX.order[t]) todo+=EXPAND.cats[c2].icon+' '; }
  var body='';
  if(EX.phase==='dice'){
    body='<div class="gl" style="text-align:center">'+(EX.catN===0?'第一掷！点骰子':'还有 '+ (EX.order.length-EX.catN) +' 掷')+'</div>'
      +'<div class="btnrow"><button class="btn big dicelarge" data-act="ex-dice">🎲 掷！</button></div>';
  } else if(EX.phase==='pick'){
    var cat=null;
    for(var c3=0;c3<EXPAND.cats.length;c3++) if(EXPAND.cats[c3].k===EX.order[EX.catN]) cat=EXPAND.cats[c3];
    var chips='';
    var opts=shuffle(sc[EX.order[EX.catN]]);
    for(var o=0;o<opts.length;o++) chips+='<button class="chip" style="font-size:17px;padding:10px 16px" data-act="ex-pick" data-t="'+esc(opts[o])+'">'+cat.icon+' '+esc(opts[o])+'</button>';
    body='<div class="gl" style="text-align:center"><b>'+cat.icon+' '+esc(cat.q)+'</b></div>'
      +'<div class="chips" style="justify-content:center;margin-top:10px">'+chips+'</div>';
  } else {
    body='<div class="fdb ok">🎉 变身完成！'+(EX.right>=5?'':'')+'</div>'
      +'<div class="gl" style="text-align:center">听一听这个大长句 👂</div>'
      +'<div class="btnrow"><button class="btn ghost big" data-act="ex-audio">🔊 再听一遍</button></div>'
      +'<div class="btnrow"><button class="btn big" data-act="ex-next">'+(EX.i===EX.list.length-1?'看成绩':'下一句')+' ›</button></div>';
    setTimeout(function(){ speakEN(sent); },400); }
  show(topbar('🎲 句子变变变','第 '+(EX.i+1)+'/'+EX.list.length+' 句')
    +'<div class="dots">'+dotsHtml(EX.list.length,EX.i)+'</div>'
    +'<div class="panel"><div class="emoji-scene">'+sc.emoji+'</div>'
    +'<div class="sentstrip en" style="font-size:21px">'+esc(sent)+'</div>'
    +(EX.catN<EX.order.length&&EX.phase!=='done'?'<div class="gl" style="text-align:center;margin-top:6px">还要加：'+todo+'</div>':'')
    +'<div style="margin-top:10px">'+body+'</div></div>'); }
function expandDice(){
  if(EX.phase!=='dice') return;
  EX.phase='pick';
  renderExpandPlay(); }
function expandPick(v){
  if(EX.phase!=='pick') return;
  EX.ch[EX.order[EX.catN]]=v;
  playText(v);
  EX.catN++;
  EX.phase=(EX.catN>=EX.order.length)?'done':'dice';
  if(EX.phase==='done'){ EX.done++; EX.right++; addStars(1); markToday(); save(); }
  renderExpandPlay(); }
function renderExpandEnd(){
  var st=EX.right>=5?3:(EX.right>=4?2:1);
  addStars(st); save();
  show(topbar('🎲 成绩','')
    +'<div class="panel result"><div class="r1">变身完成！</div>'
    +'<div class="r2">'+EX.right+' / '+EX.list.length+'</div>'
    +'<div class="stars">'+new Array(st+1).join('⭐')+'</div>'
    +'<div class="gl">三个骰子三层衣服：长什么样、什么时候、在哪里。下次写话自动用上！</div>'
    +'<div class="btnrow"><button class="btn big" data-act="ex-start">🔁 再变一轮</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="home">回主页</button></div></div>');
  EX.run=false; }

/* ============ 模块九：故事接龙（连接词） ============ */
var CNX=null;
var CONNLAB={and:'and 接着说',but:'but 转个弯',because:'because 因为',so:'so 所以',then:'then 然后',or:'or 还是'};
function renderConnectHome(){
  CNX=null;
  show(topbar('🚂 故事接龙','⭐ '+prog.stars)
    +'<div class="tip">故事讲到一半，<b>选对连接词</b>它才能继续。听清楚前后句的关系：是原因？结果？还是转个弯？</div>'
    +'<div class="panel"><button class="btn big" data-act="cn-start">🚂 发车（8 站）</button></div>'
    +'<div class="panel"><div class="chips">'
    +'<span class="chip"><b>because</b> 原因</span><span class="chip"><b>so</b> 结果</span>'
    +'<span class="chip"><b>but</b> 转折</span><span class="chip"><b>and</b> 并列</span><span class="chip"><b>then</b> 顺序</span>'
    +'</div></div>'); }
function startConnect(){
  CNX={i:0,right:0,run:true,ans:false};
  renderConnectQ(); }
function renderConnectQ(){
  if(CNX.i>=CONNECT.stories.length) return renderConnectEnd();
  var st=CONNECT.stories[CNX.i];
  CNX.ans=false;
  var lines='';
  for(var l=0;l<st.lines.length;l++)
    lines+='<div class="readsent done" style="font-size:17px"><div class="txt">'+esc(st.lines[l])+'</div>'
      +'<button class="rd" data-act="cn-line" data-l="'+l+'"><span class="b">🔊</span></button></div>';
  var opts=shuffle(st.q.opts);
  var chips='';
  for(var o=0;o<opts.length;o++)
    chips+='<button class="chip" style="font-size:19px;padding:12px 18px" data-act="cn-opt" data-t="'+esc(opts[o])+'">'+esc(CONNLAB[opts[o]]||opts[o])+'</button>';
  show(topbar('🚂 故事接龙','第 '+(CNX.i+1)+'/'+CONNECT.stories.length+' 站 · '+esc(st.name))
    +'<div class="dots">'+dotsHtml(CONNECT.stories.length,CNX.i)+'</div>'
    +'<div class="panel"><div class="emoji-scene" style="font-size:56px;padding:2px 0">'+st.emoji+'</div>'
    +lines
    +'<div class="punct-text en" style="text-align:center;margin-top:10px">'+esc(st.q.pre)+' <span style="color:#d0652c">＿＿＿</span> '+esc(st.q.post)+'</div>'
    +'<div class="gl" style="text-align:center">这句话的空，放哪个连接词？</div>'
    +'<div class="chips" style="justify-content:center;margin-top:10px">'+chips+'</div>'
    +'<div id="cn-fdb"></div></div>'); }
function cnOpt(v){
  if(CNX.ans) return;
  var st=CONNECT.stories[CNX.i];
  CNX.ans=true;
  var ok=(v===st.q.a);
  if(ok) CNX.right++;
  var full=st.q.pre+' '+st.q.a+' '+st.q.post;
  var fdb=$('#cn-fdb');
  if(fdb) fdb.innerHTML='<div class="fdb '+(ok?'ok':'no')+'">'+(ok?'🚂 对啦，故事继续！':'应该用 <b>'+esc(st.q.a)+'</b>。')+esc(st.q.why||'')+'</div>'
    +'<div class="punct-text en" style="text-align:center;font-size:18px">'+esc(full)+'</div>'
    +'<div class="btnrow"><button class="btn ghost" style="flex:1" data-act="cn-audio">🔊 听整句</button>'
    +'<button class="btn" style="flex:1" data-act="cn-next">'+(CNX.i===CONNECT.stories.length-1?'到站':'下一站')+' ›</button></div>';
  setTimeout(function(){ playText(full); },400); }
function renderConnectEnd(){
  var st=CNX.right>=7?3:(CNX.right>=5?2:1);
  markToday(); addStars(st); save();
  show(topbar('🚂 到站','')
    +'<div class="panel result"><div class="r1">接龙完成！</div>'
    +'<div class="r2">'+CNX.right+' / '+CONNECT.stories.length+'</div>'
    +'<div class="stars">'+new Array(st+1).join('⭐')+'</div>'
    +'<div class="gl">because 问原因，so 给结果，but 转个弯——写流水线的时候用得上。</div>'
    +'<div class="btnrow"><button class="btn big" data-act="cn-start">🔁 再来一班</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="home">回主页</button></div></div>');
  CNX.run=false; }

/* ============ 模块十：OREO 小饼干（观点写作） ============ */
var OR=null;
function renderOreoHome(){
  OR=null;
  var cards='';
  for(var i=0;i<OREO.topics.length;i++){ var t=OREO.topics[i];
    cards+='<button class="card" data-act="or-topic" data-id="'+t.id+'">'
      +'<div class="ico">'+t.emoji+'</div><div class="nm">'+esc(t.q)+'</div>'
      +'<div class="ds en">'+esc(t.en)+'</div></button>'; }
  show(topbar('🍪 OREO 小饼干','⭐ '+prog.stars)
    +'<div class="tip">一块 OREO 四层，说出你的想法：<b>O 想法 → R 因为 → E 举例 → O 再说一遍</b>。选一个话题开始！</div>'
    +'<div class="grid">'+cards+'</div>'); }
function startOreo(id){
  var t=null;
  for(var i=0;i<OREO.topics.length;i++) if(OREO.topics[i].id===id) t=OREO.topics[i];
  if(!t) return;
  OR={topic:t,thing:'',reason:'',example:'',step:0,run:true,layer:0};
  renderOreoStep(); }
function oreoLines(){
  var t=OR.topic;
  return [
    OR.thing?('I think '+OR.thing+' is '+t.en+'.'):'',
    OR.reason?('Because it is '+OR.reason+'.'):'',
    OR.example?('For example, '+OR.example+(endOk(OR.example)?'':'.')):'',
    OR.thing?('That is why I love '+OR.thing+'.'):''
  ]; }
function renderOreoStep(){
  var t=OR.topic;
  var cookie='<div class="oreo">'
    +'<span class="layer '+(OR.thing?'on':'')+'">O</span>'
    +'<span class="layer dark '+(OR.reason?'on':'')+'">R</span>'
    +'<span class="layer '+(OR.example?'on':'')+'">E</span>'
    +'<span class="layer dark '+(OR.thing&&OR.step>=3?'on':'')+'">O</span>'
    +'</div>';
  if(OR.step<4){
    var cd=OREO.cards[OR.step];
    var chips='', ta='', ph='';
    if(OR.step===0){ for(var c=0;c<t.things.length;c++) chips+='<button class="chip" data-act="or-chip" data-t="'+esc(t.things[c])+'">'+esc(t.things[c])+'</button>';
      ta='I think '; ph='选一个，或自己写：ice cream …'; }
    else if(OR.step===1){ for(var r=0;r<t.reasons.length;r++) chips+='<button class="chip" data-act="or-chip" data-t="'+esc(t.reasons[r])+'">'+esc(t.reasons[r])+'</button>';
      ta='Because it is '; ph='选一个理由，或自己写'; }
    else if(OR.step===2){ for(var e=0;e<OREO.examples.length;e++) chips+='<button class="chip" data-act="or-chip" data-t="'+esc(OREO.examples[e])+'">'+esc(OREO.examples[e])+'</button>';
      ta='For example, '; ph='说一个小例子'; }
    else { chips='<button class="chip" data-act="or-chip" data-t="'+esc(OR.thing)+'">'+esc(OR.thing)+'</button>';
      ta='That is why I love '; ph='再说一遍你喜欢的东西'; }
    show(topbar('🍪 '+esc(t.q),'第 '+(OR.step+1)+'/4 层 · '+esc(cd.k))
      +'<div class="panel">'+cookie
      +'<div class="scard"><h4>'+esc(cd.k)+'</h4><div class="hint">'+esc(cd.hint)+'</div>'
      +'<div class="chips" style="justify-content:center">'+chips+'</div>'
      +'<textarea id="or-text" class="en">'+esc(ta)+'</textarea></div>'
      +'<div class="btnrow"><button class="btn big" data-act="or-next">这一层写好了 ›</button></div></div>');
  } else {
    var ls=oreoLines();
    var els='';
    var tags=['O','R','E','O'];
    for(var l=0;l<ls.length;l++) els+='<div class="readsent done"><span class="oreotag">'+tags[l]+'</span><div class="txt en" style="font-size:17px">'+esc(ls[l])+'</div></div>';
    show(topbar('🍪 '+esc(t.q),'四层饼干完成！')
      +'<div class="panel">'+cookie+els
      +'<div class="btnrow"><button class="btn ghost big" data-act="or-read">📢 出声读一遍</button></div>'
      +'<div class="btnrow"><button class="btn green big" data-act="or-save">🏆 收进作品集</button></div></div>');
  } }
function oreoNext(){
  if(OR.step>=4){ return; }
  var ta=$('#or-text');
  var v=(ta&&ta.value||'').trim();
  if(!v||v.length<8){ alert('这一层还没写呢（点上面的词块帮你开头）'); return; }
  if(OR.step===0){ var m=v.replace(/^i think\s+/i,''); OR.thing=m.replace(/\s+is\s+.*$/i,'').trim(); if(!OR.thing) OR.thing=m.trim(); }
  else if(OR.step===1) OR.reason=v.replace(/^because it is\s+/i,'').trim();
  else if(OR.step===2) OR.example=v.replace(/^for example,\s*/i,'').trim();
  OR.step++;
  renderOreoStep(); }
function oreoSave(){
  var ls=oreoLines();
  if(!ls[0]) return;
  var first=!(hasWork('opinion'));
  prog.works.unshift({id:'w'+Date.now(),type:'opinion',title:OR.topic.q+' · '+OR.topic.en,date:todayStr(),sents:ls});
  markToday(); addStars(3); save();
  stopAudio();
  show(topbar('🏆 收进作品集','')
    +'<div class="panel result"><div class="stars">🍪</div>'
    +'<div class="r1">'+(first?'Opinion Star 达成！':'又一个想法说清楚了！')+'</div>'
    +'<div class="gl">四层饼干，就是你人生第一篇「议论文」。</div>'
    +'<div class="btnrow"><button class="btn big" data-act="nav" data-k="works">👀 去作品集看看</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="or-again">🍪 换个话题再写</button></div></div>');
  OR.run=false; }

/* ============ 模块十一：小小书评家 ============ */
var BK=null;
function renderReviewHome(){
  BK=null;
  show(topbar('📖 小小书评家','⭐ '+prog.stars)
    +'<div class="tip">读完一本书，用 7 个格子告诉别人它值不值得读。最厉害的是最后一格——<b>抄下书中你最爱的英文句子</b>。</div>'
    +'<div class="panel"><button class="btn big" data-act="bk-start">📖 开始写书评</button></div>'
    +'<div class="panel"><div class="gl">写好的书评会收进作品集，以后挑书给同学就靠它。</div></div>'); }
function startBookReview(){
  BK={i:0,f:{},run:true};
  renderReviewStep(); }
function renderReviewStep(){
  if(BK.i>=BOOKR.fields.length) return renderReviewPreview();
  var fd=BOOKR.fields[BK.i];
  var body='';
  if(fd.type==='stars'){
    var s='';
    for(var n=1;n<=5;n++) s+='<button class="starbtn '+((BK.f.stars||0)>=n?'on':'')+'" data-act="bk-star" data-n="'+n+'">⭐</button>';
    body='<div class="starow">'+s+'</div>';
  } else if(fd.type==='choice'){
    var ch='';
    for(var c=0;c<fd.opts.length;c++) ch+='<button class="chip '+(BK.f.rec===fd.opts[c]?'on':'')+'" style="font-size:16px" data-act="bk-opt" data-t="'+esc(fd.opts[c])+'">'+esc(fd.opts[c])+'</button>';
    body='<div class="chips" style="justify-content:center">'+ch+'</div>';
  } else {
    body='<input type="text" id="bk-in" class="en" style="width:100%;border:2px solid #eadfc8;border-radius:12px;padding:12px;font-size:18px;background:#fffdf6" placeholder="'+esc(fd.ph||fd.hint||'')+'" value="'+esc(BK.f[fd.key]||'')+'">';
  }
  show(topbar('📖 小小书评家','第 '+(BK.i+1)+'/'+BOOKR.fields.length+' 格')
    +'<div class="dots">'+dotsHtml(BOOKR.fields.length,BK.i)+'</div>'
    +'<div class="panel"><h3>'+fd.k+'</h3>'
    +(fd.hint?'<div class="gl">'+esc(fd.hint)+'</div>':'')
    +'<div style="margin-top:10px">'+body+'</div>'
    +'<div class="btnrow"><button class="btn big" data-act="bk-next">'+(BK.i===BOOKR.fields.length-1?'看我的书评':'下一格')+' ›</button></div></div>'); }
function bkNext(){
  var fd=BOOKR.fields[BK.i];
  if(fd.type==='text'){ var el=$('#bk-in'); if(el) BK.f[fd.key]=el.value.trim(); }
  if(fd.type==='text'&&!BK.f[fd.key]){ alert('这一格还没写呢'); return; }
  if(fd.type==='stars'&&!BK.f.stars){ alert('点几颗星给它打个分吧'); return; }
  if(fd.type==='choice'&&!BK.f.rec){ alert('选一个推荐语吧'); return; }
  BK.i++;
  renderReviewStep(); }
function renderReviewPreview(){
  var f=BK.f;
  var rows=[
    ['📖 书名',f.title],['⭐ 星级',new Array((f.stars||0)+1).join('⭐')],
    ['🙋 里面有谁',f.chars],['📍 在哪里',f.setting],
    ['💗 最爱的部分',f.fav],['✍️ 摘抄','“'+(f.quote||'')+'”'],['📣 推荐',f.rec]
  ];
  var els='';
  for(var r=0;r<rows.length;r++) if(rows[r][1])
    els+='<div class="readsent done"><div class="txt"><b style="font-size:13px;color:#9a8a70">'+rows[r][0]+'</b><br>'+(rows[r][0]==='✍️ 摘抄'?'<span class="en" style="font-size:17px">'+esc(rows[r][1])+'</span>':esc(rows[r][1]))+'</div></div>';
  var sents=[];
  for(var s2=0;s2<rows.length;s2++) if(rows[s2][1]&&rows[s2][0]!=='⭐ 星级') sents.push(rows[s2][0].slice(2)+' '+rows[s2][1]);
  BK.sents=sents;
  show(topbar('📖 我的书评','预览')
    +'<div class="panel">'+els
    +'<div class="btnrow"><button class="btn green big" data-act="bk-save">🏆 收进作品集</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="bk-start">✏️ 重写一遍</button></div></div>'); }
function bkSave(){
  if(!BK.sents) return;
  var first=!(hasWork('book'));
  prog.works.unshift({id:'w'+Date.now(),type:'book',title:(BK.f.title||'一本书')+' · 我的书评',date:todayStr(),sents:BK.sents,f:BK.f});
  markToday(); addStars(3); save();
  show(topbar('🏆 收进作品集','')
    +'<div class="panel result"><div class="stars">📖</div>'
    +'<div class="r1">'+(first?'Book Worm 达成！':'又读完一本书！')+'</div>'
    +'<div class="gl">会评价书的孩子，会越来越会挑书。</div>'
    +'<div class="btnrow"><button class="btn big" data-act="nav" data-k="works">👀 去作品集看看</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="bk-start">📖 再写一本</button></div></div>');
  BK.run=false; }

/* ============ 模块十二：双结局故事 ============ */
var BR=null;
function renderBranchHome(){
  BR=null;
  var cards='';
  for(var i=0;i<BRANCH.openings.length;i++){ var op=BRANCH.openings[i];
    cards+='<button class="scenebox" style="margin-bottom:12px;padding:14px" data-act="br-open" data-id="'+op.id+'">'
      +'<div style="font-size:44px">'+op.emoji+'</div>'
      +'<div class="en" style="font-size:15px;margin-top:4px">'+esc(op.start)+'</div>'
      +'<div class="gl" style="text-align:right;margin-top:4px">写两个结局 ›</div></button>'; }
  show(topbar('🔀 双结局故事','⭐ '+prog.stars)
    +'<div class="tip">故事写到岔口，<b>写两个不同的结局</b>。收进作品集后，家人来读——他们选哪个，哪个就会亮起来！</div>'
    +cards
    +'<div class="panel"><div class="gl">你不再只是写故事的人，你还是<b>出题的人</b>。</div></div>'); }
function startBranch(id){
  var op=null;
  for(var i=0;i<BRANCH.openings.length;i++) if(BRANCH.openings[i].id===id) op=BRANCH.openings[i];
  if(!op) return;
  BR={op:op,step:1,opening:'',fork:'',a:'',b:'',run:true};
  renderBranchStep(); }
function renderBranchStep(){
  var s=BR.op;
  if(BR.step===1){
    show(topbar('🔀 双结局故事','第 1/4 步 · 开头')
      +'<div class="panel"><div class="emoji-scene" style="font-size:56px;padding:4px 0">'+s.emoji+'</div>'
      +'<div class="gl" style="text-align:center">故事从这里开始（可以改，也可以就用它）</div>'
      +'<textarea id="br-text" class="en" style="min-height:80px">'+esc(BR.opening||s.start)+'</textarea>'
      +'<div class="btnrow"><button class="btn big" data-act="br-next">到岔口 ›</button></div></div>'); }
  else if(BR.step===2){
    show(topbar('🔀 双结局故事','第 2/4 步 · 岔口')
      +'<div class="panel"><div class="punct-text en" style="text-align:center">'+esc(BR.opening)+'</div>'
      +'<div class="gl" style="text-align:center;margin-top:6px">糟糕/有趣的时刻到了！岔口可以改</div>'
      +'<textarea id="br-text" class="en" style="min-height:70px">'+esc(BR.fork||s.fork)+'</textarea>'
      +'<div class="btnrow"><button class="btn big" data-act="br-next">写结局 A ›</button></div></div>'); }
  else if(BR.step===3){
    show(topbar('🔀 双结局故事','第 3/4 步 · 结局 A')
      +'<div class="panel"><div class="punct-text en" style="text-align:center;font-size:15px">'+esc(BR.opening)+' <b>'+esc(BR.fork)+'</b></div>'
      +'<div class="gl" style="text-align:center;margin-top:6px">如果一切顺利……结局 A 怎么收尾？</div>'
      +'<textarea id="br-text" class="en" style="min-height:90px" placeholder="'+esc(s.a)+'">'+esc(BR.a)+'</textarea>'
      +'<div class="btnrow"><button class="btn big" data-act="br-next">写结局 B ›</button></div></div>'); }
  else if(BR.step===4){
    show(topbar('🔀 双结局故事','第 4/4 步 · 结局 B')
      +'<div class="panel"><div class="punct-text en" style="text-align:center;font-size:15px">'+esc(BR.opening)+' <b>'+esc(BR.fork)+'</b></div>'
      +'<div class="gl" style="text-align:center;margin-top:6px">如果换个方向……结局 B 呢？（和 A 不一样才好玩）</div>'
      +'<textarea id="br-text" class="en" style="min-height:90px" placeholder="'+esc(s.b)+'">'+esc(BR.b)+'</textarea>'
      +'<div class="btnrow"><button class="btn big" data-act="br-next">预览我的双结局 ›</button></div></div>'); }
  else{
    show(topbar('🔀 双结局故事','预览')
      +'<div class="panel"><div class="punct-text en">'+esc(BR.opening)+'</div>'
      +'<div class="punct-text en" style="margin-top:8px"><b>🔀 '+esc(BR.fork)+'</b></div>'
      +'<div class="btnrow"><button class="btn blue big" data-act="br-tgl" data-e="a">🔮 结局 A：'+esc(BR.a.slice(0,18))+'…</button>'
      +'<button class="btn big" data-act="br-tgl" data-e="b">🌟 结局 B：'+esc(BR.b.slice(0,18))+'…</button></div>'
      +(BR.show==='a'?'<div class="punct-text en" style="border-color:#8fb8f0">🔮 '+esc(BR.a)+'</div>':'')
      +(BR.show==='b'?'<div class="punct-text en" style="border-color:#f5b569">🌟 '+esc(BR.b)+'</div>':'')
      +'<div class="btnrow"><button class="btn green big" data-act="br-save">🏆 收进作品集，让家人选</button></div></div>'); } }
function branchNext(){
  var ta=$('#br-text');
  var v=(ta&&ta.value||'').trim();
  if(!v){ alert('先写一点再走下一步呀'); return; }
  if(BR.step===1) BR.opening=v;
  else if(BR.step===2) BR.fork=v;
  else if(BR.step===3) BR.a=v;
  else if(BR.step===4) BR.b=v;
  BR.step++;
  renderBranchStep(); }
function branchSave(){
  if(!BR.a||!BR.b) return;
  var first=!(hasWork('branch'));
  prog.works.unshift({id:'w'+Date.now(),type:'branch',title:'双结局故事 · '+BR.op.emoji,date:todayStr(),
    sents:[BR.opening,BR.fork],f:{fork:BR.fork,a:BR.a,b:BR.b}});
  markToday(); addStars(3); save();
  show(topbar('🏆 收进作品集','')
    +'<div class="panel result"><div class="stars">🔀</div>'
    +'<div class="r1">'+(first?'Story Twins 达成！':'又一个岔口故事！')+'</div>'
    +'<div class="gl">作品集里，家人点 🔮 或 🌟 就能选他们喜欢的结局。</div>'
    +'<div class="btnrow"><button class="btn big" data-act="nav" data-k="works">👀 去作品集看看</button></div>'
    +'<div class="btnrow"><button class="btn ghost big" data-act="br-again">🔀 再写一个岔口</button></div></div>'
    +parentCard('今晚的故事会',['让孩子把开头和岔口读给家人听，然后问：「你选 A 还是 B？」',
      '家人选完再亮出那个结局，读完可以问「另一个结局你想改吗？」',
      '孩子是出题人——让TA享受这个权力']));
  BR.run=false; }

/* ============ 全局事件 ============ */
function init(){ app=$('#app'); renderHome(); }
document.addEventListener('click',function(e){
  var el=e.target.closest?e.target.closest('[data-act]'):null;
  if(!el) return;
  var act=el.getAttribute('data-act');
  var k=el.getAttribute('data-k'), i=el.getAttribute('data-i'), oi=el.getAttribute('data-oi');
  var c=el.getAttribute('data-c'), t=el.getAttribute('data-t'), id=el.getAttribute('data-id');
  switch(act){
    /* 导航 */
    case 'nav': nav(k); break;
    case 'back': back(); break;
    case 'home': home(); break;
    /* 句子工厂 */
    case 'fa-lv': FA=null; startFactory(parseInt(el.getAttribute('data-lv'),10)); break;
    case 'fa-sc': prog.factory.scaf=parseInt(el.getAttribute('data-s'),10); save(); renderFactoryIntro(); break;
    case 'fa-resume': resumeFactory(); break;
    case 'fa-undo': facUndo(); break;
    case 'fa-redo': facRedo(); break;
    case 'fa-blk': if(FA) facBlk(parseInt(el.getAttribute('data-bi'),10)); break;
    case 'fa-audio': if(FA&&FA.list[FA.i]) playText(FA.list[FA.i].sent); break;
    case 'fa-next': if(FA){ FA.i++; nextFacQ(); } break;
    /* 警察 */
    case 'cp-start': CP={i:0,right:0,run:true,bad:-1}; prog.police.run={i:0,right:0}; save(); renderPoliceQ(); break;
    case 'cp-resume': resumePolice(); break;
    case 'cp-audio': (function(){ if(!CP) return; var q=POL.q[CP.i];
      if(q.type==='judge') playText(q.a==='sent'?dotText(q.text):q.text);
      else if(q.type==='punct') playText(punctText(q)); })(); break;
    case 'cp-j': if(CP) cpJudge(k); break;
    case 'cp-w': if(CP) cpWord(i); break;
    case 'cp-p': if(CP) cpPunct(k); break;
    case 'cp-next': if(CP){ CP.i++;
      if(CP.i>=POL.q.length) renderPoliceEnd(); else renderPoliceQ(); } break;
    /* 高频词 */
    case 'sw-grade': SWL.grade=el.getAttribute('data-g'); SW=null; renderSightHome(); break;
    case 'sw-play': playWordAudio(el.getAttribute('data-w')||''); break;
    case 'sw-learn': startSightLearn(); break;
    case 'sw-review': startSightReview(); break;
    case 'sw-audio': if(SW) playWordAudio(SW.list[SW.i].w); break;
    case 'sw-sent': if(SW) playText(SW.list[SW.i].s); break;
    case 'sw-spell': if(SW) sightSpell(); break;
    case 'sw-tile': if(SW) swTile(t); break;
    case 'sw-next': if(SW) swNext(); break;
    case 'sw-back': SW=null; renderSightHome(); break;
    /* 今日一句 */
    case 'dl-cloze': dlClozeStart(parseInt(i,10)); break;
    case 'dl-ctile': if(DLC) dlClozeTile(t); break;
    case 'dl-caudio': if(DLC){ var rr=prog.sentences[DLC.idx]; if(rr) playText(rr.text); } break;
    case 'dl-cdone': if(DLC){ var ri=DLC.idx; DLC=null; dlReview(ri); } break;
    case 'dl-hint': (function(){ var h=el.getAttribute('data-t');
      if(DL.step===1){
        var ta=$('#dl-text');
        DL.text=(ta&&ta.value||'').replace(/\s+$/,'');
        DL.text=(DL.text?DL.text+' ':'')+h+' ';
      }
      DL.hint=(DL.hint===h?'':h);
      if(DL.hint) playText(DL.p.start+DL.hint);
      renderDaily(); })(); break;
    case 'dl-shadow': (function(){
      if(DL.t1){ clearTimeout(DL.t1); DL.t1=null; }
      DL.shadowOn=true; renderDaily();
      playText(DL.hint?DL.p.start+DL.hint:DL.p.start);
      DL.t1=setTimeout(function(){ DL.shadowOn=false; if(DL&&DL.step===0) renderDaily(); },2600); })(); break;
    case 'dl-said': DL.step=1; renderDaily(); break;
    case 'dl-rec': dlRec(); break;
    case 'dl-mine': stopAudio(); playMine(); break;
    case 'dl-vault': (function(){
      var ta=$('#dl-text');
      if(ta) DL.text=(ta.value||'').trim();
      nav('vault'); })(); break;
    case 'dl-w': (function(){
      var ta=$('#dl-text');
      DL.text=(ta&&ta.value||'').trim();
      if(!DL.text){ alert('先写一句呀，不会的词用字母拼一拼'); return; }
      DL.step=2; renderDaily(); })(); break;
    case 'dl-check': DL.checks[parseInt(i,10)]=!DL.checks[parseInt(i,10)]; renderDaily(); break;
    case 'dl-done': dlDone(); break;
    case 'dl-new': newDL(); renderDaily(); break;
    case 'dl-rev': dlReview(parseInt(i,10)); break;
    /* 流水线 */
    case 'pp-scene': (function(){
      for(var si=0;si<PIPE.scenes.length;si++) if(PIPE.scenes[si].id===id) WP.scene=PIPE.scenes[si];
      if(!WP.scene) return;
      WP.pic=null; WP.step=1; WP.ans={}; WP.cards=[]; WP.read={}; WP.said=false;
      renderPipeStep(); })(); break;
    case 'pp-chip': WP.ans[el.getAttribute('data-r')]=t; renderPipeStep(); break;
    case 'pp-cause': (function(){ var ci=$('#pp-cause'); if(ci) ci.value=t; })(); break;
    case 'pp-think': (function(){ var ti=$('#pp-think'); if(ti) ti.value=t; })(); break;
    case 'pp-say': (function(){ var si2=$('#pp-say'); if(si2) si2.value=t; })(); break;
    case 'pp-next': pipeNext(); break;
    case 'pp-prev': if(WP.step>1){ WP.step--; renderPipeStep(); } break;
    case 'pp-timer': pipeTimer(); break;
    case 'pp-said': if(WP.timerId){ clearInterval(WP.timerId); WP.timerId=null; } WP.step=5; renderPipeStep(); break;
    case 'pp-ins': (function(){
      var ta=$('#pp-c'+WP.focus);
      if(ta){ ta.value=(ta.value.replace(/\s+$/,'')+' '+t+' ').replace(/^\s+/,''); WP.cards[WP.focus].text=ta.value; }
      if(el.getAttribute('data-vu')&&t) prog.vaultUsed[t]=1;
      save(); })(); break;
    case 'pp-read': (function(){
      var idx=parseInt(i,10);
      var sents=collectSents();
      if(sents[idx]) speakEN(sents[idx]);
      WP.read[idx]=!WP.read[idx];
      renderPipeStep(); })(); break;
    case 'pp-fin': pipeFin(); break;
    case 'pp-again': WP.scene=null; WP.pic=null; WP.step=1; renderPipeHome(); break;
    /* 保险箱 */
    case 'v-find': (function(){ var v=$('#vq'); if(v) VT.q=v.value; vaultFind(); })(); break;
    case 'v-key': VT.q=(VT.q+el.getAttribute('data-l')).slice(0,16); VT.res=null; renderVault(); break;
    case 'v-back': VT.q=VT.q.slice(0,-1); VT.res=null; renderVault(); break;
    case 'v-card': (function(){ var wq=el.getAttribute('data-w');
      var e2=vaultEntry(wq);
      if(!e2){ var ph=vaultPhrase(wq); if(ph) e2={w:ph.w,ph:1,s:ph.s}; }
      if(e2) vaultDetail(e2); })(); break;
    case 'v-bd': (function(){ var u=el.getAttribute('data-u');
      var wi=el.getAttribute('data-w'), ui=el.getAttribute('data-i');
      var ids=null;
      if(wi!=null&&ui!=null&&VAULT.g2pWords&&VAULT.g2pWords[wi]&&VAULT.g2pWords[wi][parseInt(ui,10)]){
        ids=VAULT.g2pWords[wi][parseInt(ui,10)]; }
      if(!ids) ids=(VAULT.g2p&&VAULT.g2p[u])||[];
      playPhonemes(ids); })(); break;
    case 'v-word': playText(el.getAttribute('data-w')||''); break;
    case 'v-sent': playText(el.getAttribute('data-s')||''); break;
    case 'v-add': vaultAdd(el.getAttribute('data-w')); break;
    case 'v-play': playText(el.getAttribute('data-w')||''); break;
    case 'v-del': vaultDelLast(); break;
    case 'v-back-list': VT.res=null; renderVault(); break;
    /* 句子变变变 */
    case 'ex-start': startExpand(); break;
    case 'ex-dice': if(EX) expandDice(); break;
    case 'ex-pick': if(EX) expandPick(t); break;
    case 'ex-audio': if(EX) speakEN(expandSent(EX.list[EX.i],EX.ch)); break;
    case 'ex-next': if(EX){ EX.i++; EX.ch={}; EX.catN=0; EX.order=null; EX.phase='dice'; renderExpandPlay(); } break;
    /* 故事接龙 */
    case 'cn-start': startConnect(); break;
    case 'cn-line': (function(){ if(!CNX) return; var st=CONNECT.stories[CNX.i];
      var li=parseInt(el.getAttribute('data-l'),10);
      if(st&&st.lines[li]) playText(st.lines[li]); })(); break;
    case 'cn-opt': if(CNX) cnOpt(t); break;
    case 'cn-audio': (function(){ if(!CNX) return; var st=CONNECT.stories[CNX.i];
      playText(st.q.pre+' '+st.q.a+' '+st.q.post); })(); break;
    case 'cn-next': if(CNX){ CNX.i++; renderConnectQ(); } break;
    /* OREO */
    case 'or-topic': startOreo(id); break;
    case 'or-chip': (function(){ var h=el.getAttribute('data-t');
      playText(h);
      var ta=$('#or-text');
      if(ta){ var fr=OREO.cards[OR.step].frame;
        ta.value=fr+h+' '; } })(); break;
    case 'or-next': oreoNext(); break;
    case 'or-read': if(OR) speakEN(oreoLines().join(' ')); break;
    case 'or-save': oreoSave(); break;
    case 'or-again': OR=null; renderOreoHome(); break;
    /* 书评 */
    case 'bk-start': startBookReview(); break;
    case 'bk-star': if(BK){ BK.f.stars=parseInt(el.getAttribute('data-n'),10); renderReviewStep(); } break;
    case 'bk-opt': if(BK){ BK.f.rec=t; playText(t); renderReviewStep(); } break;
    case 'bk-next': if(BK) bkNext(); break;
    case 'bk-save': if(BK) bkSave(); break;
    /* 双结局 */
    case 'br-open': startBranch(id); break;
    case 'br-next': if(BR) branchNext(); break;
    case 'br-tgl': if(BR){ BR.show=(BR.show===el.getAttribute('data-e'))?null:el.getAttribute('data-e'); renderBranchStep(); } break;
    case 'br-save': if(BR) branchSave(); break;
    case 'br-again': BR=null; renderBranchHome(); break;
    /* 作品集 */
    case 'wk-open': (function(){ var w=prog.works[parseInt(i,10)]; if(w){ WKO[w.id]=!WKO[w.id]; renderWorks(); } })(); break;
    case 'wk-pick': (function(){ var w=prog.works[parseInt(i,10)];
      if(w&&w.f){ var e=el.getAttribute('data-e');
        WKOP[w.id]=(WKOP[w.id]===e)?null:e; renderWorks(); } })(); break;
    case 'wk-read': (function(){ var w=prog.works[parseInt(i,10)];
      if(w&&w.sents){ stopAudio();
        if(w.type==='branch'&&w.f){
          speakEN(w.sents[0]+' '+w.f.fork+' '+(WKOP[w.id]==='b'?w.f.b:w.f.a)); }
        else speakEN(w.sents.join(' ')); } })(); break;
    case 'wk-del': (function(){ var idx2=parseInt(i,10);
      if(confirm('确定删除这篇作品吗？')){ prog.works.splice(idx2,1); save(); renderWorks(); } })(); break;
  }});
document.addEventListener('focusin',function(e){
  var t=e.target;
  if(t&&t.id&&/^pp-c\d+$/.test(t.id)){ WP.focus=parseInt(t.id.slice(4),10); }});

/* 今日一句录音（REC 影子跟读降级同款） */
function dlRec(){
  if(!REC.ok) return;
  if(REC.active){ if(REC.mr&&REC.mr.state!=='inactive') REC.mr.stop(); return; }
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
    REC.chunks=[]; REC.blob=null;
    REC.mr=new MediaRecorder(stream);
    REC.mr.ondataavailable=function(ev){ if(ev.data&&ev.data.size) REC.chunks.push(ev.data); };
    REC.mr.onstop=function(){
      REC.blob=new Blob(REC.chunks,{type:REC.mr.mimeType||'audio/webm'});
      REC.active=false;
      try{ stream.getTracks().forEach(function(tr){tr.stop();}); }catch(e2){}
      renderDaily(); };
    REC.mr.start(); REC.active=true;
    setTimeout(function(){ if(REC.active&&REC.mr&&REC.mr.state!=='inactive') REC.mr.stop(); },6000);
    renderDaily();
  }).catch(function(){ REC.ok=false; renderDaily(); }); }
function playMine(){ if(REC.blob){ try{ var ma=new Audio(URL.createObjectURL(REC.blob));
  var pr=ma.play(); if(pr&&pr.catch) pr.catch(function(){}); }catch(e){} } }

/* 测试钩子（不影响线上） */
try{ window.__T={
  get prog(){return prog;}, get FA(){return FA;}, get CP(){return CP;},
  get SW(){return SW;}, get DL(){return DL;}, get WP(){return WP;}, get VT(){return VT;},
  get EX(){return EX;}, get CNX(){return CNX;}, get OR(){return OR;}, get BK(){return BK;},
  get BR(){return BR;}, get DLC(){return DLC;},
  get SOUNDOVR(){return SOUNDOVR;} }; }catch(e){}

init();
})();
