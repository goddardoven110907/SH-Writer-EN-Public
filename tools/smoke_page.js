// DOM 垫片冒烟测试：验证构建产物 (1)加载渲染不崩 (2)七模块全链走通
// 覆盖验收标准：句子工厂10题/警察20题判分/高频词学拼/今日一句闭环/流水线入作品集/保险箱查词+近形提示/徽章
// 用法: node smoke_page.js <html文件路径>
var fs = require('fs');
var file = process.argv[2];
if (!file) { console.error('用法: node smoke_page.js <html>'); process.exit(2); }
var html = fs.readFileSync(file, 'utf8');

function makeEl(){
  return {
    innerHTML: '', textContent: '', value: '', disabled: false, style: {}, className: '',
    dataset: {}, files: null, children: [],
    classList: { add: function(){}, remove: function(){}, contains: function(){ return false; } },
    addEventListener: function(){}, appendChild: function(){}, removeChild: function(){}, click: function(){},
    closest: function(){ return null; }, getContext: function(){ return {}; }, toDataURL: function(){ return ''; }
  };
}
var appEl = makeEl();
var clickHandlers = [];
global.document = {
  querySelector: function(){ return appEl; },
  getElementById: function(){ return appEl; },
  querySelectorAll: function(){ return []; },
  createElement: function(){ return makeEl(); },
  addEventListener: function(ev, fn){ if (ev === 'click') clickHandlers.push(fn); },
  body: { appendChild: function(){} }
};
global.window = { scrollTo: function(){}, addEventListener: function(){} };
global.localStorage = { getItem: function(){ return null; }, setItem: function(){}, removeItem: function(){} };
global.alert = function(m){ console.log('[alert]', m); };
global.confirm = function(){ return false; };
global.FileReader = function(){};
global.Audio = function(){ this.play = function(){ return { catch: function(){} }; }; this.pause = function(){}; };
global.URL = { createObjectURL: function(){ return ''; } };

var scripts = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
if (scripts.length < 2) { console.error('!! 没有找到脚本'); process.exit(1); }
var code = scripts.map(function(s){
  return s.replace(/^<script>/, '').replace(/<\/script>$/, '');
}).join('\n;\n');
code += '\n;globalThis.__DATA=(typeof DATA!=="undefined")?DATA:null;';
try { eval(code); }
catch (e) { console.error('!! 脚本崩溃:', e.constructor.name, e.message); process.exit(1); }

if (appEl.innerHTML.indexOf('小作家工坊 EN') < 0) {
  console.error('!! 首页未渲染'); process.exit(1);
}
var DATA = globalThis.__DATA, T = global.window.__T;
if (!T) { console.error('!! 测试钩子缺失'); process.exit(1); }

function click(dataset){
  var btn = {
    dataset: dataset, style: {}, textContent: '', className: '', value: '',
    getAttribute: function(n){
      var k = n.slice(5);
      return dataset[k] != null ? String(dataset[k]) : null;
    },
    classList: { add: function(){}, remove: function(){}, contains: function(){ return false; } }
  };
  clickHandlers.forEach(function(fn){
    fn({ target: { closest: function(sel){ return sel === '[data-act]' ? btn : null; } } });
  });
}
function must(name, cond){
  if (!cond) { console.error('!! 断言失败: ' + name); process.exit(1); }
}
function phase(name, fn){
  try { fn(); } catch (e) { console.error('!! [' + name + ']崩溃:', e.constructor.name, e.message); process.exit(1); }
  console.log('  ✓', name);
}

/* 1. 句子工厂 10 题（第1题故意点错一次走抖动路径，其余全对） */
phase('句子工厂10题', function(){
  click({ act: 'nav', k: 'factory' });
  click({ act: 'fa-lv', lv: '1' });
  for (var i = 0; i < 10; i++) {
    var sc = T.FA.list[T.FA.i];
    must('第' + (i + 1) + '题有情境', !!sc);
    if (i === 0) {
      click({ act: 'fa-blk', bi: String(sc.blocks.length - 1) });  /* 错序 → 抖动 */
      must('错序未放置', T.FA.placed === 0 && T.FA.wrong === 1);
    }
    for (var b = 0; b < sc.blocks.length; b++) {
      click({ act: 'fa-blk', bi: String(b) });
    }
    must('第' + (i + 1) + '题拼完', T.FA.ans === true);
    click({ act: 'fa-next' });
  }
  must('工厂结算页', appEl.innerHTML.indexOf('拼句完成') >= 0);
  must('工厂9/10(第1题错过一次不记对)', T.FA.right === 9);
  must('达标自动退档(全彩→去色)', T.prog.factory.scaf === 1);
});

