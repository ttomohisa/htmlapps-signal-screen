'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { createApp } = require('./signal-screen-harness.cjs');
const filename = path.resolve(process.argv[2] || path.join(__dirname, '..', 'src/index.template.html'));
const tests = [];
const test = (name, body) => tests.push({name, body});
const setup = (language = 'en', options = {}) => createApp(filename, {language, ...options});
const active = app => app.el('stage').classList.contains('active');
async function open(app) { app.el('showButton').focus(); app.el('showButton').click(); await app.settle(); app.frame(1); }
for (const language of ['ja', 'en']) {
  test(`${language}: local-processing badge uses the shared bilingual wording`, () => {
    const app = setup(language);
    assert.equal(app.run("t('localOnly')"), language === 'ja' ? '完全ローカル処理' : 'Fully local processing');
  });
  test(`${language}: short preview uses available size rather than shrinking to 34px`, () => {
    const app = setup(language); app.input(app.el('messageInput'), language === 'ja' ? 'ここです' : 'Gate A');
    assert.ok(parseFloat(app.el('previewMessage').style.fontSize) > 34);
  });
  for (const width of [547, 250]) for (const text of ['→', 'Gate A\nMeeting point', '集合場所はこちら'.repeat(6), 'W'.repeat(60), ('A\n').repeat(29)+'A']) {
    test(`${language}: measured content fits ${width}px for ${JSON.stringify(text.slice(0,12))}`, () => {
      const app = setup(language, {width, height: width === 250 ? 250 : 345}); app.input(app.el('messageInput'), text);
      const el = app.el('previewMessage'); assert.ok(el.scrollWidth <= app.el('preview').clientWidth);
      assert.ok(el.scrollHeight <= app.el('preview').clientHeight * .78 + 1, `${el.scrollHeight}px exceeds available height`);
      assert.ok(parseFloat(el.style.fontSize) >= 1);
    });
  }
  test(`${language}: repeated stage entry isolates editor and restores Show focus`, async () => {
    const app = setup(language);
    for (let i = 0; i < 3; i++) {
      await open(app); assert.equal(active(app), true);
      assert.ok(app.el('stage').contains(app.document.activeElement));
      assert.equal(app.document.querySelector('main').inert, true);
      assert.equal(app.document.querySelector('header').inert, true);
      assert.equal(app.el('stage').getAttribute('role'), 'dialog');
      assert.equal(app.el('stageCloseButton').getAttribute('aria-label'), language === 'ja' ? '閉じる' : 'Close');
      app.el('stageCloseButton').click(); await app.settle();
      assert.equal(active(app), false); assert.equal(app.document.querySelector('main').inert, false);
      assert.equal(app.document.activeElement.id, 'showButton');
    }
  });
  test(`${language}: Tab wraps stage controls and focused controls remain visible`, async () => {
    const app = setup(language); await open(app);
    app.el('stageCloseButton').focus(); app.document.dispatch('keydown', {key:'Tab', shiftKey:true});
    assert.equal(app.document.activeElement.id, 'stageWakeButton');
    app.document.dispatch('keydown', {key:'Tab'}); assert.equal(app.document.activeElement.id, 'stageCloseButton');
    app.flushTimers(); assert.equal(app.el('stageUi').classList.contains('hidden'), false);
  });
  for (const dismissal of ['escape', 'cancel', 'close', 'backdrop']) test(`${language}: flash ${dismissal} keeps display open and restores Flash focus`, async () => {
    const app = setup(language); await open(app); app.el('stageFlashButton').focus(); app.el('stageFlashButton').click();
    assert.equal(app.el('flashConfirmDialog').open, true);
    if (dismissal === 'escape') { app.document.dispatch('keydown', {key:'Escape'}); app.el('flashConfirmDialog').dispatch('cancel'); app.el('flashConfirmDialog').close(); }
    if (dismissal === 'cancel') app.el('flashCancelButton').click();
    if (dismissal === 'close') app.el('flashConfirmDialog').querySelector('[data-close-dialog]').click();
    if (dismissal === 'backdrop') app.el('flashConfirmDialog').dispatch('click', {clientX:-1,clientY:-1});
    await app.settle(); assert.equal(active(app), true); assert.equal(app.document.activeElement.id, 'stageFlashButton');
    assert.equal(app.run('pendingFlash'), null); assert.equal(app.run('state.flash'), 'steady');
    app.document.dispatch('keydown', {key:'Escape'}); await app.settle(); assert.equal(active(app), false);
    assert.equal(app.document.activeElement.id, 'showButton');
  });
  test(`${language}: reset accurately discloses QR deletion, Cancel preserves data, confirmed defaults survive reload`, () => {
    const app = setup(language); app.input(app.el('messageInput'), 'Gate A'); app.input(app.el('qrInput'), 'synthetic QR');
    app.run("state.mode='qr'; state.color='#f6cf32'; saveState()");
    app.el('resetButton').focus(); app.el('resetButton').click();
    assert.match(app.run("t('resetBody')"), /QR/);
    const cancel = app.el('resetDialog').querySelector('[data-i18n="cancel"]');
    assert.ok(cancel.getAttribute('aria-label') === null || cancel.getAttribute('aria-label') === (language === 'ja' ? 'キャンセル' : 'Cancel'));
    cancel.click(); assert.equal(app.run('state.qrText'), 'synthetic QR'); assert.equal(app.run('state.message'), 'Gate A');
    app.el('resetButton').click(); app.el('resetConfirmButton').click();
    assert.equal(app.run('state.message'), language === 'ja' ? 'ここです' : 'HERE');
    assert.equal(app.run('state.qrText'), ''); assert.equal(app.run('state.mode'), 'message');
    assert.equal(app.run('state.color'), '#101110'); assert.equal(app.run('state.flash'), 'steady');
    const reloaded = setup(language, {storage: [...app.storage]}); assert.equal(reloaded.el('messageInput').value, language === 'ja' ? 'ここです' : 'HERE'); assert.equal(reloaded.el('qrInput').value, '');
  });
  test(`${language}: language switch preserves arbitrary message and saved color`, () => {
    const app = setup(language); app.input(app.el('messageInput'), '集合 Gate A →'); app.run("setColor('#f6cf32')"); app.el('languageButton').click();
    assert.equal(app.el('messageInput').value, '集合 Gate A →'); assert.equal(app.run('state.color'), '#f6cf32');
  });
}
test('pointer entry and flash dismissal restore invokers even when clicks do not focus buttons', async () => {
  const app = setup(); app.el('messageInput').focus(); app.el('showButton').click(); await app.settle();
  app.el('stageFlashButton').click(); app.el('flashCancelButton').click();
  assert.equal(app.document.activeElement.id, 'stageFlashButton');
  app.el('stageCloseButton').click(); await app.settle(); assert.equal(app.document.activeElement.id, 'showButton');
});
test('late wake acquisition after closing is released without reviving the session', async () => {
  let resolve, released = false;
  const app = setup('en', {navigator:{wakeLock:{request:() => new Promise(done => {resolve=done;})}}});
  app.el('showButton').focus(); app.el('showButton').click(); app.el('stageCloseButton').click(); await app.settle();
  resolve({addEventListener(){}, async release(){released=true;}}); await app.settle();
  assert.equal(released, true); assert.equal(app.run('wakeLock'), null); assert.equal(active(app), false);
});
test('closing an older session cannot exit fullscreen in a reopened session', async () => {
  const app = setup(); let release;
  app.globals.navigator.wakeLock={request:async()=>({addEventListener(){},release:()=>new Promise(done=>{release=done;})})};
  let exits=0; app.document.fullscreenElement=app.document.documentElement; app.document.exitFullscreen=async()=>{exits++;};
  await open(app); app.el('stageCloseButton').click(); await open(app); release(); await app.settle();
  assert.equal(exits,0); assert.equal(active(app),true);
});
test('late fullscreen completion from the stage button exits after the display closes', async () => {
  const app=setup(); await open(app); let finish,exits=0;
  app.document.documentElement.requestFullscreen=()=>new Promise(done=>{finish=()=>{app.document.fullscreenElement=app.document.documentElement;done();};});
  app.document.exitFullscreen=async()=>{exits++;app.document.fullscreenElement=null;};
  app.el('stageFullscreenButton').click(); app.el('stageCloseButton').click(); await app.settle(); finish(); await app.settle();
  assert.equal(active(app),false); assert.equal(app.document.fullscreenElement,null); assert.equal(exits,1);
});

