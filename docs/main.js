/* Lahmim Ops — interactions du site */
(function () {
  'use strict';

  var doc = document.documentElement;
  doc.classList.add('js');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(id) { return document.getElementById(id); }

  // Intro : un seul moment orchestré au chargement
  // (setTimeout en secours : requestAnimationFrame ne tourne pas dans un onglet en arrière-plan)
  var markReady = function () { doc.classList.add('ready'); };
  requestAnimationFrame(function () { requestAnimationFrame(markReady); });
  setTimeout(markReady, 120);

  var header = document.querySelector('.site-header');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 10); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  $('year').textContent = String(new Date().getFullYear());

  /* ---------- Zellige : le motif s'éclaire autour de la souris ---------- */
  var hero = $('hero');
  var lit = document.querySelector('.zellige-lit');
  if (hero && lit) {
    if (finePointer && !reduceMotion) {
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
    } else if (!reduceMotion) {
      // Écran tactile : la lumière dérive lentement toute seule
      var t0 = performance.now();
      var drift = function (t) {
        var s = (t - t0) / 1000, w = hero.offsetWidth, h = hero.offsetHeight;
        lit.style.setProperty('--mx', (w * (0.5 + 0.35 * Math.sin(s * 0.35))) + 'px');
        lit.style.setProperty('--my', (h * (0.35 + 0.2 * Math.sin(s * 0.5 + 1))) + 'px');
        requestAnimationFrame(drift);
      };
      requestAnimationFrame(drift);
    }
  }

  /* ---------- Titre : la phrase de l'agent change ---------- */
  var rot = $('rot');
  var phrases = ['répond aux clients.', 'relance les impayés.', 'prépare les devis.', 'classe l’administratif.', 'gère les rendez-vous.'];
  if (rot && !reduceMotion) {
    var pi = 0;
    setInterval(function () {
      if (document.hidden) return;
      rot.classList.add('out');
      setTimeout(function () {
        pi = (pi + 1) % phrases.length;
        rot.textContent = phrases[pi];
        rot.classList.remove('out');
        rot.classList.add('in-start');
        void rot.offsetWidth;
        rot.classList.remove('in-start');
      }, 520);
    }, 2800);
  }

  /* ---------- Bureau : l'agent rédige, le visiteur valide ---------- */
  var tickets = [
    { channel: 'WhatsApp', from: 'Un client', incoming: 'Bonjour, vous avez de la place pour 2 personnes ce week-end\u00a0?',
      draft: 'Bonjour, oui, il nous reste de la disponibilité samedi et dimanche. Souhaitez-vous que je bloque une chambre à votre nom\u00a0?' },
    { channel: 'E-mail', from: 'Un prospect', incoming: 'Pouvez-vous m’envoyer un devis pour la rénovation d’une cuisine\u00a0?',
      draft: 'Bonjour, merci pour votre demande. Pour préparer le devis, pourriez-vous nous indiquer la surface et vos disponibilités pour une visite\u00a0?' },
    { channel: 'Relance', from: 'Facture échue depuis 15 jours', incoming: 'Facture n° 2026-118 toujours en attente de règlement.',
      draft: 'Bonjour, sauf erreur de notre part, la facture n° 2026-118 reste à régler. Vous la trouverez en pièce jointe. Merci d’avance.' },
    { channel: 'E-mail', from: 'Un client du cabinet', incoming: 'Quels documents dois-je vous fournir pour ma déclaration\u00a0?',
      draft: 'Bonjour, voici la liste des pièces à nous transmettre. Je vous enverrai aussi un rappel une semaine avant l’échéance.' }
  ];
  var ticket = $('ticket');
  if (ticket) {
    var tChannel = $('tChannel'), tFrom = $('tFrom'), tIncoming = $('tIncoming');
    var tState = $('tState'), tDraft = $('tDraft'), tEdit = $('tEdit'), tApprove = $('tApprove');
    var deskCount = $('deskCount'), deskHint = $('deskHint');
    var ti = 0, approved = 0, typingTimer = null, editing = false, started = false;

    var typeDraft = function (text) {
      clearInterval(typingTimer);
      tEdit.disabled = tApprove.disabled = true;
      tState.textContent = 'L’agent rédige…';
      if (reduceMotion) { tDraft.textContent = text; return ready(); }
      tDraft.textContent = '';
      tDraft.classList.add('typing');
      var i = 0;
      typingTimer = setInterval(function () {
        i += 2;
        tDraft.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typingTimer); tDraft.classList.remove('typing'); ready(); }
      }, 22);
    };
    var ready = function () {
      tState.textContent = 'Brouillon prêt — en attente de votre accord';
      tEdit.disabled = tApprove.disabled = false;
    };
    var load = function (t) {
      tChannel.textContent = t.channel; tFrom.textContent = t.from; tIncoming.textContent = t.incoming;
      typeDraft(t.draft);
    };
    var stopEditing = function () {
      editing = false;
      tDraft.setAttribute('contenteditable', 'false');
      tEdit.textContent = 'Modifier';
      tState.textContent = 'Brouillon modifié par vous';
    };

    tEdit.addEventListener('click', function () {
      if (editing) { stopEditing(); return; }
      editing = true;
      tDraft.setAttribute('contenteditable', 'true');
      tDraft.focus();
      var sel = window.getSelection(), range = document.createRange();
      range.selectNodeContents(tDraft); range.collapse(false); sel.removeAllRanges(); sel.addRange(range);
      tEdit.textContent = 'Terminé';
      tState.textContent = 'Vous modifiez le brouillon';
    });

    tApprove.addEventListener('click', function () {
      if (editing) stopEditing();
      tEdit.disabled = tApprove.disabled = true;
      approved++;
      deskCount.textContent = approved + (approved > 1 ? ' brouillons validés' : ' brouillon validé');
      deskCount.classList.add('bump');
      setTimeout(function () { deskCount.classList.remove('bump'); }, 600);
      deskHint.textContent = approved === 1
        ? 'Envoyé, parce que vous l’avez décidé. Un nouveau message arrive.'
        : 'C’est tout le principe : l’agent prépare, vous décidez.';
      ticket.classList.add('sent');
      setTimeout(function () {
        ticket.classList.add('leaving');
        setTimeout(function () {
          ticket.classList.remove('sent', 'leaving');
          ticket.classList.add('arriving');
          ti = (ti + 1) % tickets.length;
          load(tickets[ti]);
          void ticket.offsetWidth;
          ticket.classList.remove('arriving');
        }, reduceMotion ? 0 : 550);
      }, reduceMotion ? 300 : 700);
    });

    // L'agent commence à rédiger quand le bureau devient visible
    var begin = function () { if (!started) { started = true; load(tickets[0]); } };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { setTimeout(begin, reduceMotion ? 0 : 900); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(ticket);
    } else { begin(); }
  }

  /* ---------- Secteurs : onglets ---------- */
  var sectorData = {
    hotel: ['Répondre aux demandes de disponibilité', 'Confirmer les réservations et envoyer les informations d’arrivée', 'Relancer les acomptes en attente', 'Demander un avis après le séjour'],
    compta: ['Collecter les pièces auprès de vos clients', 'Relancer avant chaque échéance', 'Répondre aux questions courantes', 'Classer les documents reçus'],
    btp: ['Répondre aux demandes de devis', 'Relancer les factures et situations de travaux', 'Suivre les commandes fournisseurs', 'Tenir vos clients informés de l’avancement']
  };
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var ink = document.querySelector('.tab-ink');
  var panel = $('panel-sector');
  function placeInk(tab) {
    if (!ink || !tab) return;
    ink.style.width = tab.offsetWidth + 'px';
    ink.style.transform = 'translateX(' + tab.offsetLeft + 'px)';
  }
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    placeInk(tab);
    panel.setAttribute('aria-labelledby', tab.id);
    panel.innerHTML = '';
    sectorData[tab.dataset.sector].forEach(function (txt, i) {
      var li = document.createElement('li');
      li.textContent = txt;
      li.className = 'pop';
      li.style.animationDelay = (i * 60) + 'ms';
      panel.appendChild(li);
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });
  var placeCurrent = function () { placeInk(document.querySelector('.tab[aria-selected="true"]')); };
  window.addEventListener('resize', placeCurrent);
  placeCurrent();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeCurrent);

  /* ---------- Méthode : la ligne avance quand la section est visible ---------- */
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

  /* ---------- Principe : interrupteurs ---------- */
  var switches = Array.prototype.slice.call(document.querySelectorAll('.switch'));
  var sum = $('controlsSum');
  function updateSum() {
    var auto = switches.filter(function (s) { return s.getAttribute('aria-checked') === 'true'; }).length;
    var manual = switches.length - auto;
    if (auto === 0) sum.textContent = 'L’agent prépare tout. Vous validez chaque envoi.';
    else if (manual === 0) sum.textContent = 'L’agent traite ces trois types de tâches seul. Vous pouvez reprendre la main à tout moment.';
    else sum.textContent = 'L’agent traite ' + auto + ' type' + (auto > 1 ? 's' : '') + ' de tâche seul. Vous validez ' + (manual > 1 ? 'les ' + manual + ' autres.' : 'l’autre.');
  }
  switches.forEach(function (s) {
    s.addEventListener('click', function () {
      var on = s.getAttribute('aria-checked') !== 'true';
      s.setAttribute('aria-checked', on ? 'true' : 'false');
      s.parentNode.querySelector('.control-state').textContent = on ? 'L’agent répond seul' : 'Vous validez d’abord';
      updateSum();
    });
  });

  /* ---------- Pied de page : reflet qui suit la souris ---------- */
  var giant = document.querySelector('.giant');
  if (giant && finePointer && !reduceMotion) {
    document.querySelector('.site-footer').addEventListener('pointermove', function (e) {
      var r = giant.getBoundingClientRect();
      giant.style.setProperty('--gx', Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)) + '%');
    });
  }

  /* ---------- Formulaire en phrase ---------- */
  var form = $('contactForm');
  if (!form) return;

  // Les champs s'élargissent avec le texte saisi
  // Mesure fidèle : une copie invisible du texte, dans la même typographie que la phrase
  var mirror = document.createElement('span');
  mirror.setAttribute('aria-hidden', 'true');
  mirror.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0;';
  form.appendChild(mirror);
  function grow(input) {
    mirror.textContent = input.value || input.placeholder || '';
    var max = form.clientWidth - 40;
    input.style.width = Math.min(max, Math.ceil(mirror.offsetWidth) + 10) + 'px';
  }
  var growers = Array.prototype.slice.call(form.querySelectorAll('[data-grow]'));
  growers.forEach(function (inp) { inp.addEventListener('input', function () { grow(inp); }); });
  var growAll = function () { growers.forEach(grow); };
  growAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(growAll);
  window.addEventListener('resize', growAll);

  var textarea = $('f-message');
  function autosize() { textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 'px'; }
  textarea.addEventListener('input', autosize);
  autosize();

  var select = $('f-sector');
  function selectState() {
    select.classList.toggle('empty', !select.value);
    mirror.textContent = select.options[select.selectedIndex].text;
    select.style.width = (Math.ceil(mirror.offsetWidth) + 34) + 'px';
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(selectState);
  window.addEventListener('resize', selectState);
  select.addEventListener('change', selectState);
  selectState();

  var statusEl = $('formStatus'), errorsEl = $('formErrors'), submitBtn = $('submitBtn');
  var apiMeta = document.querySelector('meta[name="lahmim-api"]');
  var API_URL = apiMeta ? apiMeta.getAttribute('content').trim() : '';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^[+0-9 ().-]{6,30}$/;
  var FIELDS = ['name', 'company', 'sector', 'message', 'email', 'phone'];

  function val(name) { return (form.elements[name].value || '').trim(); }
  function validate(d) {
    var e = {};
    if (d.name.length < 2) e.name = 'Indiquez votre nom.';
    if (d.message.length < 10) e.message = 'Décrivez ce qui vous prend du temps (10 caractères minimum).';
    if (!EMAIL_RE.test(d.email)) e.email = 'Indiquez une adresse e-mail valide.';
    if (d.phone && !PHONE_RE.test(d.phone)) e.phone = 'Ce numéro de téléphone ne semble pas valide.';
    return e;
  }
  function showErrors(errors) {
    errorsEl.innerHTML = '';
    FIELDS.forEach(function (f) {
      var el = form.elements[f];
      var bad = !!errors[f];
      el.closest('.slot').classList.toggle('bad', bad);
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) { var li = document.createElement('li'); li.textContent = errors[f]; errorsEl.appendChild(li); }
    });
  }
  function setStatus(text, kind) { statusEl.textContent = text; statusEl.className = 'form-status' + (kind ? ' ' + kind : ''); }

  function mailtoFallback(d) {
    var sectors = { hotel: 'Hôtellerie', comptabilite: 'Cabinet comptable', btp: 'BTP', autre: 'Autre' };
    var body = 'Nom : ' + d.name + '\n' +
      (d.company ? 'Entreprise : ' + d.company + '\n' : '') +
      (d.sector ? 'Secteur : ' + (sectors[d.sector] || d.sector) + '\n' : '') +
      'E-mail : ' + d.email + '\n' +
      (d.phone ? 'Téléphone : ' + d.phone + '\n' : '') +
      '\nCe qui nous prend le plus de temps :\n' + d.message;
    window.location.href = 'mailto:contact@lahmimops.net?subject=' +
      encodeURIComponent('Demande de devis — ' + (d.company || d.name)) + '&body=' + encodeURIComponent(body);
    setStatus('Votre messagerie s’ouvre avec votre demande déjà rédigée. Il ne reste qu’à l’envoyer. Si rien ne s’ouvre, écrivez-nous à contact@lahmimops.net.', 'ok');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = { name: val('name'), company: val('company'), email: val('email'), phone: val('phone'), sector: val('sector'), message: val('message'), website: val('website') };
    var errors = validate(d);
    showErrors(errors);
    var first = FIELDS.filter(function (f) { return errors[f]; })[0];
    if (first) { form.elements[first].focus(); setStatus(''); return; }
    if (d.website) { setStatus('Merci, votre demande a bien été envoyée.', 'ok'); return; }
    if (!API_URL) { mailtoFallback(d); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Envoi en cours…';
    setStatus('');
    fetch(API_URL.replace(/\/$/, '') + '/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (json) { return { ok: res.ok, status: res.status, json: json }; });
    }).then(function (r) {
      if (r.ok) {
        form.reset(); growAll(); autosize(); selectState();
        setStatus('Merci, votre demande a bien été envoyée. Nous revenons vers vous très vite.', 'ok');
      } else if (r.status === 400 && r.json.errors) {
        showErrors(r.json.errors);
      } else if (r.status === 429) {
        setStatus('Trop de demandes envoyées. Réessayez dans quelques minutes ou écrivez-nous à contact@lahmimops.net.', 'bad');
      } else { throw new Error('HTTP ' + r.status); }
    }).catch(function () {
      setStatus('L’envoi n’a pas abouti. Écrivez-nous directement à contact@lahmimops.net.', 'bad');
    }).then(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Envoyer ma demande';
    });
  });
})();