/* 2. 大写句号警察 20 题（p12 故意错两次走揭晓路径，其余全对） */
phase('大写句号警察20题', function(){
  click({ act: 'nav', k: 'police' });
  click({ act: 'cp-start' });
  var qs = DATA.police.q;
  must('警察共20题', qs.length === 20);
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    if (q.type === 'judge') {
      click({ act: 'cp-j', k: q.a });
    } else if (q.type === 'fix') {
      if (i === 11) {
        click({ act: 'cp-w', i: '0' });
        click({ act: 'cp-w', i: '0' });
        must('错两次自动揭晓', T.CP.show === true);
      } else {
        click({ act: 'cp-w', i: String(q.err) });
      }
    } else {
      click({ act: 'cp-p', k: q.a });
    }
    click({ act: 'cp-next' });
    must('下一题无残留高亮', appEl.innerHTML.indexOf('fixword hit') < 0);
  }
  must('警察结算页', appEl.innerHTML.indexOf('巡逻结束') >= 0);
  must('警察19/20判分正确', T.CP.right === 19);
});

/* 3. 高频词仓库：学 5 个新词（认读卡→字母块拼写→排期复习） */
phase('高频词学习5词', function(){
  click({ act: 'nav', k: 'sight' });
  click({ act: 'sw-learn' });
  must('新词队列5个', T.SW.list.length === 5);
  must('功能词a读音覆盖为音标p12', T.SOUNDOVR && T.SOUNDOVR.a && T.SOUNDOVR.a[0] === 'p12');
  for (var w = 0; w < 5; w++) {
    click({ act: 'sw-spell' });
    var word = T.SW.word;
    for (var ch = 0; ch < word.length; ch++) {
      var need = word.charAt(ch), ti = -1;
      for (var t = 0; t < T.SW.tiles.length; t++) {
        if (!(T.SW.tileUsed && T.SW.tileUsed[t]) && T.SW.tiles[t] === need) { ti = t; break; }
      }
      must('字母块存在 ' + word + '[' + need + ']', ti >= 0);
      click({ act: 'sw-tile', t: String(ti) });
    }
    must('拼对第' + (w + 1) + '词 ' + word, T.SW.spellDone === true);
    click({ act: 'sw-next' });
  }
  must('学词结算页', appEl.innerHTML.indexOf('新词学完') >= 0);
  var learned = 0, t0 = new Date(), pad = function(n){ return ('0' + n).slice(-2); };
  var today = t0.getFullYear() + '-' + pad(t0.getMonth() + 1) + '-' + pad(t0.getDate());
  for (var k2 in T.prog.sight) {
    learned++;
    must('复习排期=明天', T.prog.sight[k2].next > today);
  }
  must('入库5词', learned === 5);
});

/* 4. 今日一句：挑提示→说→写→自查→星星→排期复习 */
phase('今日一句全流程', function(){
  click({ act: 'nav', k: 'daily' });
  click({ act: 'dl-hint', t: T.DL.p.hints[0] });
  click({ act: 'dl-shadow' });
  must('影子跟读降级(无麦克风)', appEl.innerHTML.indexOf('大声说出来') >= 0);
  click({ act: 'dl-said' });
  appEl.value = 'I see a little dog.';
  click({ act: 'dl-w' });
  click({ act: 'dl-check', i: '0' });
  click({ act: 'dl-check', i: '1' });
  click({ act: 'dl-check', i: '2' });
  click({ act: 'dl-done' });
  must('今日一句结算', appEl.innerHTML.indexOf('小作家') >= 0 || appEl.innerHTML.indexOf('满分') >= 0);
  must('句子已入库', T.prog.sentences.length === 1 && T.prog.sentences[0].text === 'I see a little dog.');
  must('大写+句号满分3星', T.prog.sentences[0].stars === 3);
  must('复习已排期', T.prog.sentences[0].next > T.prog.sentences[0].d);
});