// These assertions execute the shipped script with deterministic Wake Lock sentinels.
// A missing pin guard or intent/generation check must make the corresponding test fail.
function wakeFixture(language = 'en') {
  const requests = [];
  const app = setup(language, {navigator: {wakeLock: {request(type) {
    assert.equal(type, 'screen');
    return new Promise((resolve, reject) => requests.push({resolve, reject}));
  }}}});
  function lock() {
    const listeners = [];
    return {released:false, releases:0, addEventListener(type, fn) {if (type === 'release') listeners.push(fn);},
      async release() {this.released=true;this.releases++;listeners.forEach(fn=>fn());}};
  }
  async function resolve(index) {const sentinel=lock();requests[index].resolve(sentinel);await app.settle();return sentinel;}
  async function visible() {app.document.visibilityState='hidden';app.document.dispatch('visibilitychange');app.document.visibilityState='visible';app.document.dispatch('visibilitychange');await app.settle();}
  return {app, requests, resolve, visible};
}
test('keep-awake does not claim an acquired state when the API is unavailable', async () => {
  const app=setup();await open(app);
  assert.equal(active(app),true);assert.equal(app.run('wakeLock'),null);
  assert.equal(app.el('stageWakeButton').getAttribute('aria-pressed'),null);
});
for (const language of ['ja', 'en']) {
  test(`${language}: pin controls is localized, off by default, and cancels auto-hide and background hiding`, async () => {
    const app=setup(language);await open(app);
    const pin=app.el('stagePinButton');assert.ok(pin, 'Pin controls button exists');
    assert.equal(pin.getAttribute('aria-pressed'),'false');
    assert.equal(pin.textContent, language==='ja'?'操作を固定':'Pin controls');
    app.flushTimers();assert.equal(app.el('stageUi').classList.contains('hidden'),true);
    app.el('stageSurface').click();assert.equal(app.el('stageUi').classList.contains('hidden'),false);
    pin.click();assert.equal(pin.getAttribute('aria-pressed'),'true');
    app.flushTimers();assert.equal(app.el('stageUi').classList.contains('hidden'),false);
    app.el('stageSurface').click();app.flushTimers();assert.equal(app.el('stageUi').classList.contains('hidden'),false);
    pin.click();assert.equal(pin.getAttribute('aria-pressed'),'false');
    app.flushTimers();assert.equal(app.el('stageUi').classList.contains('hidden'),true);
  });
  test(`${language}: unpin preserves focused controls and open-dialog protections`, async () => {
    const app=setup(language);await open(app);const pin=app.el('stagePinButton');assert.ok(pin);
    pin.focus();pin.click();pin.click();app.flushTimers();assert.equal(app.el('stageUi').classList.contains('hidden'),false);
    pin.click();app.el('stageFlashButton').click();pin.click();app.flushTimers();
    assert.equal(app.el('flashConfirmDialog').open,true);assert.equal(app.el('stageUi').classList.contains('hidden'),false);
    app.el('flashCancelButton').click();assert.equal(app.run('state.flash'),'steady');
    app.el('stageSurface').click();assert.equal(app.el('stageUi').classList.contains('hidden'),true);
  });
  test(`${language}: pin resets on close and reopen without changing stored content`, async () => {
    const app=setup(language);app.input(app.el('messageInput'),'Gate A');app.input(app.el('qrInput'),'synthetic QR');
    const saved=[...app.storage];await open(app);assert.ok(app.el('stagePinButton'));app.el('stagePinButton').click();
    app.document.dispatch('keydown',{key:'Escape'});await app.settle();assert.equal(active(app),false);
    assert.deepEqual([...app.storage],saved);await open(app);assert.equal(app.el('stagePinButton').getAttribute('aria-pressed'),'false');
    app.flushTimers();assert.equal(app.el('stageUi').classList.contains('hidden'),true);
    assert.equal(app.run('state.message'),'Gate A');assert.equal(app.run('state.qrText'),'synthetic QR');
  });
  test(`${language}: pin works in steady QR mode with the flash control hidden`, async () => {
    const app=setup(language);app.input(app.el('qrInput'),'https://example.test/synthetic');app.el('qrModeButton').click();await open(app);assert.equal(active(app),true);
    assert.ok(app.el('stagePinButton'));app.el('stagePinButton').click();app.el('stageSurface').click();app.flushTimers();
    assert.equal(app.el('stageUi').classList.contains('hidden'),false);assert.equal(app.el('stageFlashButton').hidden,true);
    assert.equal(app.run('state.flash'),'steady');assert.ok(app.el('stageQr').innerHTML.includes('<svg'));
  });
  test(`${language}: manually disabled keep-awake stays off across visibility until explicitly enabled`, async () => {
    const f=wakeFixture(language);await open(f.app);const lock=await f.resolve(0);
    f.app.el('stageWakeButton').click();await f.app.settle();assert.equal(lock.released,true);
    await f.visible();assert.equal(f.requests.length,1,'Manual off must not reacquire on visibility');
    assert.equal(f.app.run('wakeLock'),null);
    f.app.el('stageWakeButton').click();await f.app.settle();assert.equal(f.requests.length,2);
    const enabled=await f.resolve(1);assert.equal(f.app.run('wakeLock'),enabled);
    assert.equal(enabled.released,false);
  });
  test(`${language}: Off while acquisition is pending releases the late sentinel`, async () => {
    const f=wakeFixture(language);await open(f.app);f.app.el('stageWakeButton').click();await f.app.settle();
    assert.equal(f.requests.length,1,'Off must cancel intent instead of issuing another request');
    const late=await f.resolve(0);assert.equal(late.released,true);assert.equal(f.app.run('wakeLock'),null);
    await f.visible();assert.equal(f.requests.length,1);
  });
  test(`${language}: off-on races release obsolete acquisition and retain only the latest lock`, async () => {
    const f=wakeFixture(language);await open(f.app);f.app.el('stageWakeButton').click();f.app.el('stageWakeButton').click();await f.app.settle();
    assert.equal(f.requests.length,2);const current=await f.resolve(1);const obsolete=await f.resolve(0);
    assert.equal(obsolete.released,true);assert.equal(current.released,false);assert.equal(f.app.run('wakeLock'),current);
    f.app.el('stageCloseButton').click();await f.app.settle();assert.equal(current.released,true);
  });
  test(`${language}: OS release reacquires on visibility only while requested and retained locks never duplicate`, async () => {
    const f=wakeFixture(language);await open(f.app);await f.visible();await f.visible();assert.equal(f.requests.length,1,'Do not duplicate pending requests');
    const first=await f.resolve(0);await f.visible();assert.equal(f.requests.length,1);
    await first.release();await f.visible();assert.equal(f.requests.length,2);await f.resolve(1);
    f.app.el('stageCloseButton').click();await f.app.settle();await f.visible();assert.equal(f.requests.length,2);
  });
  test(`${language}: closing and reopening ignores older locks and failures`, async () => {
    const f=wakeFixture(language);await open(f.app);f.app.el('stageCloseButton').click();await f.app.settle();await open(f.app);
    const current=await f.resolve(1);const old=await f.resolve(0);assert.equal(old.released,true);assert.equal(f.app.run('wakeLock'),current);
    f.app.el('stageWakeButton').click();f.app.el('stageWakeButton').click();await f.app.settle();
    f.app.el('stageWakeButton').click();f.app.el('stageWakeButton').click();await f.app.settle();
    const latest=await f.resolve(3);const status=f.app.el('statusLine').textContent;f.requests[2].reject(new Error('Obsolete request'));await f.app.settle();
    assert.equal(f.app.el('statusLine').textContent,status);assert.equal(f.app.run('wakeLock'),latest);
  });
}

