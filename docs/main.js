/* Lahmim Ops — interactions du site (FR / EN). Aucune dépendance externe. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var DICT = window.LAHMIM_I18N || { fr: {}, en: {} };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var LANG_KEY = 'lahmim-lang';
  var lang = 'fr';
  var hooks = [];

  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function later(fn, ms) { return window.setTimeout(fn, ms); }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function icon(id, cls) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('class', 'ico' + (cls ? ' ' + cls : ''));
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(ns, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  /* ---------- Langue ---------- */
  function t(key, vars) {
    var table = DICT[lang] || {};
    var s = table[key] !== undefined ? table[key] : (DICT.fr || {})[key];
    if (s === undefined) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return s;
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function setMeta(sel, val) { var m = document.querySelector(sel); if (m) m.setAttribute('content', val); }

  function applyLang(next) {
    lang = DICT[next] ? next : 'fr';
    doc.lang = lang;
    $$('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n')); });
    $$('[data-i18n-html]').forEach(function (e) { e.innerHTML = t(e.getAttribute('data-i18n-html')); });
    $$('[data-i18n-attr]').forEach(function (e) {
      e.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var i = pair.indexOf(':');
        if (i > 0) e.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      });
    });
    document.title = t('meta.title');
    setMeta('meta[name="description"]', t('meta.desc'));
    setMeta('meta[property="og:title"]', t('meta.title'));
    setMeta('meta[property="og:description"]', t('meta.desc'));
    setMeta('meta[name="twitter:title"]', t('meta.title'));
    setMeta('meta[name="twitter:description"]', t('meta.desc'));
    setMeta('meta[property="og:locale"]', lang === 'fr' ? 'fr_FR' : 'en_US');
    setMeta('meta[property="og:locale:alternate"]', lang === 'fr' ? 'en_US' : 'fr_FR');
    $$('.lang-btn').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
    hooks.forEach(function (fn) { fn(lang); });
  }

  // Langue de départ : ?lang= dans l'adresse, sinon le choix mémorisé, sinon le français
  var param = (new URLSearchParams(location.search).get('lang') || '').toLowerCase();
  var saved = read(LANG_KEY);
  lang = DICT[param] ? param : (DICT[saved] ? saved : 'fr');

  $$('.lang-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = b.getAttribute('data-lang');
      if (next === lang) return;
      store(LANG_KEY, next);
      applyLang(next);
      if (new URLSearchParams(location.search).has('lang')) {
        var u = new URL(location.href);
        u.searchParams.set('lang', lang);
        history.replaceState(null, '', u);
      }
    });
  });

  /* ---------- Navigation : thème clair/sombre selon la section, menu mobile ---------- */
  var nav = $('nav');
  var themed = $$('main > [data-theme], body > footer[data-theme]');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function updateNav() {
    var y = nav.getBoundingClientRect().bottom - 1;
    var theme = 'light';
    for (var i = 0; i < themed.length; i++) {
      var r = themed[i].getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { theme = themed[i].getAttribute('data-theme'); break; }
    }
    if (nav.getAttribute('data-theme') !== theme) {
      nav.setAttribute('data-theme', theme);
      if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#000000' : '#ffffff');
    }
  }

  var menuBtn = $('menuBtn');
  var menu = $('mobileMenu');
  function menuLabel() {
    var key = menu.hidden ? 'a11y.menuOpen' : 'a11y.menuClose';
    menuBtn.setAttribute('data-i18n-attr', 'aria-label:' + key);
    menuBtn.setAttribute('aria-label', t(key));
  }
  function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuLabel();
  }
  menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); }
  });

  /* ---------- Apparition au défilement ---------- */
  var revealIO = hasIO && !reduce ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 }) : null;
  $$('.rv, .arc-sec').forEach(function (e) {
    if (revealIO) revealIO.observe(e); else e.classList.add('in');
  });

  /* ---------- Hero : l'histoire se déroule au défilement ---------- */
  var hero = $('top');
  var track = $('heroTrack');
  var move = $('heroMove');
  var sticky = move.parentNode;
  var flowLines = $$('.flow-line');
  var storyMQ = window.matchMedia('(min-width: 1100px) and (min-height: 760px)');
  var story = false;

  // Le hero reste fixe environ un écran. Le titre ne bouge pas et ne s'efface jamais :
  // seuls les deux panneaux glissent à côté de la démo pendant le défilement.
  function measureHero() {
    story = storyMQ.matches && !reduce;
    doc.classList.toggle('story', story);
    // Écran trop bas pour tout montrer en même temps (le bloc fixe a la hauteur de son contenu) : pas de hero fixe
    if (story && sticky.offsetHeight > window.innerHeight - nav.offsetHeight) {
      story = false;
      doc.classList.toggle('story', false);
    }
    if (!story) {
      hero.style.setProperty('--panels', '1');
      hero.style.setProperty('--result', '1');
      flowLines.forEach(function (l) { l.classList.add('on'); });
      return;
    }
    hero.style.setProperty('--hero-h', sticky.offsetHeight + 'px');
    heroFrame();
  }

  function heroFrame() {
    if (!story) return;
    var navH = nav.offsetHeight;
    var r = track.getBoundingClientRect();
    var total = Math.max(1, track.offsetHeight - sticky.offsetHeight);
    var p = clamp((navH - r.top) / total);
    var pan = easeOut(clamp((p - 0.06) / 0.4));
    var res = easeOut(clamp((p - 0.44) / 0.4));
    hero.style.setProperty('--panels', pan.toFixed(3));
    hero.style.setProperty('--result', res.toFixed(3));
    flowLines.forEach(function (l, i) { l.classList.toggle('on', pan >= (i + 1) / (flowLines.length + 0.5)); });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; updateNav(); heroFrame(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () {
    measureHero(); updateNav();
    if (storyMQ.matches && !menu.hidden && window.innerWidth > 1020) setMenu(false);
  });
  measureHero();
  window.addEventListener('load', measureHero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureHero);
  hooks.push(measureHero); // la hauteur du hero change un peu avec la langue

  /* ---------- Démo « Demander à Lahmim Ops » (réponses fixes, sans serveur) ---------- */
  var askLog = $('askLog');
  var askForm = $('askForm');
  var askInput = $('askInput');
  // Mots-clés sans accents, en français et en anglais. En cas d'égalité, le premier sujet de la liste gagne.
  var TOPICS = [
    ['control', ['controle', 'control', 'valid', 'approuv', 'approv', 'garde la main', 'garder la main', 'decide', 'decision', 'sans moi', 'without me', 'sans mon accord', 'accord', 'permission', 'in charge', 'autonom', 'arreter', 'stop']],
    ['mistake', ['erreur', 'error', 'mistake', 'tromp', 'wrong', 'faute', 'probleme', 'problem', 'bug']],
    ['data', ['donnee', 'data', 'confidenti', 'privacy', 'vie privee', 'securi', 'rgpd', 'gdpr', 'appartien', 'owns', 'own the', 'belong']],
    ['tools', ['outil', 'tool', 'whatsapp', 'e mail', 'email', 'mail', 'gmail', 'outlook', 'agenda', 'calendar', 'tableur', 'excel', 'sheet', 'factur', 'invoic', 'connect', 'integr', 'logiciel', 'software', 'crm', 'erp', 'api']],
    ['sectors', ['hotel', 'riad', 'fiduciaire', 'comptab', 'accounting', 'accountant', 'btp', 'chantier', 'construction', 'secteur', 'sector', 'industr', 'restaurant']],
    ['agent', ['agent', 'ia', 'ai', 'intelligence', 'robot', 'chatbot', 'gpt', 'difference', 'llm']],
    ['price', ['prix', 'tarif', 'cout', 'coute', 'combien', 'price', 'cost', 'pricing', 'how much', 'budget', 'dirham', 'mad', 'dh', 'euro', 'payer', 'pay', 'abonnement', 'subscription', 'devis gratuit']],
    ['start', ['commenc', 'demarr', 'start', 'begin', 'debut', 'lancer', 'premiere etape', 'first step', 'contact', 'rendez vous']],
    ['how', ['comment', 'how', 'marche', 'fonctionne', 'works', 'work', 'etape', 'steps', 'process', 'deroule']],
    ['what', ['que fait', 'que faites', 'qui etes', 'what do', 'what does', 'who are', 'lahmim', 'vous faites', 'your company', 'votre entreprise', 'service', 'offre', 'offer']]
  ];
  var askHistory = [];   // { q } ou { key } (question proposée, retraduite au changement de langue)
  var askTimers = [];
  var askBusy = false;
  var userTouched = false;
  var autoTimer = null;

  function norm(s) {
    return ' ' + s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9@]+/g, ' ').trim() + ' ';
  }
  function matchTopic(q) {
    var n = norm(q), best = 'none', bestScore = 0, priced = false;
    TOPICS.forEach(function (tp) {
      var score = 0;
      tp[1].forEach(function (k) {
        if (k.length <= 3) { if (n.indexOf(' ' + k + ' ') > -1) score += 1; }
        else if (n.indexOf(k) > -1) score += k.indexOf(' ') > -1 ? 2 : 1;
      });
      if (score > bestScore) { best = tp[0]; bestScore = score; }
      if (tp[0] === 'price' && score > 0) priced = true;
    });
    // Une question de prix reçoit toujours la réponse honnête : pas de tarif publié
    return priced ? 'price' : best;
  }
  function scrollLog() { askLog.scrollTop = askLog.scrollHeight; }
  function clearAskTimers() { askTimers.forEach(clearTimeout); askTimers = []; }

  function buildExchange(entry) {
    var user = el('div', 'msg msg-user' + (entry.key ? '' : ' msg-typed')); // une question tapée par le visiteur reste telle quelle
    user.appendChild(el('span', 'sr-only', t('ask.you') + (lang === 'fr' ? ' : ' : ': ')));
    user.appendChild(document.createTextNode(entry.key ? t(entry.key) : entry.q));

    var bot = el('div', 'msg msg-bot');
    var who = el('p', 'msg-who');
    who.appendChild(icon('i-bars', 'ico-12'));
    who.appendChild(el('span', '', t('ask.bot')));
    var steps = el('ol', 'thinking');
    // Pas de réponse écrite pour ce sujet (ou une question de prix) : la démo le dit, sans inventer
    var miss = entry.topic === 'none' || entry.topic === 'price';
    [t('ask.step1'), t('ask.step2'), miss ? t('ask.step3none') : t('ask.step3', { topic: t('ask.topic.' + entry.topic) })]
      .forEach(function (txt, i) {
        var li = el('li', i === 2 && miss ? 'miss' : '');
        li.appendChild(icon(i === 2 && miss ? 'i-x' : 'i-check'));
        li.appendChild(el('span', '', txt));
        steps.appendChild(li);
      });
    var ans = el('p', 'answer');
    var model = el('p', 'model', t('ask.model'));
    bot.appendChild(who); bot.appendChild(steps); bot.appendChild(ans); bot.appendChild(model);
    return { user: user, bot: bot, steps: $$('li', steps), ans: ans, model: model, text: t('ask.a.' + entry.topic) };
  }

  function finishExchange(x) {
    x.steps.forEach(function (li) { li.classList.add('on'); });
    x.ans.textContent = x.text;
    x.model.classList.add('on');
  }

  function typeAnswer(node, text, done) {
    var i = 0;
    (function step() {
      i = Math.min(text.length, i + 3);
      node.textContent = text.slice(0, i);
      scrollLog();
      if (i < text.length) askTimers.push(later(step, 18));
      else done();
    })();
  }

  function playExchange(x, instant) {
    askLog.appendChild(x.user);
    askLog.appendChild(x.bot);
    if (instant || reduce) { finishExchange(x); scrollLog(); return; }
    askBusy = true;
    scrollLog();
    x.steps.forEach(function (li, i) {
      askTimers.push(later(function () { li.classList.add('on'); scrollLog(); }, 200 + i * 360));
    });
    askTimers.push(later(function () {
      typeAnswer(x.ans, x.text, function () { x.model.classList.add('on'); askBusy = false; scrollLog(); });
    }, 200 + 3 * 360));
  }

  function rerenderLog() {
    clearAskTimers();
    askBusy = false;
    $$('.msg', askLog).slice(1).forEach(function (m) { m.parentNode.removeChild(m); });
    askHistory.forEach(function (entry) { playExchange(buildExchange(entry), true); });
    scrollLog();
  }

  function ask(entry) {
    if (askBusy) rerenderLog(); // la réponse en cours s'affiche d'un coup
    askHistory.push(entry);
    if (askHistory.length > 4) {
      askHistory.shift();
      $$('.msg', askLog).slice(1, 3).forEach(function (m) { m.parentNode.removeChild(m); });
    }
    playExchange(buildExchange(entry));
  }

  function stopAuto() {
    if (userTouched) return;
    userTouched = true;
    clearTimeout(autoTimer);
    if (!askHistory.length) askInput.value = '';
  }

  askForm.addEventListener('submit', function (e) {
    e.preventDefault();
    stopAuto();
    var q = (askInput.value || '').trim().slice(0, 200);
    if (!q) {
      askInput.classList.remove('shake'); void askInput.offsetWidth; askInput.classList.add('shake');
      askInput.setAttribute('placeholder', t('ask.empty'));
      askInput.focus();
      return;
    }
    askInput.value = '';
    askInput.setAttribute('placeholder', t('ask.placeholder'));
    ask({ q: q, topic: matchTopic(q) });
  });
  askInput.addEventListener('focus', stopAuto);
  askInput.addEventListener('input', function () { askInput.setAttribute('placeholder', t('ask.placeholder')); });
  $$('.chip').forEach(function (c) {
    c.addEventListener('click', function () {
      stopAuto();
      var key = c.getAttribute('data-q');
      ask({ key: key, topic: matchTopic(t(key)) });
    });
  });

  // Au chargement, la démo tape d'elle-même la première question, tant que le visiteur n'a rien touché
  function autoPlay() {
    if (userTouched || askHistory.length) return;
    var entry = { key: 'ask.chip1', topic: 'what' };
    if (reduce) { askHistory.push(entry); playExchange(buildExchange(entry), true); return; }
    var text = t('ask.chip1'), i = 0;
    (function typeQ() {
      if (userTouched) return;
      i += 1;
      askInput.value = text.slice(0, i);
      if (i < text.length) { autoTimer = later(typeQ, 45); return; }
      autoTimer = later(function () {
        if (userTouched) return;
        askInput.value = '';
        askHistory.push(entry);
        playExchange(buildExchange(entry));
      }, 360);
    })();
  }
  hooks.push(rerenderLog);

  // Molette au-dessus du fil de la démo : la page défile, dès le premier cran, dans les deux sens.
  // Tant que le visiteur ne l'a pas choisi, le fil n'est pas défilable (CSS) : c'est le navigateur
  // lui-même qui fait défiler la page, comme partout ailleurs. Le fil devient défilable quand le visiteur
  // clique ou tape dedans (ou y arrive au clavier) ; il est relâché quand la souris en sort ou que le
  // visiteur clique ailleurs. Même choisi, à son bord haut ou bas, la molette reprend la page.
  askLog.tabIndex = 0; // reste joignable au clavier, comme un fil défilable l'était déjà
  function chooseLog() { askLog.classList.add('is-chosen'); }
  function releaseLog() { askLog.classList.remove('is-chosen'); }
  askLog.addEventListener('click', chooseLog);
  askLog.addEventListener('focus', chooseLog);
  askLog.addEventListener('blur', releaseLog);
  askLog.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') releaseLog(); });
  askLog.addEventListener('wheel', function (e) {
    if (e.ctrlKey || !e.deltaY || !askLog.classList.contains('is-chosen')) return;
    var room = e.deltaY < 0 ? askLog.scrollTop > 0 : askLog.scrollTop < askLog.scrollHeight - askLog.clientHeight - 1;
    if (room) return; // le visiteur lit le fil : c'est lui qui défile
    e.preventDefault();
    window.scrollBy({ top: e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1) });
  }, { passive: false });

  /* ---------- Parcours : navigation latérale, saisie animée, cartes ---------- */
  var jSteps = $$('.j-step');
  var jLinks = $$('.j-nav a');

  function setStep(n) {
    jLinks.forEach(function (a) {
      var on = a.getAttribute('data-step') === n;
      a.classList.toggle('is-on', on);
      if (on) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
  }
  // La question s'écrit lettre par lettre derrière un curseur : une courte pause (le curseur clignote),
  // puis la frappe (curseur plein), environ 2 s quelle que soit la longueur. Le curseur reste ensuite et clignote.
  // La frappe attend la fin du chargement : arrivé directement sur une étape (lien, rechargement, retour),
  // le visiteur la voit s'écrire depuis le vide.
  var pageLoaded = document.readyState === 'complete';
  var stepsWaiting = [];
  var typeIO = null;
  function inView(node) {
    var r = node.getBoundingClientRect();
    return r.bottom >= -1 && r.top <= window.innerHeight + 1;
  }
  function playStep(step) {
    if (step.classList.contains('played') || step.getAttribute('data-playing')) return;
    var typed = step.querySelector('.j-typed');
    var key = typed.getAttribute('data-key');
    if (reduce || !hasIO) { typed.textContent = t(key); step.classList.add('played'); return; }
    if (!pageLoaded) { if (stepsWaiting.indexOf(step) < 0) stepsWaiting.push(step); return; }
    var run = step.jRun = (step.jRun || 0) + 1;
    step.setAttribute('data-playing', '1');
    typed.classList.add('typing');
    var i = 0;
    later(function s() {
      if (step.jRun !== run) return; // l'étape a été relancée entre-temps
      if (!i && !inView(typed.parentNode)) {
        // barre seulement traversée : elle s'écrira quand le visiteur y reviendra
        step.removeAttribute('data-playing');
        typeIO.observe(typed.parentNode);
        return;
      }
      var text = t(key); // relu à chaque lettre : un changement de langue en cours de frappe est suivi
      i += 1;
      typed.textContent = text.slice(0, i);
      typed.classList.add('keying');
      var pace = Math.min(70, Math.max(34, 2200 / text.length));
      if (i < text.length) { later(s, pace * (0.75 + Math.random() * 0.5)); return; }
      typed.classList.remove('keying');
      step.removeAttribute('data-playing');
      step.classList.add('played');
    }, 600);
  }
  // Rejoue une étape depuis le vide (arrivée par un lien vers l'étape, retour arrière)
  function replayStep(step) {
    var typed = step.querySelector('.j-typed');
    step.jRun = (step.jRun || 0) + 1;
    step.removeAttribute('data-playing');
    step.classList.remove('played');
    typed.classList.remove('keying');
    typed.textContent = '';
    typeIO.unobserve(typed.parentNode);
    typeIO.observe(typed.parentNode); // l'observateur la lance dès qu'elle est à l'écran
  }
  // La barre garde dès le départ la hauteur de la question complète : rien ne bouge pendant la frappe
  function reserveAsk() {
    jSteps.forEach(function (s) {
      var ty = s.querySelector('.j-typed'), bar = ty.parentNode, now = ty.textContent;
      bar.style.minHeight = '';
      ty.textContent = t(ty.getAttribute('data-key'));
      bar.style.minHeight = bar.offsetHeight + 'px';
      ty.textContent = now;
    });
  }
  if (hasIO && !reduce) {
    jSteps.forEach(function (s) { s.querySelector('.j-typed').classList.add('typing'); });
    reserveAsk();
    var askResize = 0;
    window.addEventListener('resize', function () { clearTimeout(askResize); askResize = later(reserveAsk, 150); });
    hooks.push(reserveAsk);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserveAsk); // mesure refaite avec la vraie police
    jSteps.forEach(function (s) { s.querySelector('.j-typed').textContent = ''; });
    // Barre latérale : l'étape au centre de l'écran
    var stepIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setStep(en.target.getAttribute('data-step')); });
    }, { rootMargin: '-38% 0px -42% 0px' });
    // Saisie : commence dès que la barre de recherche de l'étape entre à l'écran, même tout en bas.
    typeIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        typeIO.unobserve(en.target);
        playStep(en.target.closest('.j-step'));
      });
    }, { threshold: 0 });
    jSteps.forEach(function (s) { stepIO.observe(s); typeIO.observe(s.querySelector('.j-ask')); });
    window.addEventListener('load', function () {
      pageLoaded = true;
      stepsWaiting.splice(0).forEach(playStep);
    });
    // Lien vers une étape suivi depuis la page même (barre latérale, adresse modifiée, précédent/suivant)
    window.addEventListener('hashchange', function () {
      var id = location.hash.slice(1), target = id && document.getElementById(decodeURIComponent(id));
      if (target && target.classList.contains('j-step')) replayStep(target);
    });
    // Retour arrière depuis une autre page (page restaurée telle quelle) : les étapes à l'écran se rejouent
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      jSteps.forEach(function (s) { if (inView(s.querySelector('.j-ask'))) replayStep(s); });
    });
  } else {
    jSteps.forEach(playStep);
  }
  hooks.push(function () {
    jSteps.forEach(function (s) {
      if (s.classList.contains('played')) { var ty = s.querySelector('.j-typed'); ty.textContent = t(ty.getAttribute('data-key')); }
    });
  });
  $$('.approve').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.classList.contains('done')) return;
      b.classList.add('done');
      b.setAttribute('aria-disabled', 'true');
      var label = b.querySelector('span');
      label.setAttribute('data-i18n', 'c.sent');
      label.textContent = t('c.sent');
      b.closest('.j-card').classList.add('done');
    });
  });

  /* ---------- Atelier : le workflow se construit ---------- */
  var WF_KINDS = ['trigger', 'step', 'step', 'approve', 'result'];
  var WF_ICONS = { trigger: 'i-zap', step: 'i-arrow', approve: 'i-shield', result: 'i-check-circle' };
  var wfCanvas = $('wfCanvas');
  var wfOpts = $$('.wf-opt');
  var wfTimers = [];

  function tagged(tag, cls, key) {
    var e = el(tag, cls, t(key));
    e.setAttribute('data-i18n', key);
    return e;
  }
  function showBlocks() {
    $$('.wf-block', wfCanvas).forEach(function (li, i) { wfTimers.push(later(function () { li.classList.add('in'); }, 60 + i * 140)); });
  }
  // hold : les blocs sont posés mais restent cachés (l'atelier a déjà sa hauteur finale)
  function renderWF(id, animate, hold) {
    wfTimers.forEach(clearTimeout);
    wfTimers = [];
    wfOpts.forEach(function (o) { o.setAttribute('aria-pressed', o.getAttribute('data-wf') === id ? 'true' : 'false'); });
    wfCanvas.innerHTML = '';
    WF_KINDS.forEach(function (kind, i) {
      var li = el('li', 'wf-block k-' + kind);
      var k = el('span', 'wf-kind');
      k.appendChild(icon(WF_ICONS[kind], 'ico-12'));
      k.appendChild(tagged('span', '', 'wf.k.' + kind));
      li.appendChild(k);
      li.appendChild(tagged('span', 'wf-name', 'wf.' + id + '.' + (i + 1)));
      li.appendChild(tagged('span', 'wf-detail', 'wf.' + id + '.' + (i + 1) + 'd'));
      wfCanvas.appendChild(li);
      if (!animate || reduce) li.classList.add('in');
    });
    if (animate && !reduce && !hold) showBlocks();
  }
  wfOpts.forEach(function (o) {
    o.addEventListener('click', function () { renderWF(o.getAttribute('data-wf'), true); });
  });
  if (hasIO && !reduce) {
    // Le premier workflow est posé dès le chargement, caché : quand l'atelier se construit sous les yeux
    // du visiteur, rien ne bouge en dessous (les liens du menu arrivent au bon endroit dès la première visite)
    var live = wfCanvas.getAttribute('aria-live');
    wfCanvas.removeAttribute('aria-live');
    renderWF('hotel', true, true);
    wfCanvas.setAttribute('aria-live', live);
    var wfIO = new IntersectionObserver(function (entries) {
      if (entries.some(function (en) { return en.isIntersecting; })) { wfIO.disconnect(); if (!wfCanvas.querySelector('.wf-block.in')) showBlocks(); }
    }, { threshold: 0.25 });
    wfIO.observe($('workflow'));
  } else {
    renderWF('hotel', false);
  }

  /* ---------- Formulaire de contact (jamais de faux « message envoyé ») ---------- */
  var apiMeta = document.querySelector('meta[name="lahmim-api"]');
  var API = apiMeta ? (apiMeta.getAttribute('content') || '').trim().replace(/\/$/, '') : '';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var form = $('contactForm');
  var FIELDS = ['name', 'company', 'email', 'message'];
  var statusEl = $('formStatus'), errBox = $('formErrors'), errList = $('errorList');
  var fallback = $('fallback'), mailtoBtn = $('mailtoBtn'), copyBtn = $('copyBtn'), copyLabel = $('copyLabel');
  var submitBtn = $('submitBtn');
  var lastErrors = {}, lastStatus = null, sending = false, copied = false;

  function val(n) { return (form.elements[n].value || '').trim(); }
  function collect() {
    return { name: val('name'), company: val('company'), email: val('email'), message: val('message'), website: form.elements.website.value };
  }
  function validate(d) {
    var e = {};
    if (d.name.length < 2) e.name = true;
    if (d.company.length < 2) e.company = true;
    if (!EMAIL_RE.test(d.email)) e.email = true;
    if (d.message.length < 10) e.message = true;
    return e;
  }
  function buildMailto(d) {
    var body = t('form.mail.name') + ' : ' + d.name + '\n' +
      t('form.mail.company') + ' : ' + d.company + '\n' +
      t('form.mail.email') + ' : ' + d.email + '\n\n' +
      t('form.mail.need') + ' :\n' + d.message;
    var subject = t('form.mail.subject') + (d.company ? ' — ' + d.company : '');
    return 'mailto:contact@lahmimops.net?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }
  function renderForm() {
    FIELDS.forEach(function (f) {
      var bad = !!lastErrors[f];
      var err = $('e-' + f);
      form.elements[f].setAttribute('aria-invalid', bad ? 'true' : 'false');
      err.hidden = !bad;
      err.textContent = bad ? t('form.err.' + f) : '';
    });
    var keys = FIELDS.filter(function (f) { return lastErrors[f]; });
    errBox.hidden = !keys.length;
    errList.innerHTML = '';
    keys.forEach(function (f) {
      var li = el('li');
      var a = el('a', '', t('form.err.' + f));
      a.href = '#f-' + f;
      a.addEventListener('click', function (ev) { ev.preventDefault(); form.elements[f].focus(); });
      li.appendChild(a);
      errList.appendChild(li);
    });
    statusEl.className = 'form-status' + (lastStatus ? ' ' + lastStatus.kind : '');
    statusEl.textContent = lastStatus ? t(lastStatus.key) : '';
    submitBtn.textContent = t(sending ? 'form.sending' : 'form.submit');
    submitBtn.disabled = sending;
    copyLabel.textContent = t(copied ? 'form.static.copied' : 'form.static.copy');
    if (!fallback.hidden) mailtoBtn.href = buildMailto(collect());
  }
  FIELDS.forEach(function (f) {
    form.elements[f].addEventListener('input', function () {
      if (lastErrors[f] && !validate(collect())[f]) { delete lastErrors[f]; renderForm(); }
      else if (!fallback.hidden) mailtoBtn.href = buildMailto(collect());
    });
  });
  copyBtn.addEventListener('click', function () {
    var done = function () { copied = true; renderForm(); later(function () { copied = false; renderForm(); }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText('contact@lahmimops.net').then(done, function () {});
    }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var d = collect();
    lastErrors = validate(d);
    lastStatus = null;
    var first = FIELDS.filter(function (f) { return lastErrors[f]; })[0];
    if (first) { fallback.hidden = true; renderForm(); form.elements[first].focus(); return; }

    if (!API) {
      // Pas d'API en ligne : on le dit clairement et on donne l'adresse e-mail
      fallback.hidden = false;
      renderForm();
      fallback.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    sending = true;
    fallback.hidden = true;
    renderForm();
    fetch(API + '/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: d.name, company: d.company, email: d.email, message: d.message, website: d.website, lang: lang })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) { return { res: res, body: body }; });
    }).then(function (r) {
      sending = false;
      if (r.res.ok && r.body.ok) {
        form.reset();
        lastErrors = {};
        lastStatus = { kind: 'ok', key: 'form.ok' };
      } else if (r.res.status === 400 && r.body.errors) {
        lastErrors = {};
        Object.keys(r.body.errors).forEach(function (k) { if (FIELDS.indexOf(k) > -1) lastErrors[k] = true; });
        if (!Object.keys(lastErrors).length) lastStatus = { kind: 'bad', key: 'form.fail' };
      } else if (r.res.status === 429) {
        lastStatus = { kind: 'bad', key: 'form.rate' };
      } else {
        lastStatus = { kind: 'bad', key: 'form.fail' };
        fallback.hidden = false;
      }
      renderForm();
    }).catch(function () {
      sending = false;
      lastStatus = { kind: 'bad', key: 'form.fail' };
      fallback.hidden = false;
      renderForm();
    });
  });
  hooks.push(renderForm);

  /* ---------- Lettre d'information (même règle : pas de faux succès) ---------- */
  var newsForm = $('newsForm');
  var newsInput = $('n-email');
  var newsBtn = $('newsBtn');
  var newsStatus = $('newsStatus');
  var newsFallback = $('newsFallback');
  var newsMailto = $('newsMailto');
  var newsState = null, newsSending = false;

  function renderNews() {
    newsStatus.className = 'news-status' + (newsState ? ' ' + newsState.kind : '');
    newsStatus.textContent = newsState ? t(newsState.key) : '';
    newsInput.setAttribute('aria-invalid', newsState && newsState.key === 'news.err' ? 'true' : 'false');
    newsBtn.textContent = t(newsSending ? 'form.sending' : 'news.submit');
    newsBtn.disabled = newsSending;
    newsMailto.href = 'mailto:contact@lahmimops.net?subject=' + encodeURIComponent(t('news.subject'));
  }
  newsInput.addEventListener('input', function () {
    if (newsState && newsState.key === 'news.err' && EMAIL_RE.test(newsInput.value.trim())) { newsState = null; renderNews(); }
  });
  newsForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (newsSending) return;
    var email = newsInput.value.trim();
    if (!EMAIL_RE.test(email)) { newsState = { kind: 'bad', key: 'news.err' }; newsFallback.hidden = true; renderNews(); newsInput.focus(); return; }
    if (!API) { newsState = null; newsFallback.hidden = false; renderNews(); return; }
    newsSending = true;
    newsState = null;
    renderNews();
    fetch(API + '/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, website: newsForm.elements.website.value, lang: lang })
    }).then(function (res) {
      newsSending = false;
      if (res.ok) { newsForm.reset(); newsState = { kind: 'ok', key: 'news.ok' }; newsFallback.hidden = true; }
      else if (res.status === 400) newsState = { kind: 'bad', key: 'news.err' };
      else if (res.status === 429) newsState = { kind: 'bad', key: 'form.rate' };
      else { newsState = { kind: 'bad', key: 'news.fail' }; newsFallback.hidden = false; }
      renderNews();
    }).catch(function () {
      newsSending = false;
      newsState = { kind: 'bad', key: 'news.fail' };
      newsFallback.hidden = false;
      renderNews();
    });
  });
  hooks.push(renderNews);
  hooks.push(menuLabel);

  /* ---------- Démarrage ---------- */
  applyLang(lang);
  measureHero();
  updateNav();
  later(autoPlay, 1100);
})();