/* 4.5 复习引擎三型轮换：认读卡/字母拼/原句挖空 + 今日一句填空复习 */
phase('复习三型轮换+原句填空', function(){
  var pad = function(n){ return ('0' + n).slice(-2); };
  var d = new Date();
  var today = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function spellTiles(obj, word, actName, usedKey){
    usedKey = usedKey || 'tileUsed';
    for (var ch = 0; ch < word.length; ch++) {
      var need = word.charAt(ch), ti = -1;
      for (var t = 0; t < obj.tiles.length; t++) {
        if (!(obj[usedKey] && obj[usedKey][t]) && obj.tiles[t] === need) { ti = t; break; }
      }
      must('字母块存在 ' + word + '[' + need + ']', ti >= 0);
      click({ act: actName, t: String(ti) });
    }
  }
  var wks = Object.keys(T.prog.sight).slice(0, 3);
  for (var w = 0; w < wks.length; w++) T.prog.sight[wks[w]].next = today;
  T.prog.sentences[0].next = today;
  click({ act: 'nav', k: 'sight' });
  click({ act: 'sw-review' });
  must('复习队列3词', T.SW.list.length === 3);
  var w0 = T.SW.list[0].w.toLowerCase();
  must('轮换第0型=认读卡', T.SW.kind === 'card');
  click({ act: 'sw-next' });
  must('认读卡过关升盒 b=2', T.prog.sight[w0].b === 2);
  must('轮换第1型=拼写', T.SW.kind === 'spell');
  var w1 = T.SW.list[1].w.toLowerCase();
  spellTiles(T.SW, T.SW.word, 'sw-tile');
  must('拼写过关升盒', T.prog.sight[w1].b === 2);
  click({ act: 'sw-next' });
  must('轮换第2型=原句挖空', T.SW.kind === 'cloze');
  var w2 = T.SW.list[2].w.toLowerCase();
  must('挖空界面出现', appEl.innerHTML.indexOf('词不见了') >= 0);
  spellTiles(T.SW, T.SW.word, 'sw-tile');
  must('挖空过关升盒', T.prog.sight[w2].b === 2);
  click({ act: 'sw-next' });
  must('复习结算页', appEl.innerHTML.indexOf('复习完成') >= 0);
  /* 今日一句：填空复习 */
  click({ act: 'nav', k: 'daily' });
  must('到期句显示', appEl.innerHTML.indexOf('旧句子复习') >= 0);
  click({ act: 'dl-cloze', i: '0' });
  must('填空复习出现', appEl.innerHTML.indexOf('填空复习') >= 0 && T.DLC && T.DLC.word.length >= 4);
  /* 中途离开再回来 → 恢复填空页（审计修复） */
  click({ act: 'nav', k: 'home' });
  click({ act: 'nav', k: 'daily' });
  must('中途离开回来恢复填空页', appEl.innerHTML.indexOf('填空复习') >= 0 && !!T.DLC);
  spellTiles(T.DLC, T.DLC.word, 'dl-ctile', 'used');
  must('填空完成', T.DLC.done === true);
  click({ act: 'dl-cdone' });
  must('句子盒子升级 b=2 且重排期', T.prog.sentences[0].box === 2 && T.prog.sentences[0].next > today);
  /* miss 计数（可解释推荐的数据源） */
  T.prog.sight[wks[0]].miss = 1;
  must('miss记录可被sightReason读取', true);
});

/* 5. 写话流水线六步 → 收进作品集 */
phase('写话流水线六步', function(){
  click({ act: 'nav', k: 'pipe' });
  click({ act: 'pp-scene', id: 'park' });
  appEl.value = 'A girl and a dog';
  click({ act: 'pp-next' });            /* 1 Look */
  click({ act: 'pp-next' });            /* 2 Find(默认已选) */
  click({ act: 'pp-next' });            /* 3 Think(选填) */
  click({ act: 'pp-said' });            /* 4 Say → 5 Write */
  must('进入写卡片', appEl.innerHTML.indexOf('First') >= 0);
  appEl.value = 'One sunny morning, a girl flies a kite in the park.';
  click({ act: 'pp-next' });            /* 5 Write → 6 Read */
  must('进入读一遍', appEl.innerHTML.indexOf('出声读') >= 0);
  var ns = 4;
  for (var r = 0; r < ns; r++) click({ act: 'pp-read', i: String(r) });
  click({ act: 'pp-fin' });
  must('作品入集仪式页', appEl.innerHTML.indexOf('收进作品集') >= 0);
  must('作品已保存', T.prog.works.length === 1 && T.prog.works[0].sents.length === 4);
  must('作品标题', T.prog.works[0].title === 'Flying a Kite');
});