// Changing a target label, translated Help title or privacy text breaks this UI contract.
for (const initial of ['en', 'ja']) test(`${initial}: header remains localized through repeated language changes and reload`, () => {
  const app = setup(initial); app.input(app.el('messageInput'), '集合 Gate A →');
  for (let i = 0; i < 4; i++) {
    const ja = app.document.documentElement.lang === 'ja';
    const target = ja ? '英語に切り替え' : 'Switch to Japanese';
    const help = ja ? '使い方と注意事項' : 'How to use & notes';
    assert.equal(app.el('languageButton').textContent, ja ? 'EN' : 'JA');
    assert.equal(app.el('languageButton').getAttribute('aria-label'), target);
    assert.equal(app.el('languageButton').getAttribute('title'), target);
    assert.equal(app.el('helpButton').getAttribute('aria-label'), help);
    assert.equal(app.el('helpButton').getAttribute('title'), help);
    assert.equal(app.document.querySelector('[data-i18n="localOnly"]').textContent, ja ? '完全ローカル処理' : 'Fully local processing');
    assert.equal(app.el('footerVersion').textContent, 'v' + require('../app.config.json').version);
    assert.equal(app.el('buildVersion').textContent, require('../app.config.json').version);
    const utc = JSON.parse(app.el('build-manifest').textContent).generatedAtUtc;
    assert.equal(app.el('builtAt').textContent,new Date(utc).toISOString().slice(0,16).replace('T',' ')+' UTC');
    app.el('helpButton').click(); assert.equal(app.el('helpDialog').open, true);
    app.el('helpDialog').querySelector('[data-close-dialog]').click(); assert.equal(app.el('helpDialog').open, false);
    app.el('languageButton').click();
    assert.equal(app.el('messageInput').value, '集合 Gate A →');
    const reloaded = setup(initial, {storage: [...app.storage]});
    assert.equal(reloaded.document.documentElement.lang, app.document.documentElement.lang);
    assert.equal(reloaded.el('languageButton').getAttribute('aria-label'), app.el('languageButton').getAttribute('aria-label'));
  }
});

