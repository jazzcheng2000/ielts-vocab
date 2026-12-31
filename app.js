'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2400); };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ============ saved on this phone only ============
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Storage is full. Progress was not saved.'); } };
const P = read('v3:progress', {});            // { u1: { word: { k, s, p } } }  k=背 s=拼 p=唸
const SET = read('v3:settings', { voice: 'bf_isabella', rate: 1 });
const st = (n, w) => P['u' + n]?.[w] || {};
const pass = (n, w, k) => { const u = P['u' + n] ||= {}; const s = u[w] ||= {}; if (!s[k]) { s[k] = today(); write('v3:progress', P); } };
const learned = (n, w) => { const s = st(n, w); return !!(s.k && s.s && s.p); };

// ============ backup ============
// Hands a file to the share sheet (Save to Files, AirDrop…), or downloads it. False when the person cancels.
const backup = async () => {
  const text = JSON.stringify({ app: 'ielts-vocab', version: 1, saved: today(), progress: P, settings: SET });
  const file = new File([text], `ielts-vocab-${today()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
};
// Adds a backup to the progress on this phone. Only words the app knows and real dates are taken from the file.
const restore = async text => {
  const b = JSON.parse(text);
  if (b?.app !== 'ielts-vocab' || !b.progress || typeof b.progress !== 'object') throw new Error('not a backup');
  for (const t of TOPICS.filter(t => t.count)) {
    const from = b.progress['u' + t.unit];
    if (!from) continue;
    for (const { word } of await load(t.unit)) for (const k of ['k', 's', 'p']) {
      const day = from[word]?.[k];
      if (!/^\d{4}-\d\d-\d\d$/.test(day)) continue;
      const s = (P['u' + t.unit] ||= {})[word] ||= {};
      if (!s[k] || day < s[k]) s[k] = day;
    }
  }
  write('v3:progress', P);
  const { voice, rate } = b.settings || {};
  if (['bf_isabella', 'bm_fable'].includes(voice)) SET.voice = voice;
  if (rate >= 0.7 && rate <= 1.3) SET.rate = +rate;
  write('v3:settings', SET);
};

// ============ words ============
let TOPICS = [];
const WORDS = {};
const load = async n => WORDS[n] ||= await fetch(`words/u${String(n).padStart(2, '0')}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const pick = (ws, day) => day ? ws.filter(v => v.day === day) : ws;

// ============ recorded British audio ============
const player = new Audio();
// kind: w = word, e = example, x = as another part of speech; or the place of a related word, such as forms/literate
const clip = (n, v, kind) => kind.includes('/') ? `audio/${kind.replace('/', `/${SET.voice}/`)}.mp3` : `audio/u${String(n).padStart(2, '0')}/${SET.voice}/${kind}-${slug(v.word)}.mp3`;
// Opening a topic saves its recordings on the phone, so they play at once and without a connection.
const CLIPS = new Map();
let keeping = '';
const keepAudio = async n => {
  const urls = [...new Set(WORDS[n].flatMap(v => [clip(n, v, 'w'), clip(n, v, 'e'), ...(v.alt ? [clip(n, v, 'x')] : []), ...(v.forms || []).map(f => clip(n, v, f.a))]))], id = n + SET.voice, box = $('#off');
  const tell = t => { const el = $('#off'); if (el && keeping === id) el.textContent = t; };
  keeping = id;
  if (urls.every(u => CLIPS.has(u))) return tell('Audio saved. Works offline.');
  if (!box) return;
  tell('Saving audio to your phone…');
  const store = await window.caches?.open('audio').catch(() => null);
  const todo = urls.filter(u => !CLIPS.has(u));
  let missed = 0;
  const worker = async () => {
    for (let u; (u = todo.shift());) {
      try {
        let r = await store?.match(u);
        if (!r) { r = await fetch(u); if (!r.ok) throw new Error(r.status); await store?.put(u, r.clone()); }
        CLIPS.set(u, URL.createObjectURL(await r.blob()));
      } catch { missed++; }
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  tell(missed ? `${missed} recordings not saved. Go online and open this topic again.` : 'Audio saved. Works offline.');
};
const say = (n, v, kind = 'w', slow = false) => {
  const url = clip(n, v, kind);
  player.src = CLIPS.get(url) || url;
  player.preservesPitch = true;
  player.defaultPlaybackRate = player.playbackRate = SET.rate * (slow ? 0.7 : 1);
  player.play().catch(e => { if (e.name === 'NotSupportedError') toast('This recording could not be loaded.'); });
};

// graduate (v.) and graduate (n.) sound different: one more button plays the other one.
const other = v => v.alt ? `<button class="play alt" id="px" aria-label="Play ${esc(v.word)} as ${esc(v.alt.pos)}"><span>▶ ${esc(v.alt.pos)}</span> <span class="ipa">${esc(v.alt.ipa)}</span> <span>${esc(v.alt.zh)}</span></button>` : '';

const colls = v => v.collocation.split('; ').map((c, i) => `<p>${esc(c)}<br><small>${esc(v.collocation_zh.split('; ')[i] || '')}</small></p>`).join('');

// ============ pages ============
const meter = (done, total, cells = total) => `<i class="meter" aria-hidden="true">${Array.from({ length: cells }, (_, i) => `<i class="${i < Math.round(done / total * cells) || (i === 0 && done) ? 'y' : ''}"></i>`).join('')}</i>`;
const STAGES = [['k', 'know', 'Recall', 'Know the meaning'], ['s', 'spell', 'Spell', 'Type what you hear'], ['p', 'say', 'Speak', 'Say it aloud']];
let leave = null, at = null;
const go = h => { location.hash = h; };
const route = async () => {
  leave?.(); leave = null; player.pause();
  const [page, n, day, mode] = location.hash.slice(1).split('/');
  try {
    if (page === 't' || page === 'p' || page === 'w') await load(+n);
  } catch { app.innerHTML = '<p class="empty">This topic could not be loaded.</p><p class="empty"><a href="#">All topics</a></p>'; return; }
  document.body.classList.toggle('practice', page === 'p');
  const v = page === 'w' && WORDS[+n].find(v => slug(v.word) === day);
  if (v) wordPage(+n, v); else if (page === 't' || page === 'w') topic(+n); else if (page === 'p') practice(+n, +day, mode); else home();
  // back from a word: the list is where it was left
  scrollTo(0, page === 't' && at?.n === +n ? at.y : 0);
  if (page !== 'w') at = null;
};

const count = t => Object.values(P['u' + t.unit] || {}).filter(s => s.k && s.s && s.p).length;
const home = () => {
  const total = TOPICS.reduce((a, t) => a + t.count, 0), got = TOPICS.reduce((a, t) => a + count(t), 0);
  const last = TOPICS.find(t => t.unit === read('v3:last', 0) && t.count);
  const at = last && count(last) < last.count ? last : TOPICS.find(t => t.count && count(t) < t.count);
  app.innerHTML = `
  <header class="top"><h1>IELTS Vocab</h1><button class="icon" id="set" aria-label="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/></svg></button></header>
  <main>
    ${/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? '<p class="tip">Install first: in Safari, tap ≡ by the address (or ⋯), then Share, then Add to Home Screen. Progress made here does not carry over.</p>' : ''}
    <section class="hero"><p><b>${got}</b><span>/ ${total} words learned</span></p>${meter(got, total, 30)}
      ${at ? `<a class="btn primary" href="#t/${at.unit}">${count(at) || at === last ? 'Continue' : 'Start'}: ${esc(at.en)}</a>` : ''}</section>
    <ul class="topics">${TOPICS.map(t => t.count
      ? `<li><a href="#t/${t.unit}"><span class="n">${String(t.unit).padStart(2, '0')}</span><span class="t"><b>${esc(t.en)}</b></span><span class="c">${count(t)}/${t.count}</span>${meter(count(t), t.count, 20)}</a></li>`
      : `<li class="off"><span class="n">${String(t.unit).padStart(2, '0')}</span><span class="t"><b>${esc(t.en)}</b></span><span class="c">Soon</span></li>`).join('')}</ul>
  </main>
  <dialog id="dlg"><h2>Settings</h2>
    <label>Voice<select id="voice"><option value="bf_isabella">Isabella, British female</option><option value="bm_fable">Fable, British male</option></select></label>
    <label>Speed <output id="ro"></output><input id="rate" type="range" min="0.7" max="1.3" step="0.1"></label>
    <h3>Progress</h3>
    <p class="note">Back up saves your progress as a file. Restore adds a backup to this phone and never removes what you have learned.</p>
    <div class="pair"><button class="btn" id="backup">Back up</button><button class="btn" id="restore">Restore</button></div>
    <input type="file" id="file" accept=".json,application/json" hidden>
    <p class="note" id="bk" role="status"></p>
    <button class="btn primary" id="close">Done</button></dialog>`;
  const d = $('#dlg'), show = () => { $('#ro').textContent = SET.rate.toFixed(1) + '×'; };
  $('#voice').value = SET.voice; $('#rate').value = SET.rate; show();
  $('#set').onclick = () => d.showModal();
  $('#close').onclick = () => d.close();
  d.onclose = refresh;
  $('#voice').onchange = e => { SET.voice = e.target.value; write('v3:settings', SET); };
  $('#rate').oninput = e => { SET.rate = +e.target.value; show(); write('v3:settings', SET); };
  const note = t => { $('#bk').textContent = t; }, when = read('v3:backup', '');
  note(when ? `Last backup: ${when}` : 'No backup yet.');
  $('#backup').onclick = async () => {
    try { if (await backup()) { write('v3:backup', today()); note(`Last backup: ${today()}`); } }
    catch { note('The backup file could not be made. Try again.'); }
  };
  $('#restore').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { await restore(await f.text()); } catch { note('This is not an IELTS Vocab backup. Nothing was changed.'); return; }
    d.close(); home(); toast('Progress restored.');
  };
};

const DAY = {};
const topic = n => {
  const t = TOPICS.find(x => x.unit === n), ws = WORDS[n];
  write('v3:last', n);
  if (!(n in DAY)) DAY[n] = [1, 2, 3, 4, 5].find(d => pick(ws, d).some(v => !learned(n, v.word))) || 0;
  const day = DAY[n], set = pick(ws, day);
  app.innerHTML = `
  <header class="top"><a class="back" href="#" aria-label="All topics">‹</a><h1>${esc(t.en)}</h1></header>
  <main>
    <div class="days" role="group" aria-label="Choose a day">${[1, 2, 3, 4, 5, 0].map(d => `<button data-d="${d}" aria-pressed="${d === day}">${d ? 'Day ' + d : 'All'}</button>`).join('')}</div>
    <div class="stages">${STAGES.map(([k, m, l, s]) => { const c = set.filter(v => st(n, v.word)[k]).length; return `<a href="#p/${n}/${day}/${m}" class="${c === set.length ? 'full' : ''}"><b>${l}</b><span>${s}</span><em>${c}/${set.length}</em>${meter(c, set.length, 6)}</a>`; }).join('')}</div>
    <p class="hint" id="off"></p>
    <ul class="words">${set.map(v => { const s = st(n, v.word); return `<li><a href="#w/${n}/${slug(v.word)}"><span><b>${esc(v.word)}</b> <small>${esc(v.pos)}</small><br><span class="ipa">${esc(v.ipa)}</span></span><span class="zh">${esc(v.zh)}</span><span class="dots" role="img" aria-label="Recall ${s.k ? 'passed' : 'not yet'}, Spell ${s.s ? 'passed' : 'not yet'}, Speak ${s.p ? 'passed' : 'not yet'}">${['k', 's', 'p'].map(k => `<i class="${s[k] ? 'y' : ''}"></i>`).join('')}</span></a></li>`; }).join('')}</ul>
  </main>`;
  keepAudio(n);
  app.querySelectorAll('.days button').forEach(b => b.onclick = () => { DAY[n] = +b.dataset.d; topic(n); });
  app.querySelectorAll('.words a').forEach(a => a.onclick = () => { at = { n, y: scrollY }; });
};

// One word with everything about it. Nothing plays until a button is tapped.
const wordPage = (n, v) => {
  const day = DAY[n] ?? v.day, set = pick(WORDS[n], day), i = set.indexOf(v);
  const link = (x, label) => x ? `<a class="btn" href="#w/${n}/${slug(x.word)}" data-step>${label}</a>` : `<span class="btn off">${label}</span>`;
  const forms = [...(v.alt ? [{ word: v.word, ...v.alt, a: 'x' }] : []), ...(v.forms || [])];
  app.innerHTML = `
  <header class="top"><a class="back" href="#t/${n}" aria-label="Back to the list">‹</a><h1>${esc(TOPICS.find(t => t.unit === n).en)}</h1>${i < 0 ? '' : `<span class="pos">${i + 1}/${set.length}</span>`}</header>
  <main class="entry">
    <p class="word">${esc(v.word)}</p><p class="ipa">${esc(v.ipa)} ${esc(v.pos)}</p><p class="zh">${esc(v.zh)}</p>
    <div class="row"><button class="play" id="pw">▶ Listen</button><button class="play" id="ps">Slow</button></div>
    ${forms.length ? `<h2>Other forms</h2><ul class="forms">${forms.map((f, k) => `<li><button data-k="${k}" aria-label="Play ${esc(f.word)}, ${esc(f.pos)}"><i aria-hidden="true">▶</i><span><b>${esc(f.word)}</b> <small>${esc(f.pos)}</small><br><span class="ipa">${esc(f.ipa)}</span></span><span class="zh">${esc(f.zh)}</span></button></li>`).join('')}</ul>` : ''}
    <h2>Collocations</h2><div class="col">${colls(v)}</div>
    <h2>Example</h2><p class="ex">${esc(v.example)}<br><small>${esc(v.example_zh)}</small></p><button class="play" id="pe">▶ Example</button>
    <div class="acts">${i < 0 ? '' : link(set[i - 1], '‹ Previous') + link(set[i + 1], 'Next ›')}</div>
  </main>`;
  $('#pw').onclick = () => say(n, v); $('#ps').onclick = () => say(n, v, 'w', true); $('#pe').onclick = () => say(n, v, 'e');
  app.querySelectorAll('.forms button').forEach(b => b.onclick = () => say(n, v, forms[+b.dataset.k].a));
  // stepping through words is one visit: the phone's own Back goes to the list
  app.querySelectorAll('[data-step]').forEach(a => a.onclick = e => { e.preventDefault(); location.replace(a.href); });
};

let dir = 'en';
const practice = (n, day, mode) => {
  const [key, , label] = STAGES.find(s => s[1] === mode) || STAGES[0];
  const set = pick(WORDS[n], day);
  const pending = set.filter(v => !st(n, v.word)[key]);
  const q = { list: shuffle(pending.length ? pending : set), i: 0 };
  app.innerHTML = `<header class="top"><a class="back" href="#t/${n}" aria-label="Leave practice">‹</a><h1>${label}</h1><span class="pos" id="pos"></span></header><div id="pb"></div><div id="card"></div>`;
  const card = $('#card');
  const show = () => {
    const v = q.list[q.i];
    $('#pos').textContent = `${Math.min(q.i + 1, q.list.length)}/${q.list.length}`;
    $('#pb').innerHTML = meter(q.i, q.list.length);
    if (v) return stage.word(v);
    const nextStage = STAGES[STAGES.findIndex(s => s[0] === key) + 1];
    card.innerHTML = `<div class="face"><p class="zh">${label}: round complete</p></div><div class="acts"><button class="btn" id="again">Practise again</button>${nextStage ? `<a class="btn primary" href="#p/${n}/${day}/${nextStage[1]}">Next: ${nextStage[2]}</a>` : `<a class="btn primary" href="#t/${n}">Back to topic</a>`}</div>`;
    $('#again').onclick = () => practice(n, day, mode);
  };
  const next = again => { if (again) q.list.push(q.list[q.i]); q.i++; show(); };
  const stage = { know, spell, say: speak }[mode in { know: 1, spell: 1, say: 1 } ? mode : 'know'](n, card, next);
  leave = stage.leave || null;
  show();
};

const know = (n, card, next) => {
  const draw = (v, open) => {
    const en = dir === 'en';
    card.innerHTML = `<div class="seg"><button id="de" aria-pressed="${en}">EN → 中</button><button id="dz" aria-pressed="${!en}">中 → EN</button></div>
    <div class="face" id="face">${en || open
      ? `<p class="word">${esc(v.word)}</p><p class="ipa">${esc(v.ipa)} ${esc(v.pos)}</p><button class="play" id="pw">▶ Listen</button>`
      : `<p class="zh">${esc(v.zh)}</p><p class="ipa">${esc(v.pos)}</p><p class="hint">Think of the English word, then flip</p>`}
      ${open ? `<p class="zh">${esc(v.zh)}</p>${other(v)}<div class="col">${colls(v)}</div>
      <p class="ex">${esc(v.example)}<br><small>${esc(v.example_zh)}</small></p><button class="play" id="pe">▶ Example</button>` : ''}</div>
    <div class="acts">${open ? '<button class="btn" id="no">Not yet</button><button class="btn primary" id="yes">Got it</button>' : '<button class="btn primary" id="flip">Flip</button>'}</div>`;
    $('#de').onclick = () => { dir = 'en'; draw(v, false); };
    $('#dz').onclick = () => { dir = 'zh'; draw(v, false); };
    if ($('#pw')) $('#pw').onclick = e => { e.stopPropagation(); say(n, v); };
    if (open) {
      $('#pe').onclick = () => say(n, v, 'e');
      if (v.alt) $('#px').onclick = () => say(n, v, 'x');
      $('#no').onclick = () => next(true);
      $('#yes').onclick = () => { pass(n, v.word, 'k'); next(); };
    } else $('#flip').onclick = $('#face').onclick = () => draw(v, true);
  };
  return { word: v => draw(v, false) };
};

const diff = (typed, word) => [...word].map((c, i) => typed[i]?.toLowerCase() === c.toLowerCase() ? esc(c) : `<ins>${esc(c)}</ins>`).join('');
const spell = (n, card, next) => {
  let v, wrong, busy, timer;
  // The input stays in the page from word to word: iOS closes the keyboard if it is replaced.
  const build = () => {
    card.innerHTML = `<div class="face spell"><p class="zh" id="zh"></p><p class="ipa" id="meta"></p>
      <div class="row"><button class="play" id="pw">▶ Play</button><button class="play" id="ps">Slow</button></div>
      <div id="fb" aria-live="polite"></div></div>
      <input id="sp" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done" aria-label="Type the word">
      <div class="acts"><button class="btn" id="skip">Show answer</button><button class="btn primary" id="chk">Check</button></div>`;
    const keep = f => e => { e.preventDefault(); f(); $('#sp').focus(); };
    $('#pw').onclick = keep(() => say(n, v)); $('#ps').onclick = keep(() => say(n, v, 'w', true));
    $('#chk').onclick = keep(check); $('#skip').onclick = keep(() => { if (!busy) fail(''); });
    // keep the keyboard open when a button is tapped
    card.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => e.preventDefault()));
    $('#sp').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); check(); } };
  };
  const fail = typed => {
    wrong = true;
    $('#fb').innerHTML = `<p class="bad">${typed ? `You typed ${esc(typed)}` : 'Correct spelling'}</p><p class="ans">${typed ? diff(typed, v.word) : esc(v.word)}</p><p class="hint">Type it correctly to continue. It will come back later.</p>`;
    $('#sp').value = ''; say(n, v); $('#fb .ans').scrollIntoView({ block: 'nearest' });
  };
  const check = () => {
    const typed = $('#sp').value.trim().replace(/[‐-―]/g, '-').replace(/\s+/g, ' ');
    if (busy || !typed) return;
    if (typed.toLowerCase() !== v.word.toLowerCase()) return fail(typed);
    busy = true;
    if (!wrong) pass(n, v.word, 's');
    $('#fb').innerHTML = '<p class="ok">✓ Correct</p>';
    timer = setTimeout(() => next(wrong), 600);
  };
  return {
    word(w) {
      v = w; wrong = busy = false;
      if (!$('#sp')) build();
      const extra = [v.word.includes(' ') && 'with a space', v.word.includes('-') && 'with a hyphen'].filter(Boolean).join(', ');
      $('#zh').textContent = v.zh; $('#meta').textContent = `${v.pos} · ${v.word.length} characters${extra ? ` ${extra}` : ''}`;
      $('#fb').innerHTML = ''; $('#sp').value = ''; $('#sp').focus(); say(n, v);
    },
    leave: () => clearTimeout(timer)
  };
};

