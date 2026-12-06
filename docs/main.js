/* Lahmim Ops — interactions du site (FR / EN) */
(function () {
  'use strict';

  var doc = document.documentElement;
  doc.classList.add('js');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var DICT = window.LAHMIM_I18N || {};
  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ================= Langue ================= */
  var LANG_KEY = 'lahmim-lang';
  var lang = 'fr';
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function t(key, vars) {
    var s = (DICT[lang] && DICT[lang][key] !== undefined) ? DICT[lang][key] : (DICT.fr && DICT.fr[key]);
    if (typeof s === 'string' && vars) s = s.replace(/\{(\w+)\}/g, function (m, v) { return vars[v] !== undefined ? vars[v] : m; });
    return s;
  }
  function setMeta(sel, attr, value) { var el = document.querySelector(sel); if (el) el.setAttribute(attr, value); }

  var onLangChange = []; // les composants s'abonnent pour se retraduire

  function applyLang(next, animate) {
    lang = DICT[next] ? next : 'fr';
    doc.lang = lang;
    $$('[data-i18n]').forEach(function (el) { var v = t(el.getAttribute('data-i18n')); if (typeof v === 'string') el.textContent = v; });
    $$('[data-i18n-html]').forEach(function (el) { var v = t(el.getAttribute('data-i18n-html')); if (typeof v === 'string') el.innerHTML = v; });
    $$('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var p = pair.split(':'); if (p.length === 2) el.setAttribute(p[0].trim(), t(p[1].trim()));
      });
    });
    document.title = t('meta.title');
    setMeta('meta[name="description"]', 'content', t('meta.description'));
    setMeta('meta[property="og:title"]', 'content', t('meta.ogTitle'));
    setMeta('meta[property="og:description"]', 'content', t('meta.ogDescription'));
    setMeta('meta[property="og:locale"]', 'content', lang === 'fr' ? 'fr_FR' : 'en_US');
    setMeta('meta[property="og:locale:alternate"]', 'content', lang === 'fr' ? 'en_US' : 'fr_FR');
    $$('.lang-btn').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false'); });
    onLangChange.forEach(function (fn) { fn(); });
    if (animate && !reduceMotion) {
      doc.classList.remove('lang-swap'); void doc.offsetWidth; doc.classList.add('lang-swap');
      setTimeout(function () { doc.classList.remove('lang-swap'); }, 400);
    }
  }

  // Langue de départ : ?lang= dans l'adresse, sinon le choix mémorisé, sinon le français
  var param = (new URLSearchParams(location.search).get('lang') || '').toLowerCase();
  var initial = DICT[param] ? param : (DICT[read(LANG_KEY)] ? read(LANG_KEY) : 'fr');
  lang = initial;

  $$('.lang-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.lang === lang) return;
      store(LANG_KEY, b.dataset.lang);
      applyLang(b.dataset.lang, true);
      // Garder l'adresse propre et partageable
      if (history.replaceState) {
        var u = new URL(location.href); u.searchParams.set('lang', lang); history.replaceState(null, '', u);
      }
    });
  });

  /* ================= Intro, en-tête ================= */
  var markReady = function () { doc.classList.add('ready'); };
  requestAnimationFrame(function () { requestAnimationFrame(markReady); });
  setTimeout(markReady, 120); // secours si l'onglet est en arrière-plan

  var header = document.querySelector('.site-header');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 10); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  $('year').textContent = String(new Date().getFullYear());

  /* ================= Zellige : lumière autour de la souris ================= */
  var hero = $('hero');
  var lit = document.querySelector('.zellige-lit');
  if (hero && lit && !reduceMotion) {
    if (finePointer) {
      var tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
      var step = function () {
        cx += (tx - cx) * 0.14; cy += (ty - cy) * 0.14;
        lit.style.setProperty('--mx', cx + 'px'); lit.style.setProperty('--my', cy + 'px');
        raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5) ? requestAnimationFrame(step) : null;
      };
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        tx = e.clientX - r.left; ty = e.clientY - r.top;
        if (!raf) raf = requestAnimationFrame(step);
      });
      var r0 = hero.getBoundingClientRect();
      tx = cx = r0.width * 0.72; ty = cy = r0.height * 0.3;
      step();
    } else {
      var t0 = performance.now();
      var drift = function (now) {
        var s = (now - t0) / 1000, w = hero.offsetWidth, h = hero.offsetHeight;
        lit.style.setProperty('--mx', (w * (0.5 + 0.35 * Math.sin(s * 0.35))) + 'px');
        lit.style.setProperty('--my', (h * (0.35 + 0.2 * Math.sin(s * 0.5 + 1))) + 'px');
        requestAnimationFrame(drift);
      };
      requestAnimationFrame(drift);
    }
  }

  /* ================= Titre : la phrase de l'agent change ================= */
  var rot = $('rot'), rotIndex = 0;
  function rotPhrases() { return t('hero.rot') || []; }
  onLangChange.push(function () { if (rot) rot.textContent = rotPhrases()[rotIndex % rotPhrases().length]; });
  if (rot && !reduceMotion) {
    setInterval(function () {
      if (document.hidden) return;
      rot.classList.add('out');
      setTimeout(function () {
        rotIndex = (rotIndex + 1) % rotPhrases().length;
        rot.textContent = rotPhrases()[rotIndex];
        rot.classList.remove('out');
        rot.classList.add('in-start');
        void rot.offsetWidth;
        rot.classList.remove('in-start');
      }, 520);
    }, 2800);
  }

  /* ================= Bureau : l'agent rédige, le visiteur valide ================= */
  var ticket = $('ticket');
  if (ticket) {
    var tChannel = $('tChannel'), tFrom = $('tFrom'), tIncoming = $('tIncoming');
    var tState = $('tState'), tDraft = $('tDraft'), tEdit = $('tEdit'), tApprove = $('tApprove');
    var deskCount = $('deskCount'), deskHint = $('deskHint');
    var ti = 0, approved = 0, typingTimer = null, editing = false, started = false;
    var state = 'idle'; // idle | writing | ready | editing | edited
    var hintKey = 'desk.hint';

    var tickets = function () { return t('desk.tickets') || []; };
    var countText = function () { return approved === 0 ? t('desk.count0') : approved === 1 ? t('desk.count1') : t('desk.countN', { n: approved }); };
    var stateLabel = function () {
      return { idle: t('desk.writing'), writing: t('desk.writing'), ready: t('desk.ready'), editing: t('desk.editing'), edited: t('desk.edited') }[state];
    };
    var renderStatic = function () {
      var tk = tickets()[ti];
      tChannel.textContent = tk.channel; tFrom.textContent = tk.from; tIncoming.textContent = tk.incoming;
      tState.textContent = stateLabel();
      tEdit.textContent = editing ? t('desk.done') : t('desk.edit');
      deskCount.textContent = countText();
      deskHint.textContent = t(hintKey);
    };
    var ready = function () { state = 'ready'; tState.textContent = stateLabel(); tEdit.disabled = tApprove.disabled = false; };
    var typeDraft = function () {
      var text = tickets()[ti].draft;
      clearInterval(typingTimer);
      tEdit.disabled = tApprove.disabled = true;
      state = 'writing'; tState.textContent = stateLabel();
      if (reduceMotion) { tDraft.textContent = text; ready(); return; }
      tDraft.textContent = '';
      tDraft.classList.add('typing');
      var i = 0;
      typingTimer = setInterval(function () {
        i += 2;
        tDraft.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typingTimer); tDraft.classList.remove('typing'); ready(); }
      }, 22);
    };
    var load = function () { renderStatic(); typeDraft(); };
    var stopEditing = function () {
      editing = false; state = 'edited';
      tDraft.setAttribute('contenteditable', 'false');
      renderStatic();
    };

    // Changement de langue : le message en cours est retraduit
    onLangChange.push(function () {
      if (!started) { renderStatic(); return; }
      if (editing) stopEditing();
      if (state === 'writing') { typeDraft(); renderStatic(); return; }
      tDraft.textContent = tickets()[ti].draft;
      if (state === 'edited') state = 'ready';
      renderStatic();
    });

    tEdit.addEventListener('click', function () {
      if (editing) { stopEditing(); return; }
      editing = true; state = 'editing';
      tDraft.setAttribute('contenteditable', 'true');
      tDraft.focus();
      var sel = window.getSelection(), range = document.createRange();
      range.selectNodeContents(tDraft); range.collapse(false); sel.removeAllRanges(); sel.addRange(range);
      renderStatic();
    });

    tApprove.addEventListener('click', function () {
      if (editing) stopEditing();
      tEdit.disabled = tApprove.disabled = true;
      approved++;
      hintKey = approved === 1 ? 'desk.hint1' : 'desk.hintN';
      deskCount.textContent = countText();
      deskHint.textContent = t(hintKey);
      deskCount.classList.add('bump');
      setTimeout(function () { deskCount.classList.remove('bump'); }, 600);
      ticket.classList.add('sent');
      setTimeout(function () {
        ticket.classList.add('leaving');
        setTimeout(function () {
          ticket.classList.remove('sent', 'leaving');
          ticket.classList.add('arriving');
          ti = (ti + 1) % tickets().length;
          load();
          void ticket.offsetWidth;
          ticket.classList.remove('arriving');
        }, reduceMotion ? 0 : 550);
      }, reduceMotion ? 300 : 700);
    });

    var begin = function () { if (!started) { started = true; load(); } };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { setTimeout(begin, reduceMotion ? 0 : 900); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(ticket);
    } else { begin(); }
  }

  /* ================= Secteurs : onglets ================= */
  var tabs = $$('.tab');
  var ink = document.querySelector('.tab-ink');
  var panel = $('panel-sector');
  function currentTab() { return document.querySelector('.tab[aria-selected="true"]'); }
  function placeInk(tab) {
    if (!ink || !tab) return;
    ink.style.width = tab.offsetWidth + 'px';
    ink.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
  }
  function fillPanel(tab, animate) {
    panel.innerHTML = '';
    (t('sectors.list.' + tab.dataset.sector) || []).forEach(function (txt, i) {
      var li = document.createElement('li');
      li.textContent = txt;
      if (animate) { li.className = 'pop'; li.style.animationDelay = (i * 60) + 'ms'; }
      panel.appendChild(li);
    });
  }
  function selectTab(tab, focus) {
    tabs.forEach(function (x) {
      var on = x === tab;
      x.setAttribute('aria-selected', on ? 'true' : 'false');
      x.tabIndex = on ? 0 : -1;
    });
    placeInk(tab);
    panel.setAttribute('aria-labelledby', tab.id);
    fillPanel(tab, true);
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (e.key === 'Home') { e.preventDefault(); selectTab(tabs[0], true); return; }
      if (e.key === 'End') { e.preventDefault(); selectTab(tabs[tabs.length - 1], true); return; }
      if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
  var placeCurrent = function () { placeInk(currentTab()); };
  onLangChange.push(function () { if (panel && currentTab()) { fillPanel(currentTab(), false); requestAnimationFrame(placeCurrent); } });
  window.addEventListener('resize', placeCurrent);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeCurrent);

  /* ================= Méthode : la ligne avance à l'arrivée ================= */
  var steps = document.querySelector('.steps');
  if (steps) {
    var stepItems = steps.querySelectorAll('.step');
    var lightAll = function () {
      steps.style.setProperty('--progress', '1');
      stepItems.forEach(function (s, i) { setTimeout(function () { s.classList.add('lit'); }, reduceMotion ? 0 : 200 + i * 380); });
    };
    if ('IntersectionObserver' in window && !reduceMotion) {
      var so = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { lightAll(); so.disconnect(); } }, { threshold: 0.35 });
      so.observe(steps);
    } else { lightAll(); }
  }

  /* ================= Principe : interrupteurs ================= */
  var switches = $$('.switch');
  var sum = $('controlsSum');
  function renderSwitches() {
    var auto = 0;
    switches.forEach(function (s) {
      var on = s.getAttribute('aria-checked') === 'true';
      if (on) auto++;
      s.parentNode.querySelector('.control-state').textContent = on ? t('why.auto') : t('why.manual');
    });
    var manual = switches.length - auto;
    if (auto === 0) sum.textContent = t('why.sumNone');
    else if (manual === 0) sum.textContent = t('why.sumAll');
    else sum.textContent = t('why.sumMix', { a: auto, s: auto > 1 ? 's' : '', rest: manual > 1 ? t('why.restN', { n: manual }) : t('why.rest1') });
  }
  switches.forEach(function (s) {
    s.addEventListener('click', function () {
      s.setAttribute('aria-checked', s.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
      renderSwitches();
    });
  });
  onLangChange.push(renderSwitches);

  /* ================= Pied de page : reflet qui suit la souris ================= */
  var giant = document.querySelector('.giant');
  if (giant && finePointer && !reduceMotion) {
    document.querySelector('.site-footer').addEventListener('pointermove', function (e) {
      var r = giant.getBoundingClientRect();
      giant.style.setProperty('--gx', Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)) + '%');
    });
  }

  /* ================= Formulaire en phrase ================= */
  var form = $('contactForm');
  if (form) {
    // Les champs s'élargissent avec le texte : copie invisible, même typographie
    var mirror = document.createElement('span');
    mirror.setAttribute('aria-hidden', 'true');
    mirror.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0;';
    form.appendChild(mirror);
    var growers = $$('[data-grow]', form);
    var grow = function (input) {
      mirror.textContent = input.value || input.placeholder || '';
      input.style.width = Math.min(form.clientWidth - 40, Math.ceil(mirror.offsetWidth) + 10) + 'px';
    };
    growers.forEach(function (inp) { inp.addEventListener('input', function () { grow(inp); }); });
    var growAll = function () { growers.forEach(grow); };

    var textarea = $('f-message');
    var autosize = function () { textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 'px'; };
    textarea.addEventListener('input', autosize);

    var select = $('f-sector');
    var selectState = function () {
      select.classList.toggle('empty', !select.value);
      mirror.textContent = select.options[select.selectedIndex].text;
      var cs = getComputedStyle(select);
      select.style.width = (Math.ceil(mirror.offsetWidth) + parseFloat(cs.paddingRight) + parseFloat(cs.paddingLeft) + 14) + 'px';
    };
    select.addEventListener('change', selectState);

    var layoutForm = function () { growAll(); autosize(); selectState(); };
    onLangChange.push(layoutForm);
    window.addEventListener('resize', layoutForm);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutForm);

    var statusEl = $('formStatus'), errorsBox = $('formErrors'), errorList = $('errorList');
    var fallback = $('fallback'), mailtoBtn = $('mailtoBtn'), copyBtn = $('copyBtn'), submitBtn = $('submitBtn');
    var apiMeta = document.querySelector('meta[name="lahmim-api"]');
    var API_URL = apiMeta ? apiMeta.getAttribute('content').trim() : '';
    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var FIELDS = ['name', 'company', 'message', 'email'];
    var lastErrors = {}, lastStatus = null, sending = false;

    var val = function (n) { return (form.elements[n].value || '').trim(); };
    var collect = function () {
      return { name: val('name'), company: val('company'), sector: val('sector'), message: val('message'), email: val('email'), website: val('website') };
    };
    var validate = function (d) {
      var e = {};
      if (d.name.length < 2) e.name = true;
      if (d.company.length < 2) e.company = true;
      if (d.message.length < 10) e.message = true;
      if (!EMAIL_RE.test(d.email)) e.email = true;
      return e;
    };
    var renderErrors = function () {
      errorList.innerHTML = '';
      var any = false;
      FIELDS.forEach(function (f) {
        var el = form.elements[f], bad = !!lastErrors[f];
        el.closest('.slot').classList.toggle('bad', bad);
        el.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad) {
          any = true;
          var li = document.createElement('li'), a = document.createElement('a');
          a.href = '#' + el.id; a.textContent = t('form.err.' + f);
          a.addEventListener('click', function (ev) { ev.preventDefault(); el.focus(); });
          li.appendChild(a); errorList.appendChild(li);
        }
      });
      errorsBox.hidden = !any;
    };
    var renderStatus = function () {
      statusEl.className = 'form-status' + (lastStatus ? ' ' + lastStatus.kind : '');
      statusEl.textContent = lastStatus ? t(lastStatus.key) : '';
      submitBtn.textContent = sending ? t('form.sending') : t('form.submit');
    };
    var buildMailto = function (d) {
      var sectorText = d.sector ? select.querySelector('option[value="' + d.sector + '"]').textContent : '';
      var body = t('form.mail.name') + ' : ' + d.name + '\n' +
        t('form.mail.company') + ' : ' + d.company + '\n' +
        (sectorText ? t('form.mail.sector') + ' : ' + sectorText + '\n' : '') +
        t('form.mail.email') + ' : ' + d.email + '\n\n' +
        t('form.mail.need') + ' :\n' + d.message;
      return 'mailto:contact@lahmimops.net?subject=' + encodeURIComponent(t('form.mail.subject') + ' — ' + d.company) + '&body=' + encodeURIComponent(body);
    };
    onLangChange.push(function () {
      renderErrors(); renderStatus();
      if (!fallback.hidden) mailtoBtn.href = buildMailto(collect());
      copyBtn.textContent = t('form.static.copy');
    });

    // Une erreur disparaît dès que le champ est corrigé
    FIELDS.forEach(function (f) {
      form.elements[f].addEventListener('input', function () {
        if (lastErrors[f] && !validate(collect())[f]) { delete lastErrors[f]; renderErrors(); }
      });
    });

    copyBtn.addEventListener('click', function () {
      var done = function () { copyBtn.textContent = t('form.static.copied'); setTimeout(function () { copyBtn.textContent = t('form.static.copy'); }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('contact@lahmimops.net').then(done, function () {});
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      var d = collect();
      lastErrors = validate(d);
      lastStatus = null;
      fallback.hidden = true;
      renderErrors(); renderStatus();
      var first = FIELDS.filter(function (f) { return lastErrors[f]; })[0];
      if (first) { errorsBox.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }); form.elements[first].focus({ preventScroll: true }); return; }

      // Pas d'API en ligne (GitHub Pages) : on n'affiche JAMAIS un faux « envoyé ».
      if (!API_URL) {
        mailtoBtn.href = buildMailto(d);
        fallback.hidden = false;
        fallback.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
        return;
      }

      sending = true; submitBtn.disabled = true; renderStatus();
      fetch(API_URL.replace(/\/$/, '') + '/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ lang: lang }, d))
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) { return { ok: res.ok, status: res.status, json: json }; });
      }).then(function (r) {
        if (r.ok && r.json.ok) {
          form.reset(); layoutForm();
          lastStatus = { kind: 'ok', key: 'form.ok' };
        } else if (r.status === 400 && r.json.errors) {
          FIELDS.forEach(function (f) { if (r.json.errors[f]) lastErrors[f] = true; });
          renderErrors();
          if (!Object.keys(lastErrors).length) lastStatus = { kind: 'bad', key: 'form.fail' };
        } else if (r.status === 429) {
          lastStatus = { kind: 'bad', key: 'form.rate' };
        } else { throw new Error('HTTP ' + r.status); }
      }).catch(function () {
        lastStatus = { kind: 'bad', key: 'form.fail' };
      }).then(function () {
        sending = false; submitBtn.disabled = false; renderStatus();
      });
    });
  }

  /* ================= Démarrage ================= */
  applyLang(lang, false);
  if (form) { requestAnimationFrame(function () { var ev = document.createEvent('Event'); ev.initEvent('resize', true, true); window.dispatchEvent(ev); }); }
})();