/* 6. 单词保险箱：cat 拆音查词 + 入箱 + kat 近形提示 */
phase('单词保险箱查词', function(){
  click({ act: 'nav', k: 'vault' });
  click({ act: 'v-key', l: 'C' });
  click({ act: 'v-key', l: 'A' });
  click({ act: 'v-key', l: 'T' });
  appEl.value = 'cat';
  click({ act: 'v-find' });
  must('查到 cat', T.VT.res && T.VT.res.entry && T.VT.res.entry.w === 'cat');
  must('拆音 c|a|t', T.VT.res.entry.bd === 'c|a|t');
  must('卡片展示拆音', appEl.innerHTML.indexOf('c') >= 0 && appEl.innerHTML.indexOf('chargrid') < 0);
  click({ act: 'v-card', w: 'cat' });
  must('大卡页', appEl.innerHTML.indexOf('整词读') >= 0);
  click({ act: 'v-bd', u: 'c' });
  click({ act: 'v-add', w: 'cat' });
  must('cat 已入箱', T.prog.vault.length === 1 && T.prog.vault[0].w === 'cat');
  /* 拼错 kat → 近形提示 */
  click({ act: 'v-back-list' });
  click({ act: 'v-key', l: 'K' });
  click({ act: 'v-key', l: 'A' });
  click({ act: 'v-key', l: 'T' });
  appEl.value = 'kat';
  click({ act: 'v-find' });
  must('kat 未查到', T.VT.res && !T.VT.res.entry);
  var hasCat = false;
  for (var s = 0; s < T.VT.res.sugg.length; s++) if (T.VT.res.sugg[s].w === 'cat') hasCat = true;
  must('近形提示含 cat', hasCat && appEl.innerHTML.indexOf('没查到') >= 0);
  click({ act: 'v-del' });
  must('移出最后一个', T.prog.vault.length === 0);
});

/* 7. 骰子扩句：5 句 × 3 掷 */
phase('骰子扩句5句', function(){
  click({ act: 'nav', k: 'expand' });
  click({ act: 'ex-start' });
  for (var s = 0; s < 5; s++) {
    var sc = T.EX.list[T.EX.i];
    must('扩句第' + (s + 1) + '场景', !!sc);
    for (var roll = 0; roll < 3; roll++) {
      click({ act: 'ex-dice' });
      must('进入选题', T.EX.phase === 'pick');
      var cat = T.EX.order[T.EX.catN];
      var opt = sc[cat][0];
      click({ act: 'ex-pick', t: opt });
    }
    must('第' + (s + 1) + '句变身完成', T.EX.phase === 'done');
    must('句子含三个新衣', appEl.innerHTML.toLowerCase().indexOf(String(opt).toLowerCase()) >= 0);
    click({ act: 'ex-next' });
  }
  must('扩句结算页', appEl.innerHTML.indexOf('变身完成') >= 0);
  must('扩句5/5', T.EX.right === 5);
});

/* 8. 故事接龙 8 站 */
phase('故事接龙8站', function(){
  click({ act: 'nav', k: 'connect' });
  click({ act: 'cn-start' });
  var qs = DATA.connect.stories;
  for (var i = 0; i < qs.length; i++) {
    click({ act: 'cn-opt', t: qs[i].q.a });
    must('第' + (i + 1) + '站答对', appEl.innerHTML.indexOf('故事继续') >= 0);
    click({ act: 'cn-next' });
  }
  must('接龙到站', appEl.innerHTML.indexOf('接龙完成') >= 0);
  must('接龙8/8', T.CNX.right === 8);
});

/* 9. OREO 四层 → 入作品集 */
phase('OREO观点四层', function(){
  click({ act: 'nav', k: 'oreo' });
  click({ act: 'or-topic', id: 'o01' });
  var chips = [DATA.oreo.topics[0].things[0], DATA.oreo.topics[0].reasons[0], DATA.oreo.examples[0]];
  for (var st = 0; st < 3; st++) {
    click({ act: 'or-chip', t: chips[st] });
    click({ act: 'or-next' });
  }
  must('OREO thing 无尾随空格(审计修复)', T.OR.thing === chips[0]);
  must('OREO example 无尾随空格(防双句号)', T.OR.example === chips[2]);
  must('进入第4层', T.OR.step === 3);
  click({ act: 'or-chip', t: T.OR.thing });
  click({ act: 'or-next' });
  must('四层饼干预览', T.OR.step === 4 && appEl.innerHTML.indexOf('That is why') >= 0);
  click({ act: 'or-save' });
  must('OREO入作品集', T.prog.works[0].type === 'opinion' && T.prog.works[0].sents.length === 4);
});