// CSS contracts guard the cause of the short-viewport failures. These are not
// pixel/scroll simulations; native browser checks still cover actual allocation.
const cssRules = html => [...html.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
const cssRule = (html, selector) => cssRules(html).filter(match => match[1].trim().split(',').map(s => s.trim()).includes(selector)).map(match => match[2]).join(';');
test('open native dialogs lock both page scroll roots without changing the Help shell', () => {
  const app = setup();
  for (const selector of ['html:has(dialog:modal)', 'body:has(dialog:modal)']) {
    const rule = cssRule(app.html, selector);
    assert.match(rule, /overflow\s*:\s*hidden\b/, `${selector} locks outside wheel/touch scroll`);
    assert.match(rule, /overscroll-behavior\s*:\s*none\b/);
  }
  assert.equal(cssRule(app.html, 'html:has(dialog[open])'), '', 'nonmodal dialogs do not lock the page');
  assert.equal(cssRule(app.html, 'body:has(dialog[open])'), '', 'nonmodal dialogs do not lock the page');
  assert.match(cssRule(app.html, '.dialog-body'), /overscroll-behavior\s*:\s*contain\b/);
  assert.match(cssRule(app.html, '.dialog-body'), /max-height\s*:\s*calc\(100dvh - 94px\)/, 'preserve the working Help allocation');
});
test('only open confirmations reserve fixed header/footer space around a shrinking scroll body', () => {
  const app = setup();
  for (const id of ['resetDialog', 'flashConfirmDialog']) {
    assert.equal(app.el(id).classList.contains('confirmation-dialog'), true);
  }
  assert.equal(app.el('helpDialog').classList.contains('confirmation-dialog'), false);
  assert.match(cssRule(app.html, '.confirmation-dialog[open]'), /display\s*:\s*flex\b/);
  assert.match(cssRule(app.html, '.confirmation-dialog[open]'), /flex-direction\s*:\s*column\b/);
  for (const child of ['.dialog-head', '.dialog-actions']) assert.match(cssRule(app.html, `.confirmation-dialog ${child}`), /flex\s*:\s*0 0 auto\b/);
  const body = cssRule(app.html, '.confirmation-dialog .dialog-body');
  assert.match(body, /min-height\s*:\s*0\b/);
  assert.match(body, /max-height\s*:\s*none\b/);
  assert.match(body, /overflow\s*:\s*auto\b/);
  assert.match(body, /flex\s*:\s*1 1 auto\b/);
});
test('the local-processing badge uses the shared shield/check artwork', () => {
  const app = setup(); const paths = app.document.querySelector('.local-badge').querySelectorAll('path');
  assert.equal(paths[0].getAttribute('d'), 'M12 3 5 6v5c0 4.6 2.8 8 7 10 4.2-2 7-5.4 7-10V6z');
  assert.equal(paths[1].getAttribute('d'), 'm9 12 2 2 4-5');
});
const openEditorDialog = (app, id) => {
  const opener = id === 'helpDialog' ? app.el('helpButton') : id === 'resetDialog' ? app.el('resetButton') : app.document.querySelector('[data-flash="slow"]');
  opener.click(); assert.equal(app.el(id).open, true); return opener;
};
const dismissDialog = (app, id, mode) => {
  const dialog = app.el(id);
  if (mode === 'escape') { dialog.dispatch('cancel'); dialog.close(); } // Native default action.
  if (mode === 'cancel') (id === 'flashConfirmDialog' ? app.el('flashCancelButton') : dialog.querySelector('[data-i18n="cancel"]')).click();
  if (mode === 'close') dialog.querySelector('[data-close-dialog]').click();
  if (mode === 'backdrop') dialog.dispatch('click', {clientX:-1, clientY:-1});
};
for (const language of ['ja', 'en']) {
  for (const id of ['helpDialog', 'resetDialog', 'flashConfirmDialog']) for (const mode of id === 'helpDialog' ? ['escape', 'close', 'backdrop'] : ['escape', 'close', 'cancel', 'backdrop']) {
    test(`${language}: ${id} ${mode} restores its pointer opener and preserves editor data`, () => {
      const app = setup(language); app.input(app.el('messageInput'), 'Gate A'); app.input(app.el('qrInput'), 'synthetic QR');
      const saved = [...app.storage];
      for (let i = 0; i < 2; i++) {
        app.el('messageInput').focus(); const opener = openEditorDialog(app, id);
        dismissDialog(app, id, mode); assert.equal(app.el(id).open, false);
        assert.ok(app.document.activeElement === opener, 'focus returns to the current opener'); assert.equal(opener.lastFocusOptions?.preventScroll, true);
        assert.deepEqual([...app.storage], saved); assert.equal(active(app), false); assert.equal(app.run('state.flash'), 'steady');
      }
    });
  }
  for (const mode of ['escape', 'close', 'cancel', 'backdrop', 'confirm']) test(`${language}: reset ${mode} after desktop-to-mobile resize restores visible Show without activating it`, () => {
    const app = setup(language); app.el('resetButton').focus(); openEditorDialog(app, 'resetDialog'); app.resize(393, 252);
    if (mode === 'confirm') app.el('resetConfirmButton').click(); else dismissDialog(app, 'resetDialog', mode);
    assert.equal(app.el('resetDialog').open, false); assert.equal(app.document.activeElement?.id, 'showButton');
    assert.equal(app.el('showButton').lastFocusOptions?.preventScroll, true); assert.equal(active(app), false);
  });
  test(`${language}: a mobile Help opener remains current through resize to desktop`, () => {
    const app = setup(language, {viewportWidth:393, viewportHeight:252}); app.el('messageInput').focus();
    openEditorDialog(app, 'helpDialog'); app.resize(1184, 763); dismissDialog(app, 'helpDialog', 'escape');
    assert.equal(app.document.activeElement?.id, 'helpButton');
  });
  test(`${language}: Reset returns to its opener when a narrow window becomes desktop width again`, () => {
    const app = setup(language); openEditorDialog(app, 'resetDialog'); app.resize(393, 252); app.resize(1184, 763);
    dismissDialog(app, 'resetDialog', 'escape'); assert.equal(app.document.activeElement?.id, 'resetButton');
    assert.equal(active(app), false);
  });
  test(`${language}: Help omits layout implementation commentary`, () => {
    const app = setup(language);
    assert.equal(app.run("t('helpDialogs')"), 'helpDialogs');
    assert.equal(app.document.querySelector('[data-i18n="helpDialogs"]'), null);
  });
}
for (const unavailable of ['hidden', 'disconnected', 'disabled', 'visibility', 'inert']) test(`dialog close skips an ${unavailable} opener`, () => {
  const app = setup(); const opener = openEditorDialog(app, 'resetDialog');
  if (unavailable === 'hidden') opener.hidden = true;
  if (unavailable === 'disconnected') opener.remove();
  if (unavailable === 'disabled') opener.disabled = true;
  if (unavailable === 'visibility') opener.style.visibility = 'hidden';
  if (unavailable === 'inert') opener.inert = true;
  dismissDialog(app, 'resetDialog', 'escape'); assert.equal(app.document.activeElement?.id, 'showButton');
});
test('dialog fallback continues if Show is disabled or cannot accept focus', () => {
  for (const failure of ['disabled', 'unfocusable']) {
    const app = setup(); openEditorDialog(app, 'resetDialog'); app.resize(393, 252);
    if (failure === 'disabled') app.el('showButton').disabled = true; else app.el('showButton').focus = () => {};
    dismissDialog(app, 'resetDialog', 'escape'); assert.equal(app.document.activeElement?.id, 'helpButton');
    assert.equal(active(app), false);
  }
});
test('delayed close cleanup does not steal a newer valid editor focus', () => {
  const app = setup('en', {deferDialogClose:true}); openEditorDialog(app, 'resetDialog'); app.resize(393, 252);
  dismissDialog(app, 'resetDialog', 'escape'); app.el('messageInput').focus(); app.flushCloseEvents();
  assert.equal(app.document.activeElement?.id, 'messageInput');
});
test('delayed close cleanup does not steal focus from a newer dialog', () => {
  const app = setup('en', {deferDialogClose:true}); openEditorDialog(app, 'resetDialog'); app.resize(393, 252);
  dismissDialog(app, 'resetDialog', 'escape'); openEditorDialog(app, 'helpDialog'); const current = app.document.activeElement;
  app.flushCloseEvents(); assert.equal(app.el('helpDialog').open, true); assert.ok(app.document.activeElement === current, 'newer focus is preserved');
  dismissDialog(app, 'helpDialog', 'close'); app.flushCloseEvents(); assert.equal(app.document.activeElement?.id, 'helpButton');
});
test('a queued close cannot clear the current opener of the same reopened dialog', () => {
  const app = setup('en', {deferDialogClose:true}); openEditorDialog(app, 'helpDialog'); dismissDialog(app, 'helpDialog', 'close');
  openEditorDialog(app, 'helpDialog'); const current = app.document.activeElement; app.flushCloseEvents();
  assert.equal(app.el('helpDialog').open, true); assert.ok(app.document.activeElement === current, 'newer focus is preserved');
  dismissDialog(app, 'helpDialog', 'close'); app.flushCloseEvents(); assert.equal(app.document.activeElement?.id, 'helpButton');
});
test('a child click with out-of-dialog keyboard coordinates is not a backdrop dismissal', () => {
  const app = setup(); openEditorDialog(app, 'helpDialog');
  app.el('helpDialog').querySelector('.dialog-body').dispatch('click', {clientX:-1,clientY:-1});
  assert.equal(app.el('helpDialog').open, true);
});


for (const language of ['ja', 'en']) {
  test(`${language}: short message stays on one line, explicit newline wraps`, () => {
    const app=setup(language,{width:250,height:180});
    app.input(app.el('messageInput'),'ここです');
    assert.equal(app.el('previewMessage').style.whiteSpace,'nowrap');
    app.input(app.el('messageInput'),'受付\nこちら');
    assert.equal(app.el('previewMessage').style.whiteSpace,'pre-wrap');
    app.input(app.el('messageInput'),'W'.repeat(60));
    assert.equal(app.el('previewMessage').style.whiteSpace,'pre-wrap');
  });
  test(`${language}: saved signals persist, apply their colors, and remove only after confirmation`, () => {
    const app=setup(language);
    app.input(app.el('messageInput'),'Gate A');app.run("setColor('#ffd400')");
    app.el('saveSignalButton').click();
    assert.equal(app.run('state.savedSignals.length'),1);
    app.el('saveSignalButton').click();
    assert.equal(app.run('state.savedSignals.length'),1,'duplicates are ignored');
    app.input(app.el('messageInput'),'Gate B');app.run("setColor('#1769d1')");
    app.el('saveSignalButton').click();
    assert.equal(app.run('state.savedSignals.length'),2);
    app.document.querySelector('.saved-apply').click();
    assert.equal(app.el('messageInput').value,'Gate A');
    assert.equal(app.run('state.color'),'#ffd400');
    const reloaded=setup(language,{storage:[...app.storage]});
    assert.equal(reloaded.run('state.savedSignals.length'),2);
    reloaded.document.querySelector('.saved-remove').click();
    assert.equal(reloaded.el('removeSavedDialog').open,true);
    reloaded.el('removeSavedDialog').querySelector('[data-i18n="cancel"]').click();
    assert.equal(reloaded.run('state.savedSignals.length'),2);
    reloaded.document.querySelector('.saved-remove').click();
    reloaded.el('removeSavedConfirmButton').click();
    assert.equal(reloaded.run('state.savedSignals.length'),1);
    const resetReloaded=setup(language,{storage:[...reloaded.storage]});
    resetReloaded.el('mobileResetButton').click();
    assert.equal(resetReloaded.el('resetDialog').open,true);
    resetReloaded.el('resetConfirmButton').click();
    assert.equal(resetReloaded.run('state.savedSignals.length'),0);
    assert.equal(resetReloaded.el('qrInput').value,'');
  });
  test(`${language}: saved signals cap at three without changing the selected flashing mode`, () => {
    const app=setup(language);
    for(let i=0;i<3;i++){app.input(app.el('messageInput'),'Gate '+i);app.el('saveSignalButton').click();}
    assert.equal(app.run('state.savedSignals.length'),3);
    assert.equal(app.el('saveSignalButton').disabled,true);
    assert.equal(app.document.querySelectorAll('.saved-item').length,3);
  });
  test(`${language}: QR paste works without uploading and preserves content on denial`, async () => {
    let permitted=true;
    const app=setup(language,{navigator:{clipboard:{readText:async()=>{if(!permitted)throw Error('denied');return 'https://example.test/local';}}}});
    app.el('qrModeButton').click();
    app.el('pasteQrButton').click();await app.settle();
    assert.equal(app.el('qrInput').value,'https://example.test/local');
    assert.equal(app.run('state.qrText'),'https://example.test/local');
    permitted=false;app.el('pasteQrButton').click();await app.settle();
    assert.equal(app.el('qrInput').value,'https://example.test/local');
    assert.match(app.el('statusLine').textContent,/clipboard|クリップボード/);
  });
  test(`${language}: stage notifications are shown on the display, then dismissed`, async () => {
    const app=setup(language);await open(app);
    app.run('showStatus("example warning","warn")');
    assert.equal(app.el('stageNotice').hidden,false);
    assert.equal(app.el('stageNotice').textContent,'example warning');
    assert.equal(app.el('statusLine').textContent,'');
    app.flushTimers();
    assert.equal(app.el('stageNotice').hidden,true);
  });
}
test('important fullscreen warnings are not replaced by later successful wake feedback', async () => {
  const app=setup('ja');await open(app);
  app.run('showStatus("fullscreen is unavailable","warn")');
  app.run('showStatus("wake lock active")');
  assert.equal(app.el('stageNotice').textContent,'fullscreen is unavailable');
  assert.equal(app.el('stageNotice').dataset.tone,'warn');
  app.flushTimers();
  assert.equal(app.el('stageNotice').hidden,true);
});
test('mobile action bar uses visual viewport occlusion only while editing', () => {
  const app=setup('ja',{viewportWidth:393,viewportHeight:800});
  app.window.visualViewport={height:460,offsetTop:0};
  app.el('messageInput').focus();
  app.run('updateKeyboardOffset()');
  assert.equal(app.document.documentElement.style['--keyboard-offset'],'340px');
  assert.equal(app.el('showButton').closest('.action-row').style.bottom,'340px');
  app.resize(1184,800);
  app.run('updateKeyboardOffset()');
  assert.equal(app.document.documentElement.style['--keyboard-offset'],'0px');
  assert.equal(app.el('showButton').closest('.action-row').style.bottom,'');
});

test('invalid stored values are sanitized without crashing or activating flashing', () => {
  const corrupt = {mode:'unknown',message:999,qrText:{url:'https://example.test'},color:'not-a-color',flash:'invalid',flashAcknowledged:'yes',language:'de',
    savedSignals:[{message:'valid',color:'#ffd400'},{message:'<img src=x>',color:'red'},{message:'',color:'#101110'}]};
  const app=setup('ja',{storage:[['signal-screen:v1',JSON.stringify(corrupt)]]});
  assert.equal(app.run('state.mode'),'message');
  assert.equal(app.run('state.message'),'ここです');
  assert.equal(app.run('state.qrText'),'');
  assert.equal(app.run('state.color'),'#101110');
  assert.equal(app.run('state.flash'),'steady');
  assert.equal(app.run('state.flashAcknowledged'),false);
  assert.equal(app.run('state.savedSignals.length'),1);
  assert.equal(app.run('state.savedSignals[0].message'),'valid');
});
test('saved input is limited to textarea length when the browser restores oversized storage', () => {
  const saved={message:'X'.repeat(100000),qrText:'z'.repeat(10000),savedSignals:[{message:'safe',color:'#101110'}]};
  const app=setup('en',{storage:[['signal-screen:v1',JSON.stringify(saved)]]});
  assert.equal(app.el('messageInput').value.length,60);
  assert.equal(app.el('qrInput').value.length,300);
  assert.equal(app.run('state.savedSignals.length'),1);
});
test('QR paste refuses oversized UTF-8 data without discarding the current QR', async () => {
  const app=setup('ja',{navigator:{clipboard:{readText:async()=> 'あ'.repeat(101)}}});
  app.el('qrModeButton').click();app.input(app.el('qrInput'),'https://example.test/preserved');
  app.el('pasteQrButton').click();await app.settle();
  assert.equal(app.el('qrInput').value,'https://example.test/preserved');
  assert.equal(app.run('state.qrText'),'https://example.test/preserved');
});
test('late fullscreen completion leaves manually hidden controls hidden', async () => {
  const app=setup();
  let finish;
  app.document.documentElement.requestFullscreen=()=>new Promise(done=>{finish=done;});
  await open(app);
  app.el('stageSurface').click();
  assert.equal(app.el('stageUi').classList.contains('hidden'),true);
  finish();await app.settle();
  assert.equal(app.el('stageUi').classList.contains('hidden'),true);
});

test('delayed clipboard read cannot overwrite text after leaving QR mode', async () => {
  let resolve;const app=setup('en',{navigator:{clipboard:{readText:()=>new Promise(done=>{resolve=done;})}}});
  app.el('qrModeButton').click();app.input(app.el('qrInput'),'original');app.el('pasteQrButton').click();
  app.el('messageModeButton').click();resolve('should not replace');await app.settle();
  assert.equal(app.el('qrInput').value,'original');
  assert.equal(app.run('state.qrText'),'original');
});
test('saved signal message is inserted as text, not interpreted as HTML', () => {
  const app=setup('en',{storage:[['signal-screen:v1',JSON.stringify({savedSignals:[{message:'<img src=x>',color:'#ffd400'}]})]]});
  assert.equal(app.document.querySelector('.saved-text').textContent,'<img src=x>');
  assert.equal(app.document.querySelector('.saved-text').querySelector('img'),null);
});

test('message input precedes the add and replacement controls', () => {
  const app=setup('ja');
  const field=app.document.querySelector('.panel-body');
  assert.ok(field.children.indexOf(app.el('messageField'))<field.children.indexOf(app.el('quickField')));
});


for (const language of ['ja','en']) {
  test(language + ': fresh defaults and accessible editor controls follow the locale', () => {
    const app = setup(language);
    const ja = language === 'ja';
    assert.equal(app.el('messageInput').value, ja ? 'ここです' : 'HERE');
    assert.equal(app.document.querySelector('.mode-switch').getAttribute('aria-label'), ja ? '表示モード' : 'Display mode');
    assert.equal(app.document.querySelector('.color-button').getAttribute('aria-label'), ja ? '黒' : 'Black');
    assert.equal(app.document.querySelector('.arrow').getAttribute('aria-label'), ja ? '左矢印に置き換え' : 'Replace with left arrow');
    for (const close of app.document.querySelectorAll('.dialog-close')) assert.equal(close.getAttribute('aria-label'), ja ? '閉じる' : 'Close');
    const reloaded = setup(language, {storage:[['signal-screen:v1',JSON.stringify({message:'集合 A'})]]});
    assert.equal(reloaded.el('messageInput').value, '集合 A', 'never translate entered content');
  });
  test(language + ': About is the final Help item; the repository link cannot join stage focus', async () => {
    const app = setup(language);
    const footer = app.document.querySelector('footer');
    assert.equal(app.document.querySelector('header').querySelector('#versionBadge'), null);
    assert.equal(footer.querySelector('#footerVersion')?.textContent, 'v'+require('../app.config.json').version);
    assert.equal(footer.querySelector('a').getAttribute('href'), 'https://github.com/ttomohisa/htmlapps-signal-screen');
    const about = app.el('helpDialog').querySelector('.dialog-body').children.at(-1);
    assert.equal(about.classList.contains('build-details'), true);
    assert.equal(about.querySelector('#aboutTitle').textContent, language==='ja'?'アプリ情報':'About this app');
    assert.equal(about.querySelector('#buildVersion').textContent, require('../app.config.json').version);
    assert.match(about.querySelector('#builtAt').textContent,/^\d{4}-\d\d-\d\d \d\d:\d\d UTC$/);
    assert.match(about.textContent,/QRCode for JavaScript/);
    await open(app);
    assert.equal(footer.inert, true);
    app.el('stageCloseButton').click(); await app.settle();
    assert.equal(footer.inert, false);
  });
}
test('a restored non-steady setting without acknowledgement cannot bypass first-use confirmation', () => {
  const app=setup('ja',{storage:[['signal-screen:v1',JSON.stringify({flash:'slow',flashAcknowledged:false})]]});
  assert.equal(app.run('state.flash'),'steady');
  app.document.querySelector('[data-flash="slow"]').click();
  assert.equal(app.el('flashConfirmDialog').open,true);
});
test('deferred QR paste does not replace newer manual input or a reset session', async () => {
  for (const action of ['edit','reset','stage','leave-and-return','newer-paste']) {
    let resolve;
    const app=setup('en',{navigator:{clipboard:{readText:()=>new Promise(done=>{resolve=done;})}}});
    app.el('qrModeButton').click(); app.input(app.el('qrInput'),'A');
    app.el('pasteQrButton').click(); const first=resolve;
    if(action==='edit')app.input(app.el('qrInput'),'B');
    if(action==='reset'){app.el('resetButton').click();app.el('resetConfirmButton').click();app.el('qrModeButton').click();}
    if(action==='stage')await open(app);
    if(action==='leave-and-return'){app.el('messageModeButton').click();app.el('qrModeButton').click();}
    if(action==='newer-paste'){app.el('pasteQrButton').click();resolve('B');await app.settle();}
    const expected=action==='reset'?'':(action==='edit'||action==='newer-paste')?'B':'A';
    first('late'); await app.settle();
    assert.equal(app.el('qrInput').value,expected,action);
    assert.equal(app.run('state.qrText'),expected,action);
  }
});
test('whitespace-only clipboard text preserves the QR; surrounding whitespace cannot truncate it on reload', async () => {
  let text=' \n ';
  const app=setup('en',{navigator:{clipboard:{readText:async()=>text}}});
  app.el('qrModeButton').click();app.input(app.el('qrInput'),'original');app.el('pasteQrButton').click();await app.settle();
  assert.equal(app.el('qrInput').value,'original');
  text='  '+'A'.repeat(300)+'\n';
  app.el('pasteQrButton').click();await app.settle();
  const reloaded=setup('en',{storage:[...app.storage]});
  assert.equal(reloaded.el('qrInput').value.trim(),'A'.repeat(300));
});


const storageKey = 'signal-screen:v1';
const qrStorageKey = 'signal-screen:qr:v1';
const persisted = app => ({...JSON.parse(app.storage.get(storageKey)),...JSON.parse(app.storage.get(qrStorageKey)||'{}')});
const drafts = [
  {message:'Gate A', color:'#ffd400'},
  {message:'集合 B\n→', color:'#1769d1'},
  {message:'Gate C', color:'#0a7a45'}
];
const testInput = (app,selection) => app.document.querySelector(selection);
const rightArrow = app=>testInput(app,'.arrow[data-value="→"]');
const seed = extra => [[storageKey,JSON.stringify({savedSignals:drafts,...extra})]];
test('every direction is a one-tap preset that replaces the entire draft', () => {
  const app=setup('ja'), input=app.el('messageInput');
  assert.equal(app.el('arrowOnlyButton'),null,'no alternate mode or toggle');
  for(const [index,direction] of ['←','↑','↓','→'].entries()){
    const inputButton=app.document.querySelectorAll('.arrow')[index];
    for(const previous of ['','集合 A','集合 A\nGate B','😀'.repeat(30)]){
      app.input(input,previous);inputButton.click();
      assert.equal(input.value,direction);assert.equal(persisted(app).message,direction);
      assert.equal(app.el('previewMessage').textContent,direction);
    }
  }
  rightArrow(app).click();
  const reopened=setup('ja',{storage:[...app.storage]});assert.equal(reopened.el('messageInput').value,'→');
  testInput(app,'.preset').click();assert.equal(input.value,'ここです','word preset also replaces the message');
});

test('quick presets do not interrupt an ongoing composition',()=>{
  const app=setup('ja'), field=app.el('messageInput');
  field.dispatch('compositionstart');app.input(field,'しゅうごう');
  rightArrow(app).click();testInput(app,'.preset').click();
  assert.equal(field.value,'しゅうごう');assert.equal(persisted(app).message,'ここです');
  field.value='集合';field.dispatch('compositionend');rightArrow(app).click();
  assert.equal(field.value,'→');assert.equal(persisted(app).message,'→');
});

for (const language of ['ja','en']) {
  test(language+': cycle saved signs manually without editing, wrapping in either direction',async ()=>{
    const app=setup(language,{storage:seed({message:'Meeting point',color:'#ffffff'})});
    await open(app);
    assert.equal(app.el('stageSaved').hidden,false);assert.equal(app.el('stageText').textContent,'Meeting point');
    app.el('stageSavedNext').click();assert.equal(app.el('stageText').textContent,'Gate A');
    assert.equal(app.el('stageSurface').style['--stage-bg'],'#ffd400');
    assert.equal(app.el('stageSurface').style['--stage-fg'],'#111111');
    assert.equal(app.el('stageSavedPosition').textContent,'1 / 3');
    app.el('stageSavedPrev').click();assert.equal(app.el('stageText').textContent,'Gate C');
    app.el('stageSavedNext').click();app.el('stageSavedNext').click();assert.equal(app.el('stageText').textContent,'集合 B\n→');
    app.resize(414,320); app.frame(10);
    assert.equal(app.el('stageText').textContent,'集合 B\n→','resize must not restore the editor text');
    assert.equal(app.el('messageInput').value,'Meeting point');
    assert.equal(app.el('previewMessage').textContent,'Meeting point');
    assert.equal(persisted(app).message,'Meeting point');assert.equal(persisted(app).color,'#ffffff');
    app.el('stageCloseButton').click();await app.settle();
    assert.equal(app.document.activeElement.id,'showButton');await open(app);
    assert.equal(app.el('stageText').textContent,'Meeting point','override is session-only');
  });
}
test('opening a sign matching a saved entry selects its position without mutating the editor',async ()=>{
  const app=setup('en',{storage:seed(drafts[1])});
  await open(app);assert.equal(app.el('stageSavedPosition').textContent,'2 / 3');
  app.el('stageSavedNext').click();assert.equal(app.el('stageText').textContent,'Gate C');
});

test('saved switches are hidden and inert during QR display even if saved entries exist',async()=>{
  const app=setup('en',{storage:seed({mode:'qr',qrText:'Collection A'})});
  await open(app);const qr=app.el('stageQr').innerHTML;
  assert.ok(qr.includes('<svg'));
  assert.equal(app.el('stageSaved').hidden,true);
  app.el('stageSavedNext').click();assert.equal(app.el('stageQr').innerHTML,qr);
  const press=key=>app.document.dispatch('keydown',{key});
  press('Tab');assert.equal(app.document.activeElement.id,'stageCloseButton');
  assert.equal(app.el('stageFlashButton').hidden,true);
});
test('saved switch is steady even if the editor is set to flash and does not use or set consent', async () => {
  const app=setup('en',{storage:seed({message:'Gate A',flash:'steady',flashAcknowledged:false})});
  await open(app);
  // Simulate a previously acknowledged mode without starting real or mocked flashing.
  app.run('state.flash="slow"');
  app.el('stageSurface').classList.add('flash-off');
  app.el('stageSavedNext').click();
  assert.equal(app.el('stageSurface').classList.contains('flash-off'),false);
  assert.equal(app.el('stageModeChip').textContent,'Steady');
  assert.equal(app.run('state.flash'),'slow');
  assert.equal(persisted(app).flashAcknowledged,false);
  app.el('stageFlashButton').click();assert.equal(app.el('flashConfirmDialog').open,true);
  app.el('flashCancelButton').click();assert.equal(app.el('stageModeChip').textContent,'Steady');
});
test('one saved sign gives one switch button; zero saved signs gives none',async()=>{
  for(const savedSignals of [[],drafts.slice(0,1)]){
    const app=setup('ja',{storage:seed({savedSignals,message:'Gate B'})});
    await open(app);
    assert.equal(app.el('stageSaved').hidden,savedSignals.length===0);
    if(!savedSignals.length)continue;
    assert.equal(app.el('stageSavedPrev').hidden,true);app.el('stageSavedNext').click();assert.equal(app.el('stageText').textContent,'Gate A');
  }
});

const setRemember=(app,checked)=>{const box=app.el('rememberQr');box.checked=checked;box.dispatch('change');};
test('temporary QR clears the older stored text, stays usable in this tab, and is absent on reload',async()=>{
  const app=setup('ja',{storage:seed({mode:'qr',qrText:'https://example.test/remembered'})});
  assert.equal(app.el('rememberQr').checked,true);
  setRemember(app,false);
  assert.equal(app.el('qrInput').value,'https://example.test/remembered');
  assert.equal(persisted(app).qrText,'');assert.equal(persisted(app).rememberQr,false);
  app.input(app.el('qrInput'),'集合 A');await open(app);
  assert.equal(app.el('stageQr').innerHTML.includes('<svg'),true);
  app.el('stageCloseButton').click();await app.settle();
  app.el('messageModeButton').click();app.el('languageButton').click();
  assert.equal(persisted(app).qrText,'', 'unrelated saves may not serialize in-memory QR');
  const reload=setup('ja',{storage:[...app.storage]});reload.el('qrModeButton').click();
  assert.equal(reload.el('rememberQr').checked,false);assert.equal(reload.el('qrInput').value,'');assert.equal(reload.el('showButton').disabled,true);
  assert.equal(reload.run('state.savedSignals.length'),3);
  app.el('qrModeButton').click();setRemember(app,true);
  assert.equal(persisted(app).qrText,'集合 A','saving it again is an explicit choice');
});

test('clear removes only QR, invalidates late Paste, and preserves storage preference and other settings',async()=>{
  let resolve;
  const app=setup('en',{storage:seed({mode:'qr',qrText:'before',rememberQr:false,message:'Meet',color:'#1769d1',language:'ja'}),
    navigator:{clipboard:{readText:()=>new Promise(done=>{resolve=done})}}});
  app.input(app.el('qrInput'),'now');
  app.el('pasteQrButton').click();app.el('clearQrButton').click();resolve('stale');await app.settle();
  assert.equal(app.el('qrInput').value,'');assert.equal(app.el('stageQr').innerHTML,'');assert.equal(app.el('qrPreview').innerHTML,'');
  assert.equal(app.el('showButton').disabled,true);
  assert.deepEqual(persisted(app),{mode:'qr',message:'Meet',qrText:'',rememberQr:false,color:'#1769d1',flash:'steady',flashAcknowledged:false,language:'ja',savedSignals:drafts});
});

test('temporary mode invalidates a clipboard request already pending before a storage preference change',async()=>{
  let end;
  const app=setup('en',{storage:seed({mode:'qr',qrText:'first'}),navigator:{clipboard:{readText:()=>new Promise(r=>{end=r;})}}});
  app.el('pasteQrButton').click();setRemember(app,false);end('old permission response');await app.settle();
  assert.equal(app.el('qrInput').value,'first');assert.equal(persisted(app).qrText,'');
  app.el('pasteQrButton').click();end('new temporary text');await app.settle();
  assert.equal(app.el('qrInput').value,'new temporary text');assert.equal(persisted(app).qrText,'');
});

test('stale in-memory QR is not revived by a write after another tab clears or stops saving QR',()=>{
  for(const rememberQr of [true,false]){
    const app=setup('en',{storage:seed({mode:'qr',qrText:'before'})});
    app.storage.set(qrStorageKey,JSON.stringify({qrText:'',rememberQr}));
    app.el('messageModeButton').click();app.input(app.el('messageInput'),'Gate A');app.el('qrModeButton').click();
    assert.equal(persisted(app).qrText,'');assert.equal(persisted(app).rememberQr,rememberQr);
    if(!rememberQr){app.input(app.el('qrInput'),'new temporary QR');assert.equal(persisted(app).qrText,'');}
  }
});
test('turning off QR storage is not silently undone by all-settings Reset',()=>{
  const app=setup('ja',{storage:seed({mode:'qr',qrText:'before',rememberQr:false})});
  app.el('resetButton').click();app.el('resetConfirmButton').click();
  assert.equal(app.el('rememberQr').checked,false);assert.equal(persisted(app).rememberQr,false);
});
test('QR deletion reports storage failures without discarding the rest of the editor',()=>{
  const app=setup('en',{storage:seed({mode:'qr',qrText:'before',message:'Here'})});
  app.globals.localStorage.setItem=()=>{throw Error('unavailable')};
  setRemember(app,false);
  assert.equal(app.el('qrInput').value,'before');assert.match(app.el('statusLine').textContent,/could not|couldn.t/i);
  app.el('clearQrButton').click();assert.equal(app.el('qrInput').value,'');assert.equal(app.el('messageInput').value,'Here');
  assert.match(app.el('statusLine').textContent,/could not|couldn.t/i);
});


test('a draft edit preserves signals and unrelated settings from another tab',()=>{
  const app=setup();
  const entry={message:'Second tab',color:'#ffd400'};
  const updated={...persisted(app),color:'#1769d1',savedSignals:[entry]};
  app.storage.set(storageKey,JSON.stringify(updated));
  app.input(app.el('messageInput'),'First tab');
  assert.deepEqual(persisted(app).savedSignals,[entry]);
  assert.equal(persisted(app).color,updated.color);
  assert.equal(persisted(app).message,'First tab');
  app.el('saveSignalButton').click();
  assert.equal(persisted(app).savedSignals.length,2);
});
test('stale removal and reset cannot discard another tab’s changes',()=>{
  const app=setup('en',{storage:seed({savedSignals:drafts.slice(0,2)})});
  app.document.querySelector('.saved-remove').click();
  const updated={...persisted(app),savedSignals:drafts.slice(1)};
  app.storage.set(storageKey,JSON.stringify(updated));
  app.el('removeSavedConfirmButton').click();
  assert.deepEqual(persisted(app).savedSignals,updated.savedSignals);
  app.el('resetButton').click();
  app.storage.set(storageKey,JSON.stringify({...updated,message:'Later'}));
  app.el('resetConfirmButton').click();
  assert.equal(app.el('resetSaveError').hidden,false);
  assert.equal(persisted(app).message,'Later');
  assert.deepEqual(persisted(app).savedSignals,updated.savedSignals);
});
test('a failed draft can be retried and a failed reset keeps the editor',()=>{
  const app=setup();
  const store=app.globals.localStorage,write=store.setItem;
  store.setItem=()=>{throw Error('unavailable');};
  app.input(app.el('messageInput'),'Retry me');
  assert.equal(app.el('editorSaveError').hidden,false);
  store.setItem=write;
  app.el('retryEditorSave').click();
  assert.equal(app.el('editorSaveError').hidden,true);
  assert.equal(persisted(app).message,'Retry me');
  store.setItem=()=>{throw Error('unavailable');};
  app.el('resetButton').click();
  app.el('resetConfirmButton').click();
  assert.equal(app.el('resetDialog').open,true);
  assert.equal(app.el('resetSaveError').hidden,false);
  assert.equal(app.el('messageInput').value,'Retry me');
  assert.equal(persisted(app).message,'Retry me');
});

test('QR-only writes do not revert newer editor settings from another tab',()=>{
  const app=setup('en',{storage:seed({mode:'qr',qrText:'before'})});
  const newerEditor={...JSON.parse(app.storage.get(storageKey)),message:'Another tab',color:'#1769d1',savedSignals:[{message:'Gate A',color:'#ffd400'}]};
  app.storage.set(storageKey,JSON.stringify(newerEditor));
  setRemember(app,false);app.el('clearQrButton').click();
  const editor=JSON.parse(app.storage.get(storageKey));
  assert.equal(editor.message,newerEditor.message);assert.deepEqual(editor.savedSignals,newerEditor.savedSignals);
});
test('legacy QR migrates out of settings and its record is untouched by an editor write',()=>{
  const app=setup('en',{storage:seed({mode:'qr',qrText:'before'})});
  const key='signal-screen:qr:v1';
  assert.equal(app.el('qrInput').value,'before');
  const qr=app.storage.get(key);
  assert.deepEqual(JSON.parse(qr),{rememberQr:true,qrText:'before'});
  assert.ok(!('qrText' in JSON.parse(app.storage.get(storageKey))));
  app.el('messageModeButton').click();app.input(app.el('messageInput'),'Gate A');
  assert.equal(app.storage.get(key),qr);
});

test('typing a QR with storage blocked keeps it usable and reports the save failure',()=>{
  const app=setup('en',{storage:seed({mode:'qr',qrText:'before'})});
  app.globals.localStorage.setItem=()=>{throw Error('unavailable')};
  app.input(app.el('qrInput'),'Gate A');
  assert.equal(app.el('showButton').disabled,false);
  assert.match(app.el('statusLine').textContent,/could not/i);
});

(async () => { let failed = 0; for (const {name,body} of tests) { try { await body(); console.log('ok - '+name); } catch (error) { failed++; console.error('not ok - '+name+'\n'+error.stack); } } console.log(`${tests.length-failed}/${tests.length} passed`); process.exitCode = failed ? 1 : 0; })();