// Compare by letters only, so "well rounded" = "well-rounded"; -ise/-ize and enrol/enroll count as the same word.
const heardForm = s => s.toLowerCase().replace(/is(e|ed|ation|ing)\b/g, 'iz$1').replace(/[^a-z]/g, '').replace(/ll/g, 'l').replace(/our/g, 'or');
const heardIt = (alts, word) => { const w = heardForm(word); return alts.some(a => heardForm(a) === w || a.split(/\s+/).some(x => heardForm(x) === w) || (/[\s-]/.test(word) && heardForm(a).includes(w))); };
// 唸 has three ways to work, from best to simplest: recognise the word, record and compare, listen and repeat.
let how = Speech.available() ? 'hear' : navigator.mediaDevices && window.MediaRecorder ? 'record' : 'self';
const speak = (n, card, next) => {
  let stop = () => {};
  const word = v => {
    let timer, cap, mine;
    const main = { hear: '● Start speaking', record: '● Record', self: '' }[how];
    card.innerHTML = `<div class="face"><p class="word">${esc(v.word)}</p><p class="ipa">${esc(v.ipa)} ${esc(v.pos)}</p><p class="zh">${esc(v.zh)}</p>
      <div class="row"><button class="play" id="pw">▶ Listen</button><button class="play" id="ps">Slow</button><button class="play" id="me" hidden>▶ Mine</button></div>${other(v)}
      <div id="heard" class="hint" aria-live="polite">${{ hear: 'Tap the button and say the word', record: 'Listen first, then record yourself and compare', self: 'Listen, repeat 3 times, then judge for yourself' }[how]}</div></div>
      <div class="acts">${main ? `<button class="btn primary wide" id="mic">${main}</button>` : ''}<button class="btn" id="skip">Skip</button><button class="btn ${main ? '' : 'primary'}" id="self">I said it well</button></div>`;
    const h = $('#heard'), b = $('#mic');
    let halt = () => {};
    stop = () => { clearTimeout(timer); clearTimeout(cap); halt(); player.pause(); if (mine) URL.revokeObjectURL(mine); mine = null; };
    leave = () => stop();
    $('#pw').onclick = () => { halt(); say(n, v); };
    $('#ps').onclick = () => { halt(); say(n, v, 'w', true); };
    if (v.alt) $('#px').onclick = () => { halt(); say(n, v, 'x'); };
    $('#skip').onclick = () => { stop(); next(true); };
    $('#self').onclick = () => { stop(); pass(n, v.word, 'p'); next(); };
    const lower = (to, why) => { how = to; stop(); word(v); toast(why); };
    if (how === 'hear') {
      let on = false;
      const end = () => { on = false; clearTimeout(cap); b.textContent = main; };
      halt = () => { if (on) { Speech.abort(); end(); } };
      b.onclick = () => {
        if (on) return Speech.stop();
        player.pause(); on = true; b.textContent = '■ Done'; h.textContent = 'Speak now…';
        const fail = () => { end(); lower(navigator.mediaDevices && window.MediaRecorder ? 'record' : 'self', 'Speech recognition is not available here. Record and compare instead.'); };
        try {
          Speech.start({
            partial: t => { h.textContent = 'Heard: ' + t; },
            done: alts => {
              end();
              if (!alts.length) { h.textContent = 'Nothing heard. Try again.'; return; }
              const ok = heardIt(alts, v.word);
              h.innerHTML = `Heard: <b>${esc(ok ? v.word : alts[0])}</b><br>${ok ? '<span class="ok">✓ Well said</span>' : '<span class="bad">Not a match. Try again.</span>'}`;
              if (ok) { pass(n, v.word, 'p'); b.disabled = true; timer = setTimeout(next, 1000); }
            },
            error: fail
          });
          cap = setTimeout(() => Speech.stop(), 5000);
        } catch { fail(); }
      };
    }
    if (how === 'record') {
      let rec = null, gone = false;
      halt = () => { gone = true; if (rec) { rec.onstop = null; rec.stream.getTracks().forEach(t => t.stop()); rec = null; b.textContent = main; } };
      $('#me').onclick = () => { halt(); player.src = mine; player.play().catch(() => {}); };
      b.onclick = async () => {
        if (rec) return rec.state === 'recording' && rec.stop();
        player.pause(); gone = false; b.disabled = true;
        let stream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
        catch { if (!gone) lower('self', 'The microphone is off. Listen and repeat instead.'); return; }
        b.disabled = false;
        if (gone) return stream.getTracks().forEach(t => t.stop());
        const parts = [];
        rec = new MediaRecorder(stream);
        rec.ondataavailable = e => parts.push(e.data);
        rec.onstop = () => {
          clearTimeout(cap); stream.getTracks().forEach(t => t.stop());
          if (mine) URL.revokeObjectURL(mine);
          mine = URL.createObjectURL(new Blob(parts, { type: rec.mimeType })); rec = null;
          b.textContent = '● Record again'; $('#me').hidden = false; h.textContent = 'Play both and compare. If they match, tap “I said it well”.';
          player.src = mine; player.play().catch(() => {});
        };
        rec.start(); b.textContent = '■ Stop'; h.textContent = 'Recording… say the word';
        cap = setTimeout(() => rec?.state === 'recording' && rec.stop(), 5000);
      };
    }
  };
  return { word, leave: () => stop() };
};

// A new version starts by itself: looked for whenever the app comes to the front, and shown as soon as no practice or dialog is open.
let stale = false;
const refresh = () => { if (stale && !location.hash.startsWith('#p') && !$('dialog[open]')) { stale = false; location.reload(); } };
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { stale = true; refresh(); });
addEventListener('hashchange', refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refresh(); navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); } });

// Keep the practice screen inside the area above the keyboard.
const fit = () => { const v = window.visualViewport; if (v) { document.documentElement.style.setProperty('--h', v.height + 'px'); document.body.classList.toggle('kb', v.height < 520); if (document.body.classList.contains('practice')) scrollTo(0, 0); } };
window.visualViewport?.addEventListener('resize', fit); fit();

fetch('words/index.json').then(r => r.json()).then(t => { TOPICS = t; addEventListener('hashchange', route); route(); })
  .then(() => { navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => TOPICS.filter(t => t.count).forEach(t => load(t.unit).catch(() => {}))).catch(() => {}); navigator.storage?.persist?.(); })
  .catch(() => { app.innerHTML = '<p class="empty">The word list could not be loaded. Please reopen the app.</p>'; });
