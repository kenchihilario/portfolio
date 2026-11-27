(function(){
  var btns = [].slice.call(document.querySelectorAll('.snd-btn'));
  var docEl = document.documentElement;
  var ctx = null, master, fxBus, bgBus, echo, on = true, armed = false, timer = null, nextT = 0, step = 0;
  try{ if(localStorage.getItem('kh-sound') === 'off') on = false; }catch(e){}

  function ensure(){
    if(ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = .9; master.connect(comp);
    fxBus = ctx.createGain(); fxBus.gain.value = .5; fxBus.connect(master);
    bgBus = ctx.createGain(); bgBus.gain.value = 0; bgBus.connect(master);

    echo = ctx.createDelay(1); echo.delayTime.value = .34;
    var fb = ctx.createGain(); fb.gain.value = .38;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(bgBus);
    return ctx;
  }
  function dayMode(){ return docEl.getAttribute('data-mode') === 'light'; }

  function env(g, t, a, d, peak){ g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  var FILES = {click:'click', hop:'hop', cut:'cut', restore:'restore', deliver:'deliver', drop:'drop', chime:'tap'};
  var LEVEL = {click:.5, hop:.25, cut:.7, restore:.6, deliver:.55, drop:.55, chime:.45};
  var bufs = {}, loading = null;
  function loadAll(){
    if(loading) return loading;
    loading = Promise.all(Object.keys(FILES).map(function(k){
      return fetch('assets/audio/' + FILES[k] + '.mp3').then(function(r){ return r.arrayBuffer(); })
        .then(function(a){ return ctx.decodeAudioData(a); })
        .then(function(b){ bufs[k] = b; }).catch(function(){});
    }));
    return loading;
  }
  function play(name){
    if(!on || !ctx || ctx.state !== 'running' || !bufs[name]) return;
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = bufs[name]; g.gain.value = LEVEL[name] || .5;
    s.connect(g); g.connect(fxBus); s.start();
  }
  function chime(){ loadAll().then(function(){ play('chime'); }); }

  var DARK_ROOTS = [55, 43.65, 65.41, 49], DARK_CH = [[220,261.63,329.63],[174.61,220,261.63],[196,261.63,329.63],[196,246.94,293.66]];
  var PENT = [523.25, 587.33, 659.25, 783.99, 880, 1046.5], DAY_ROOTS = [65.41, 55, 87.31, 98];
  var DAY_PAT = [0,2,3,-1,4,3,2,-1, 0,2,4,5,4,3,2,1];
  var DARK_PINGS = [880, 1046.5, 1318.5, 784, 1174.7];
  function pad(f, t, dur, peak){
    [0, 1.004].forEach(function(m){
      var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * (m || 1);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + dur * .4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bgBus); o.start(t); o.stop(t + dur + .1);
    });
  }
  function mus(f, t, d, type, peak, send){
    var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; env(g, t, .01, d, peak);
    o.connect(g); g.connect(bgBus); if(send){ var s = ctx.createGain(); s.gain.value = .5; g.connect(s); s.connect(echo); }
    o.start(t); o.stop(t + d + .05);
  }
  function stepDark(i, t){
    var bar = Math.floor(i / 8) % 4, k = i % 8;
    if(k === 0){ mus(DARK_ROOTS[bar], t, 3.2, 'sine', .55); DARK_CH[bar].forEach(function(f){ pad(f, t, 3.6, .035); }); }
    if(i % 16 === 6){ mus(DARK_PINGS[Math.floor(i / 16) % DARK_PINGS.length], t, 1.3, 'sine', .09, true); }
    if(k % 2 === 1 && k !== 7){ mus(1900, t, .03, 'square', .012); }
  }
  function stepDay(i, t){
    var bar = Math.floor(i / 8) % 4, k = i % 16, n = DAY_PAT[k];
    if(i % 8 === 0) mus(DAY_ROOTS[bar], t, 1.4, 'sine', .4);
    if(n >= 0) mus(PENT[n] * (bar === 2 ? .75 : 1), t, .42, 'triangle', .12, true);
    if(i % 4 === 2) mus(PENT[(n + 2 + 6) % 6] * 2, t + .02, .2, 'sine', .03);
  }
  function sched(){
    if(!ctx || ctx.state !== 'running') return;
    var day = dayMode(), sd = day ? .326 : .43;
    if(nextT < ctx.currentTime) nextT = ctx.currentTime + .05;
    while(nextT < ctx.currentTime + .5){ (day ? stepDay : stepDark)(step, nextT); nextT += sd; step++; }
  }
  function startMusic(){
    if(!ctx || timer) return;
    nextT = ctx.currentTime + .1; step = 0;
    timer = setInterval(sched, 120);
    bgBus.gain.cancelScheduledValues(ctx.currentTime); bgBus.gain.setTargetAtTime(.2, ctx.currentTime, .8);
  }
  function stopMusic(){
    if(!ctx) return;
    bgBus.gain.cancelScheduledValues(ctx.currentTime); bgBus.gain.setTargetAtTime(0, ctx.currentTime, .25);
    if(timer){ var t = timer; timer = null; setTimeout(function(){ clearInterval(t); }, 900); }
  }

  function paint(){
    btns.forEach(function(b){
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var l = b.querySelector('.snd-lab'); if(l) l.textContent = on ? 'Sound on' : 'Sound off';
    });
  }
  function arm(first){
    if(!ensure()) return;
    var go = function(){ if(on){ startMusic(); loadAll(); if(first) chime(); } };
    if(ctx.state === 'suspended') ctx.resume().then(go).catch(function(){}); else go();
  }
  function firstGesture(){
    if(armed) return; armed = true;
    ['pointerdown','keydown','touchstart'].forEach(function(ev){ window.removeEventListener(ev, firstGesture, true); });
    arm(true);
  }
  ['pointerdown','keydown','touchstart'].forEach(function(ev){ window.addEventListener(ev, firstGesture, true); });
  btns.forEach(function(b){
    b.addEventListener('click', function(e){
      e.stopPropagation();
      on = !on; try{ localStorage.setItem('kh-sound', on ? 'on' : 'off'); }catch(_){}
      paint(); armed = true;
      if(!ensure()) return;
      if(on){ ctx.resume().then(function(){ startMusic(); chime(); }); } else { stopMusic(); }
    });
  });
  document.addEventListener('visibilitychange', function(){
    if(!ctx) return;
    if(document.hidden) ctx.suspend(); else if(on) ctx.resume();
  });

  var TARGET = 'a,button,[role="button"],.kh-pj,.kh-tool,.ifc';
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest(TARGET); if(t && !t.classList.contains('snd-btn') && !t.classList.contains('mode-btn')) play('click');
  });

  window.khAudio = { play: play, isOn: function(){ return on; } };
  paint();
})();