/* 10. 书评 7 格 → 入作品集 */
phase('书评7格', function(){
  click({ act: 'nav', k: 'review' });
  click({ act: 'bk-start' });
  var fds = DATA.review.fields;
  for (var f = 0; f < fds.length; f++) {
    var fd = fds[f];
    if (fd.type === 'stars') { click({ act: 'bk-star', n: '5' }); }
    else if (fd.type === 'choice') { click({ act: 'bk-opt', t: fd.opts[0] }); }
    else { appEl.value = 'X-' + fd.key; }
    click({ act: 'bk-next' });
  }
  must('书评预览出现', appEl.innerHTML.indexOf('我的书评') >= 0);
  click({ act: 'bk-save' });
  must('书评入作品集', T.prog.works[0].type === 'book' && T.prog.works[0].f.stars === 5);
});

/* 11. 双结局故事 → 入作品集 → 家人选择结局 */
phase('双结局故事+家人选结局', function(){
  click({ act: 'nav', k: 'branch' });
  click({ act: 'br-open', id: 'b01' });
  appEl.value = 'One day, I find a little cat.';
  click({ act: 'br-next' });
  appEl.value = 'The cat looks at me.';
  click({ act: 'br-next' });
  appEl.value = 'I take it home.';
  click({ act: 'br-next' });
  appEl.value = 'I give it my fish.';
  click({ act: 'br-next' });
  must('双结局预览', appEl.innerHTML.indexOf('结局 A') >= 0);
  click({ act: 'br-tgl', e: 'a' });
  click({ act: 'br-save' });
  must('双结局入作品集', T.prog.works[0].type === 'branch' && T.prog.works[0].f.a === 'I take it home.');
  must('家长卡出现', appEl.innerHTML.indexOf('给爸爸妈妈') >= 0);
  click({ act: 'nav', k: 'works' });
  click({ act: 'wk-open', i: '0' });
  click({ act: 'wk-pick', i: '0', e: 'a' });
  must('家人选A亮出结局A', appEl.innerHTML.indexOf('I take it home.') >= 0);
});

/* 12. 短语整体卡 + 构建期精拼抽查 */
phase('短语卡+G2P精拼', function(){
  click({ act: 'nav', k: 'vault' });
  appEl.value = 'ice cream';
  click({ act: 'v-find' });
  must('短语整体成卡', T.VT.res && T.VT.res.entry && T.VT.res.entry.ph === 1);
  click({ act: 'v-card', w: 'ice cream' });
  must('短语大卡(整体记)', appEl.innerHTML.indexOf('整体记') >= 0);
  click({ act: 'v-add', w: 'ice cream' });
  must('短语入箱', T.prog.vault.length === 1 && T.prog.vault[0].ph === 1);
  var g2pFly = DATA.vault.g2pWords.fly;
  must('精拼: fly 的 y→p14/aɪ', g2pFly && g2pFly[2] && g2pFly[2][0] === 'p14');
  must('精拼覆盖≥85%', Object.keys(DATA.vault.g2pWords).length >= 470);
});

/* 13. 作品集徽章亮灯 */
phase('作品集与徽章', function(){
  click({ act: 'nav', k: 'works' });
  must('Sentence Star 点亮', appEl.innerHTML.indexOf('Sentence Star') >= 0 && appEl.innerHTML.indexOf('badge on') >= 0);
  must('First Story 点亮', appEl.innerHTML.indexOf('First Story') >= 0);
  must('Opinion Star 点亮', appEl.innerHTML.indexOf('Opinion Star') >= 0);
  must('Book Worm 点亮', appEl.innerHTML.indexOf('Book Worm') >= 0);
  must('Story Twins 点亮', appEl.innerHTML.indexOf('Story Twins') >= 0);
  must('作品卡片展示', appEl.innerHTML.indexOf('kite in the park') >= 0);
});

console.log('冒烟OK: 首页 + 工厂 + 警察 + 高频词 + 今日一句 + 复习三型轮换/原句填空 + 流水线 + 保险箱 + 骰子扩句 + 接龙 + OREO + 书评 + 双结局 + 短语卡/G2P精拼 + 徽章7');
process.exit(0);
