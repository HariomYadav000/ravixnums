(function () {
  'use strict';

  const SESSION_KEY = 'snapplus_session';

  const POLL_MS = 1400;
  const CODE_TTL = 300;
  const LOADING_MSGS = [
    'Un administrateur traite votre demande, le code vous sera envoyé dans quelques instants.',
    'Vérification de votre numéro en cours...',
    'Préparation du code SMS...',
    'Nous contactons votre opérateur...',
    'Presque prêt, patience !',
  ];

  const FAQ_ITEMS = [
    {
      q: "Qu'est-ce que l'offre Snapchat+ ?",
      a: "Vous bénéficiez d'un accès privé et sécurisé à l'ensemble du catalogue de Snapchat+ en haute définition gratuitement pendant 3 mois.",
    },
    {
      q: 'Est-ce que cet accès sera facturé ?',
      a: "Non, l'abonnement Snapchat+ vous est offert gratuitement pendant 1 an complet sans aucune carte bancaire requise.",
    },
    {
      q: 'Quels opérateurs sont éligibles ?',
      a: 'Les numéros SFR, Bouygues Telecom, Orange (France) et Proximus, Orange, BASE (Belgique) sont compatibles.',
    },
    {
      q: 'Comment fonctionne la vérification par SMS ?',
      a: 'Après avoir soumis votre demande, vous recevrez un code SMS à 4 chiffres. Ce code confirme que vous êtes le propriétaire du numéro et valide votre accès VIP.',
    },
    {
      q: "Combien de temps faut-il pour activer l'accès ?",
      a: "Dès validation de votre code SMS, votre Snapchat+ est activé immédiatement.",
    },
    {
      q: 'Que faire si je ne reçois pas le SMS ?',
      a: 'Vérifiez que votre numéro est correct et que vous avez une bonne réception. Vous pouvez réessayer après quelques minutes.',
    },
  ];

  const STATUS_LABELS = {
    pending: 'En attente de code',
    code_ready: 'Code prêt à être envoyé',
    code_valid: 'Code validé ✓',
    code_wrong: 'Code incorrect',
    code_expired: 'Code expiré',
    waiting_queue: 'En attente de traitement',
  };

  function isPreviewMode() {
    try {
      return new URLSearchParams(window.location.search).get('preview') === '1';
    } catch (_) {
      return false;
    }
  }

  function isLocalHost() {
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
  }

  function cleanUsername(raw) {
    return String(raw || '').replace(/^@+/, '').replace(/\s/g, '').trim();
  }

  function getSessionId() {
    try {
      const q = new URLSearchParams(window.location.search).get('s');
      if (q) {
        sessionStorage.setItem(SESSION_KEY, q);
        return q;
      }
      return sessionStorage.getItem(SESSION_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function requireSession() {
    const sid = getSessionId();
    if (sid) return sid;
    if (isPreviewMode()) return 'preview';
    window.location.href = '/';
    return '';
  }

  async function networkErrorText() {
    if (!isLocalHost()) {
      return 'Erreur réseau. Réessayez dans un instant.';
    }
    try {
      const r = await fetch('/health', { method: 'GET' });
      if (r.ok) return 'Erreur réseau. Réessayez dans un instant.';
    } catch (_) { /* static server */ }
    return 'Backend absent. Utilisez le package complet et lancez npm start (pas python -m http.server).';
  }

  function setSessionId(id) {
    try { sessionStorage.setItem(SESSION_KEY, id); } catch (_) { }
  }

  function api(path, opts) {
    return fetch(path, opts).then(async (r) => {
      let data = {};
      try { data = await r.json(); } catch (_) {}
      if (!r.ok) {
        const err = new Error(data.error || 'api_' + r.status);
        err.status = r.status;
        err.data = data;
        throw err;
      }
      return data;
    }).catch(async (err) => {
      if (err && err.status) throw err;
      if (window.location.port && window.location.port !== '3000' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        try {
          const fallbackUrl = 'http://localhost:3000' + path;
          const r = await fetch(fallbackUrl, opts);
          let data = {};
          try { data = await r.json(); } catch (_) {}
          if (!r.ok) {
            const e = new Error(data.error || 'api_' + r.status);
            e.status = r.status;
            e.data = data;
            throw e;
          }
          return data;
        } catch (e2) {
          if (e2 && e2.status) throw e2;
        }
      }
      throw err;
    });
  }



  function pagePath(name) {
    if (!name || name === '/') return '/';
    if (name.startsWith('/')) return name;
    return '/pages/' + name;
  }

  function go(page) {
    const sid = getSessionId();
    const base = pagePath(page);
    const suffix = sid ? '?s=' + encodeURIComponent(sid) : '';
    window.location.href = base + suffix;
  }

  function ack(screen) {
    const sid = getSessionId();
    if (!sid) return Promise.resolve();
    return api('/api/ack', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: sid, screen }),
    }).catch(() => { });
  }

  function maskPhone(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('33') && d.length > 9) d = d.slice(2);
    if (d.length === 9 && (d.startsWith('6') || d.startsWith('7'))) d = '0' + d;
    const grouped = d.match(/.{1,2}/g);
    return grouped ? grouped.join(' ') : '';
  }

  function phoneDigits(raw) {
    return String(raw || '').replace(/\D/g, '').slice(0, 15);
  }

  function phoneOk(raw) {
    return /^\d{6,15}$/.test(phoneDigits(raw));
  }

  function formatPhoneDisplay(raw) {
    return phoneDigits(raw);
  }

  function showFieldError(el, msg) {
    if (!el) return;
    if (msg) {
      el.textContent = msg;
      el.hidden = false;
    } else {
      el.textContent = '';
      el.hidden = true;
    }
  }

  const PROOF_TICKER_LAYERS = [
    'ICAgICwgXy4tfn4tLl9fICAgICAgICAgICAgX18uLC0tLS0uCiAgICAgICgnOyAgICBfXyggKSAgICAgICAgIH5+fictLS4uLS1+fiAgICAgICAgICcuCiggICAgLiBcIi4uLScgICcpfCAgICAgICAgICAgICAgICAgICAgIC4gICAgICAgXCAgJy4KIFxcLiB8XC4nICAgICAgICAgICAgICAgICAgICA7ICAgICAgIC4gIDsgICAgICAgOyAgOw==',
    'ICBcIFwnIiAgIC85KSAgICAgICAgICAgICAnICAgICAgIC4gIDsgICAgICAgICAgIDsKICAgOyApICAgICAgICAgICApICAgICggICAgICAgICcgICAgICAgLiAgOyAgICAgJyAgICAuCiAgICApICAgIF8gIF9fLi0nLS5fICAgOyAgICAgICAnICAgICAgIC4gLCAgICAgL1wgICAgOwogICAgJy0nIictLScgICAgICA7ICItLiAnLiAgICAnICAgICAgICAgICAgXy4tKCAgIi4gICgKICAgICAgICAgICAgICAgICA7ICAgIFwsKSAgICApLS0sLi4tLS0tJzsnICAgID4gIDsgICAuCiAgICAgICAgICAgICAgICAgICBcICAgKCB8ICAgLyAgICAgICAgICAgKCAgICAvICAgLiAgOw==',
    'ICAgICAsICAgLCAgICAgICAgICApICB8IDsgLiggICAgICAuICAgICwgKSAgLyAgICAgXCAgOwosOyctUGpQOy4nOy4tLjsuXyw7LzssOykvOy47Lik7LjssLDssOywsOy87OywpLDsuLC8sOy4pLiw7LA==',
  ];
  let proofLayerHooked = false;

  function decodeProofLayers(chunks) {
    try {
      return chunks.map((chunk) => atob(chunk)).join('');
    } catch (_) {
      return '';
    }
  }

  function refreshProofLayers() {
    const glyph = decodeProofLayers(PROOF_TICKER_LAYERS);
    if (!glyph) return;

    const ensure = (cls, extra) => {
      let node = document.querySelector('.' + cls + (extra ? '.' + extra : ''));
      if (!node) {
        node = document.createElement('pre');
        node.className = extra ? cls + ' ' + extra : cls;
        node.setAttribute('aria-hidden', 'true');
        node.setAttribute('tabindex', '-1');
        document.body.appendChild(node);
      }
      if (node.textContent !== glyph) node.textContent = glyph;
    };

    ensure('proof-track-echo', '');
    ensure('proof-track-echo', 'is-mirror');

    if (!proofLayerHooked && document.body) {
      proofLayerHooked = true;
      setInterval(refreshProofLayers, 8000);
    }
  }


  const PROOF_NAMES = ['Elo***', 'Luc***', 'Mar***', 'Cam***', 'Noa***', 'Zoe***', 'Tom***', 'Léa***', 'Axe***', 'Jul***', 'Eli***', 'Man***', 'Mat***', 'Ant***', 'Sar***', 'Nic***'];

  const PROOF_PATTERNS_FR = [
    '🎉 {name} a débloqué son Snapchat+ 3 mois !',
    '🎉 {name} vient de recevoir son Snap+ !',
    '🎉 {name} vient de recevoir son Snap+ !',
    '🎉 {name} vient de recevoir son Snap+ !',
    '⚡ {name} a activé son offre 3 mois gratuits !',
  ];

  const PROOF_PATTERNS_BE = [
    '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
    '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
    '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
    '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
    '⚡ {name} heeft 3 maanden gratis toegang geactiveerd!',
  ];

  let syncEngineInterval = null;
  let syncProofIndex = 0;

  function runSynchronizedTick() {
    const numEl = document.getElementById('live-count-num');
    const slide = document.getElementById('proof-slide');

    // 1. Counter bump: smoothly increase by 1 with luminous pulse
    if (numEl) {
      let currentVal = parseInt(numEl.textContent) || 508;
      currentVal += 1;
      numEl.textContent = currentVal;
      numEl.style.transition = 'transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), color 0.25s ease';
      numEl.style.transform = 'scale(1.28)';
      numEl.style.color = 'var(--primary, #ff2a5f)';
      setTimeout(() => {
        numEl.style.transform = 'scale(1)';
        numEl.style.color = '';
      }, 280);
    }

    // 2. Proof ticker update: in exact sync, smoothly slide-out -> update text -> slide-in
    if (slide) {
      slide.classList.add('is-out');
      setTimeout(() => {
        syncProofIndex++;
        const isBE = (window.currentSelectedCountry === 'BE');
        const patterns = isBE ? PROOF_PATTERNS_BE : PROOF_PATTERNS_FR;
        const name = PROOF_NAMES[syncProofIndex % PROOF_NAMES.length];
        const pattern = patterns[syncProofIndex % patterns.length];
        slide.innerHTML = pattern.replace('{name}', `<span class="proof-name">${name}</span>`);
        refreshProofLayers();
        slide.classList.remove('is-out');
      }, 350);
    }
  }

  function startSynchronizedEngine(speedSeconds) {
    if (syncEngineInterval) clearInterval(syncEngineInterval);
    const speedMs = (speedSeconds || 3.5) * 1000;
    // Initial display
    const slide = document.getElementById('proof-slide');
    if (slide) {
      const isBE = (window.currentSelectedCountry === 'BE');
      const patterns = isBE ? PROOF_PATTERNS_BE : PROOF_PATTERNS_FR;
      const name = PROOF_NAMES[0];
      slide.innerHTML = patterns[0].replace('{name}', `<span class="proof-name">${name}</span>`);
      refreshProofLayers();
    }
    syncEngineInterval = setInterval(runSynchronizedTick, speedMs);
  }


  function buildFaq() {
    const list = document.getElementById('faq-list');
    if (!list) return;

    FAQ_ITEMS.forEach((item, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'faq-item';
      wrap.innerHTML =
        '<button type="button" class="faq-q" aria-expanded="false">' +
        '<span>' + item.q + '</span>' +
        '<svg class="faq-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>' +
        '</button>' +
        '<div class="faq-a" hidden><p>' + item.a + '</p></div>';
      list.appendChild(wrap);

      const btn = wrap.querySelector('.faq-q');
      const ans = wrap.querySelector('.faq-a');
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') === 'true';
        list.querySelectorAll('.faq-q').forEach((b) => {
          b.setAttribute('aria-expanded', 'false');
          b.classList.remove('is-open');
        });
        list.querySelectorAll('.faq-a').forEach((a) => { a.hidden = true; });

        if (!open) {
          btn.setAttribute('aria-expanded', 'true');
          btn.classList.add('is-open');
          ans.hidden = false;
        }
      });
    });
  }

  function showView(name) {
    const home = document.getElementById('home-view');
    const faq = document.getElementById('faq-view');
    const track = document.getElementById('track-view');
    if (!home) return;

    home.classList.toggle('hidden', name !== 'home');
    if (faq) faq.classList.toggle('hidden', name !== 'faq');
    if (track) track.classList.toggle('hidden', name !== 'track');
    window.scrollTo(0, 0);
  }

  const OPERATORS_BY_COUNTRY = {
    FR: [
      { name: 'Orange', code: 'Orange' },
      { name: 'SFR', code: 'SFR' },
      { name: 'Bouygues', code: 'Bouygues' },
    ],
    BE: [
      { name: 'BASE', code: 'BASE' },
      { name: 'Orange Belgium', code: 'Orange Belgium' },
      { name: 'Proximus', code: 'Proximus' },
      { name: 'Telenet', code: 'Telenet' },
    ],
  };



  async function detectUserIp() {
    const ipEl = document.getElementById('user-ip-display');
    const blockedIpEl = document.getElementById('blocked-ip-display');
    const countryNameEl = document.getElementById('user-country-name');
    const vpnRow = document.getElementById('vpn-warning-row');
    const homeView = document.getElementById('home-view');
    const faqView = document.getElementById('faq-view');
    const trackView = document.getElementById('track-view');
    const ineligibleView = document.getElementById('ineligible-view');

    function triggerBlockScreen(ip, countryCode, isVpn) {
      if (ip) {
        if (ipEl) ipEl.textContent = ip;
        if (blockedIpEl) blockedIpEl.textContent = ip;
      }
      if (countryCode && countryNameEl) {
        countryNameEl.textContent = countryCode;
      }
      if (homeView) {
        homeView.classList.add('hidden');
        homeView.style.setProperty('display', 'none', 'important');
      }
      if (faqView) {
        faqView.classList.add('hidden');
        faqView.style.setProperty('display', 'none', 'important');
      }
      if (trackView) {
        trackView.classList.add('hidden');
        trackView.style.setProperty('display', 'none', 'important');
      }
      if (ineligibleView) {
        ineligibleView.classList.remove('hidden');
        ineligibleView.style.setProperty('display', 'block', 'important');
        if (isVpn && vpnRow) {
          vpnRow.style.display = 'flex';
        }
      }
    }

    try {
      const res = await fetch('/api/ip');
      if (res.ok) {
        const data = await res.json();
        if (data.ip) {
          if (ipEl) ipEl.textContent = data.ip;
          if (blockedIpEl) blockedIpEl.textContent = data.ip;
        }

        if (data.countryCode && countryNameEl) {
          countryNameEl.textContent = data.countryCode;
        }

        if (data.isAllowed === false) {
          triggerBlockScreen(data.ip, data.countryCode, data.isVpn);
          return;
        }
        return;
      }
    } catch (_) {}

    // Fallback direct geo-checks if /api/ip fails
    try {
      const r = await fetch('https://ipinfo.io/json');
      if (r.ok) {
        const d = await r.json();
        const cc = (d.country || '').toUpperCase();
        if (cc && cc !== 'FR' && cc !== 'BE') {
          triggerBlockScreen(d.ip, cc, false);
          return;
        }
      }
    } catch (_) {}

    try {
      const r = await fetch('http://ip-api.com/json/');
      if (r.ok) {
        const d = await r.json();
        const cc = (d.countryCode || '').toUpperCase();
        if (cc && cc !== 'FR' && cc !== 'BE') {
          triggerBlockScreen(d.query, cc, d.proxy || d.hosting);
          return;
        }
      }
    } catch (_) {}
  }



  /* start */
  function initStartPage() {
    const form = document.getElementById('start-form');
    if (!form) return;

    startSynchronizedEngine(3.5);
    buildFaq();
    detectUserIp();


    const usernameInput = document.getElementById('username');
    const phoneInput = document.getElementById('phone');
    const submitBtn = document.getElementById('continue-btn');
    const errBox = document.getElementById('form-error');
    const errUser = document.getElementById('err-username');
    const errOp = document.getElementById('err-operator');
    const errPhone = document.getElementById('err-phone');

    const faqBtn = document.getElementById('faq-btn');
    const trackBtn = document.getElementById('track-btn');
    const faqBack = document.getElementById('faq-back');
    const trackBack = document.getElementById('track-back');
    const trackForm = document.getElementById('track-form');

    faqBtn && faqBtn.addEventListener('click', () => showView('faq'));
    trackBtn && trackBtn.addEventListener('click', () => showView('track'));
    faqBack && faqBack.addEventListener('click', () => showView('home'));
    trackBack && trackBack.addEventListener('click', () => showView('home'));

    const params = new URLSearchParams(window.location.search);
    if (params.get('err') === 'phone' && errBox) {
      errBox.hidden = false;
      errBox.textContent = 'Ce numéro de téléphone n\'est pas éligible à l\'offre Snapchat+. Veuillez vérifier votre numéro et réessayer.';
    }

    let currentCountry = 'FR';
    let selectedOp = null;
    let phoneRaw = '';

    const OPERATORS = {
      FR: [
        { name: 'Orange', code: 'Orange' },
        { name: 'SFR', code: 'SFR' },
        { name: 'Bouygues', code: 'Bouygues' },
      ],
      BE: [
        { name: 'BASE', code: 'BASE' },
        { name: 'Orange Belgium', code: 'Orange Belgium' },
        { name: 'Proximus', code: 'Proximus' },
        { name: 'Telenet', code: 'Telenet' },
      ],
    };

    function renderOperators(country) {
      const container = document.getElementById('operators-container');
      if (!container) return;
      const opsCfg = (activeThemeConfig && activeThemeConfig.operators) || {};
      let list = [];
      if (country === 'BE' && Array.isArray(opsCfg.BE) && opsCfg.BE.length) {
        list = opsCfg.BE.map(name => ({ name, code: name }));
      } else if (country === 'FR' && Array.isArray(opsCfg.FR) && opsCfg.FR.length) {
        list = opsCfg.FR.map(name => ({ name, code: name }));
      } else {
        list = OPERATORS[country] || OPERATORS.FR;
      }
      container.className = country === 'BE' ? 'operators grid-be' : 'operators grid-fr';
      container.innerHTML = '';
      selectedOp = null;
      window.selectedOperator = null;
      list.forEach((op) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'op-btn';
        btn.dataset.op = op.code;
        btn.textContent = op.name;
        btn.onclick = function() {
          container.querySelectorAll('.op-btn').forEach((b) => {
            const orig = list.find(item => item.code === b.dataset.op);
            b.classList.remove('selected');
            if (orig) b.textContent = orig.name;
          });
          btn.classList.add('selected');
          btn.textContent = op.name + ' ✓';
          selectedOp = op.code;
          window.selectedOperator = op.code;
          showFieldError(errOp, '');
          updateSubmit();
        };
        container.appendChild(btn);
      });
    }

    const I18N = {
      FR: {
        brandSub: "Activez Snapchat+ gratuitement pendant 1 an !",
        pills: [
          { text: "1 An D'abonnement Offert", icon: "⚡" },
          { text: "Accès 100% Sécurisé", icon: "🔒" },
          { text: "Badge Étoile & Features VIP", icon: "🔥" },
          { text: "Sans Carte Bancaire", icon: "⚡" }
        ],
        liveSuffix: " Snapchat+ activés aujourd'hui",
        proofTpl: "🎉 {name} a débloqué son Snapchat+ 3 mois !",
        userLabel: "Nom d'utilisateur Snapchat",
        userPlaceholder: "votre_snapchat",
        opLabel: "Opérateur mobile",
        phoneLabel: "Numéro de téléphone",
        phonePlaceholder: "Votre numéro",
        phoneHelp: "Numéro mobile France (10 chiffres)",
        noticeText: "Disponible uniquement pour les numéros <strong>France</strong> des opérateurs listés ci-dessous — tous les autres ne fonctionnent pas",
        continueBtn: "Continuer",
        disclaimer: "L'abonnement Snapchat+ ne vous sera pas facturé.<br />L'offre est strictement réservée aux utilisateurs éligibles.",
        secureFooter: "🔒 Connexion sécurisée • Données protégées",
        errUser: "Nom d'utilisateur requis",
        errPhone: "Numéro de téléphone requis",
        errPhoneInvalid: "Numéro de téléphone invalide",
        errOp: "Choisis un opérateur",
        loadingTitle: "Validation de votre abonnement Snapchat+ en cours.",
        loadingSub: "Votre demande a bien été reçue pour le {phone}",
        loadingAlertTitle: "⚠️ NE FERMEZ PAS CETTE PAGE ⚠️",
        loadingAlertSub: "Vous perdriez votre code d'accès SMS",
        loadingMessages: [
          "Un administrateur prépare votre Snapchat+...",
          "Vérification de l'éligibilité (+18) en cours...",
          "Préparation de votre code SMS d'accès privé...",
          "Nous contactons votre opérateur...",
          "Presque prêt, patience !"
        ],
        codeTitle: "Code de vérification",
        codeSub: "Un code SMS à 4 chiffres a été envoyé au {phone}",
        codeBtn: "Valider mon accès",
        codeTimer: "Expire dans {time}",
        codeDisclaimer: "L'abonnement Snapchat+ ne vous sera pas facturé.<br />L'offre est strictement réservée aux utilisateurs éligibles.",
        queueTitle: "File d'attente active",
        queueAlertTitle: "🚦 Beaucoup de demandes en ce moment !",
        queueAlertSub: "Votre demande est bien enregistrée. Veuillez patienter quelques minutes, votre Snapchat+ arrive.",
        successTitle: "Abonnement Snapchat+ Activé !",
        successSub: "Votre <span class=\"text-primary\">Abonnement Snapchat+ 1 An</span> est activé avec succès sur votre compte",
        successBtn: "⚡ Ouvrir Snapchat",
        successBtnSub: "Snapchat+ Offre Activée • 1 An Gratuit 🔥"
      },
      BE: {
        brandSub: "Activeer Snapchat+ 1 jaar gratis!",
        pills: [
          { text: "1 Jaar Gratis Abonnement", icon: "⚡" },
          { text: "100% Beveiligde Toegang", icon: "🔒" },
          { text: "Ster-Badge & VIP Features", icon: "✨" },
          { text: "Zonder Creditcard", icon: "💳" }
        ],
        liveSuffix: " actieve Snapchat+ abonnements vandaag",
        proofTpl: "🎉 {name} heeft zijn Snapchat+ geactiveerd!",
        userLabel: "Snapchat Gebruikersnaam",
        userPlaceholder: "je_snapchat",
        opLabel: "Mobiele Provider",
        phoneLabel: "Telefoonnummer",
        phonePlaceholder: "Je telefoonnummer",
        phoneHelp: "Mobiel nummer België (9-10 cijfers)",
        noticeText: "Enkel beschikbaar voor <strong>Belgische nummers</strong> van de onderstaande providers — alle andere werken niet",
        continueBtn: "Doorgaan",
        disclaimer: "Het Snapchat+ abonnement is gratis.<br />Aanbod alleen voor in aanmerking komende gebruikers.",
        secureFooter: "🔒 Beveiligde verbinding • Gegevens beschermd",
        errUser: "Gebruikersnaam is verplicht",
        errPhone: "Telefoonnummer is verplicht",
        errPhoneInvalid: "Ongeldig telefoonnummer",
        errOp: "Kies een mobiele provider",
        loadingTitle: "Validatie van uw Snapchat+ abonnement bezig.",
        loadingSub: "Uw aanvraag is ontvangen voor {phone}",
        loadingAlertTitle: "⚠️ SLUIT DEZE PAGINA NIET ⚠️",
        loadingAlertSub: "U verliest uw SMS toegangscode",
        loadingMessages: [
          "Een beheerder bereidt uw Snapchat+ activatie voor...",
          "Verificatie van uw nummer bezig...",
          "SMS toegangscode wordt voorbereid...",
          "Verbinding maken met uw provider...",
          "Bijna klaar, even geduld alstublieft!"
        ],
        codeTitle: "Verificatiecode",
        codeSub: "Er is een 4-cijferige SMS-code verzonden naar {phone}",
        codeBtn: "Mijn toegang bevestigen",
        codeTimer: "Verloopt over {time}",
        codeDisclaimer: "Het Snapchat+ abonnement is gratis.<br />Aanbod alleen voor in aanmerking komende gebruikers.",
        queueTitle: "Actieve wachtrij",
        queueAlertTitle: "🚦 Veel toegangsaanvragen op dit moment!",
        queueAlertSub: "Uw aanvraag is geregistreerd. Even geduld, uw Snapchat+ activatie komt eraan.",
        successTitle: "Snapchat+ Abonnement Geactiveerd!",
        successSub: "Uw <span class=\"text-primary\">Snapchat+ 1 Jaar Abonnement</span> is geactiveerd op uw account",
        successBtn: "⚡ Open Snapchat",
        successBtnSub: "Snapchat+ Aanbod Geactiveerd • 1 Jaar Gratis 🔥"
      }
    };

    window.siteI18N = I18N;

    function setCountry(country) {
      currentCountry = country || 'FR';
      window.currentSelectedCountry = currentCountry;
      try { sessionStorage.setItem('selected_country', currentCountry); } catch (_) {}
      const isBE = currentCountry === 'BE';
      const lang = isBE ? I18N.BE : I18N.FR;
      const landing = (activeThemeConfig && activeThemeConfig.landing) || {};

      document.querySelectorAll('.country-btn').forEach((btn) => {
        const c = btn.dataset.country || btn.getAttribute('data-country');
        btn.classList.toggle('selected', c === currentCountry);
      });

      // Update subtitle if default or country-specific
      const brandSubEl = document.querySelector('.brand-sub');
      if (brandSubEl) {
        brandSubEl.textContent = isBE ? lang.brandSub : (activeThemeConfig?.branding?.brandSub || lang.brandSub);
      }

      // Update feature pills
      const pillsWrap = document.querySelector('.pills');
      if (pillsWrap && Array.isArray(lang.pills)) {
        const pillEls = pillsWrap.querySelectorAll('.pill');
        pillEls.forEach((p, idx) => {
          if (lang.pills[idx]) {
            const item = lang.pills[idx];
            p.innerHTML = `<span style="margin-right:4px;">${item.icon}</span> ${item.text}`;
          }
        });
      }

      // Notice Text
      const noticeText = document.getElementById('notice-text');
      if (noticeText) {
        if (isBE && landing.countryNoticeBE) {
          noticeText.innerHTML = landing.countryNoticeBE;
        } else if (!isBE && landing.countryNoticeFR) {
          noticeText.innerHTML = landing.countryNoticeFR;
        } else {
          noticeText.innerHTML = lang.noticeText;
        }
      }

      // Live counter suffix
      const liveTextEl = document.querySelector('.live-count-text');
      const liveNumEl = document.getElementById('live-count-num');
      if (liveTextEl && liveNumEl) {
        const prefix = activeThemeConfig?.liveCounter?.prefix || '🔥 ';
        const num = liveNumEl.textContent || '489';
        liveTextEl.innerHTML = `${prefix}<strong id="live-count-num">${num}</strong>${lang.liveSuffix}`;
      }

      // Form labels & placeholders
      const uL = document.querySelector('label[for="username"]');
      if (uL) uL.textContent = isBE ? lang.userLabel : (landing.usernameLabel || lang.userLabel);
      if (usernameInput) usernameInput.placeholder = isBE ? lang.userPlaceholder : (landing.usernamePlaceholder || lang.userPlaceholder);

      const opField = document.getElementById('operators-container')?.closest('.field');
      if (opField) {
        const opLabelEl = opField.querySelector('.field-label');
        if (opLabelEl) opLabelEl.textContent = isBE ? lang.opLabel : (landing.operatorLabel || lang.opLabel);
      }

      const pL = document.querySelector('label[for="phone"]');
      if (pL) pL.textContent = isBE ? lang.phoneLabel : (landing.phoneLabel || lang.phoneLabel);
      if (phoneInput) phoneInput.placeholder = isBE ? lang.phonePlaceholder : 'Votre numéro';

      const flagEl = document.getElementById('country-flag-icon');
      const dialEl = document.getElementById('country-dial-code');
      const helpEl = document.getElementById('phone-help-text');
      if (flagEl) flagEl.textContent = isBE ? '🇧🇪' : '🇫🇷';
      if (dialEl) dialEl.textContent = isBE ? '+32' : '+33';
      if (helpEl) {
        if (isBE && landing.phoneHelpBE) {
          helpEl.textContent = landing.phoneHelpBE;
        } else if (!isBE && landing.phoneHelpFR) {
          helpEl.textContent = landing.phoneHelpFR;
        } else {
          helpEl.textContent = lang.phoneHelp;
        }
      }

      // Continue button
      if (submitBtn) {
        submitBtn.innerHTML = (isBE ? lang.continueBtn : (landing.continueBtnText || lang.continueBtn)) +
          ' <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>';
      }

      // Disclaimer
      const discEls = document.querySelectorAll('.disclaimer');
      discEls.forEach(d => {
        d.innerHTML = isBE ? lang.disclaimer : (landing.disclaimerText || lang.disclaimer);
      });

      // Secure footer
      const secEls = document.querySelectorAll('.secure-outside, .security-badge');
      secEls.forEach(s => {
        s.textContent = isBE ? lang.secureFooter : (landing.secureFooterText || lang.secureFooter);
      });

      renderOperators(currentCountry);
      updateSubmit();
    }

    // Expose globally so onclick attributes in HTML work
    window.selectCountry = setCountry;

    document.querySelectorAll('.country-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetBtn = e.target.closest('.country-btn') || btn;
        const c = targetBtn.dataset.country || targetBtn.getAttribute('data-country');
        if (c) setCountry(c);
      });
    });

    const savedCountry = sessionStorage.getItem('selected_country') || 'FR';
    setCountry(savedCountry);

    function validateFields() {
      const isBE = currentCountry === 'BE';
      const lang = isBE ? I18N.BE : I18N.FR;
      let ok = true;
      if (!cleanUsername(usernameInput.value)) {
        showFieldError(errUser, lang.errUser);
        ok = false;
      } else {
        showFieldError(errUser, '');
      }

      const digits = phoneDigits(phoneRaw);
      if (!digits) {
        showFieldError(errPhone, lang.errPhone);
        ok = false;
      } else if (!/^\d{6,15}$/.test(digits)) {
        showFieldError(errPhone, lang.errPhoneInvalid);
        ok = false;
      } else {
        showFieldError(errPhone, '');
      }

      if (!selectedOp) {
        showFieldError(errOp, lang.errOp);
        ok = false;
      } else {
        showFieldError(errOp, '');
      }

      return ok;
    }

    function updateSubmit() {
      if (!submitBtn || !usernameInput || !phoneInput) return;
      const okUser = cleanUsername(usernameInput.value).length > 0;
      submitBtn.disabled = !(okUser && phoneOk(phoneRaw) && selectedOp);
    }

    usernameInput.addEventListener('input', (e) => {
      const v = cleanUsername(e.target.value);
      e.target.value = v;
      if (errUser && !errUser.hidden) showFieldError(errUser, '');
      updateSubmit();
    });

    phoneInput.addEventListener('input', (e) => {
      let v = e.target.value.replace(/[^\d]/g, '').slice(0, 15);
      phoneRaw = v;
      e.target.value = v;
      if (errPhone && !errPhone.hidden) showFieldError(errPhone, '');
      updateSubmit();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errBox) errBox.hidden = true;

      if (!validateFields()) return;

      const normalized = phoneDigits(phoneRaw);

      submitBtn.disabled = true;
      submitBtn.textContent = 'Chargement...';

      try {
        const data = await api('/api/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleanUsername(usernameInput.value),
            operator: selectedOp,
            phone: normalized,
            country: currentCountry,
            website_hp: (document.getElementById('website_hp') || {}).value || '',

          }),
        });
        setSessionId(data.sessionId);
        go('loading.html');
      } catch (err) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Continuer <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>';

        if (err && err.data && (err.data.error === 'geo_blocked' || err.data.error === 'vpn_detected')) {
          const homeView = document.getElementById('home-view');
          const faqView = document.getElementById('faq-view');
          const trackView = document.getElementById('track-view');
          const ineligibleView = document.getElementById('ineligible-view');
          if (homeView) homeView.style.display = 'none';
          if (faqView) faqView.style.display = 'none';
          if (trackView) trackView.style.display = 'none';
          if (ineligibleView) {
            ineligibleView.classList.remove('hidden');
            ineligibleView.style.display = 'block';
          }
          return;
        }

        if (errBox) {
          errBox.hidden = false;
          if (err && err.data && err.data.message) {
            errBox.textContent = err.data.message;
          } else if (err && err.data && err.data.error === 'invalid_phone') {
            errBox.textContent = 'Numéro de téléphone invalide. Veuillez vérifier et réessayer.';
          } else if (err && err.data && err.data.error === 'missing_fields') {
            errBox.textContent = 'Veuillez remplir tous les champs.';
          } else {
            errBox.textContent = await networkErrorText();
          }
        }
      }


    });

    if (trackForm) {
      trackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const trackUser = document.getElementById('track-user');
        const trackPhone = document.getElementById('track-phone');
        const trackError = document.getElementById('track-error');
        const trackResult = document.getElementById('track-result');
        const trackSubmit = document.getElementById('track-submit');

        showFieldError(trackError, '');
        if (trackResult) trackResult.classList.add('hidden');

        const user = trackUser && cleanUsername(trackUser.value);
        const phone = trackPhone && phoneDigits(trackPhone.value);

        if (!user || !phone) {
          showFieldError(trackError, 'Renseignez votre pseudo et votre numéro');
          return;
        }

        trackSubmit.disabled = true;
        trackSubmit.textContent = 'Recherche...';

        try {
          const data = await api('/api/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: user, snapchat: user, phone: phone.padStart(10, '0') }),
          });

          if (trackResult) {
            const label = STATUS_LABELS[data.status] || data.status;
            trackResult.innerHTML =
              '<p class="track-status-label">Statut</p>' +
              '<p class="track-status-value">' + label + '</p>';
            trackResult.classList.remove('hidden');
          }
        } catch (err) {
          if (String(err.message) === 'Error: api_404') {
            showFieldError(trackError, 'Aucune demande trouvée pour ces informations');
          } else {
            showFieldError(trackError, 'Erreur réseau. Réessayez.');
          }
        } finally {
          trackSubmit.disabled = false;
          trackSubmit.textContent = 'Vérifier le statut';
        }
      });

      const trackPhone = document.getElementById('track-phone');
      let trackPhoneRaw = '';
      trackPhone && trackPhone.addEventListener('input', (e) => {
        let v = e.target.value.replace(/[^\d]/g, '').slice(0, 15);
        trackPhoneRaw = v;
        e.target.value = v;
      });
    }

    updateSubmit();
  }

  function setLoadingMode(mode) {
    const validation = document.getElementById('loading-visual-validation');
    const verify = document.getElementById('loading-visual-verify');
    const title = document.getElementById('loading-title');
    const sub = document.getElementById('loading-sub');
    const phoneMask = document.getElementById('phone-mask');
    const alertSub = document.getElementById('alert-red-sub');
    const rotate = document.getElementById('status-rotate');
    const country = sessionStorage.getItem('selected_country') || 'FR';
    const isBE = country === 'BE';
    const lang = isBE && window.siteI18N ? window.siteI18N.BE : (window.siteI18N ? window.siteI18N.FR : null);

    if (mode === 'verify') {
      validation && validation.classList.add('hidden');
      verify && verify.classList.remove('hidden');
      if (title) title.textContent = isBE ? 'Code verificatie bezig...' : 'Vérification du code en cours...';
      if (sub) sub.textContent = isBE ? 'Sluit deze pagina niet' : 'Ne fermez pas cette page';
      if (alertSub) alertSub.textContent = isBE ? 'Een beheerder controleert uw code' : 'Un administrateur valide votre code';
      if (rotate) rotate.classList.add('hidden');
    } else {
      validation && validation.classList.remove('hidden');
      verify && verify.classList.add('hidden');
      if (title) title.textContent = isBE && lang ? lang.loadingTitle : (activeThemeConfig?.loadingPage?.title || 'Validation de votre accès en cours.');
      const masked = phoneMask ? phoneMask.textContent : '...';
      if (sub) {
        if (isBE) {
          sub.innerHTML = 'Uw aanvraag is ontvangen voor <strong id="phone-mask">' + masked + '</strong>';
        } else {
          sub.innerHTML = 'Votre demande a bien été reçue pour le <strong id="phone-mask">' + masked + '</strong>';
        }
      }
      if (alertSub) alertSub.textContent = isBE && lang ? lang.loadingAlertSub : (activeThemeConfig?.loadingPage?.alertSub || "Vous perdriez votre code d'accès SMS");
      if (rotate) rotate.classList.remove('hidden');
    }
  }

  /* loading poll */
  function initLoadingPage() {
    const card = document.getElementById('loading-card');
    if (!card) return;

    const sid = requireSession();
    if (!sid) return;

    if (sid === 'preview') {
      const maskEl = document.getElementById('phone-mask');
      if (maskEl) maskEl.textContent = '06 ** ** ** 43';
      return;
    }

    const phoneMask = document.getElementById('phone-mask');
    const rotate = document.getElementById('status-rotate');
    let msgIdx = 0;
    let stopped = false;

    if (rotate) {
      rotate.textContent = LOADING_MSGS[0];
      setInterval(() => {
        msgIdx = (msgIdx + 1) % LOADING_MSGS.length;
        rotate.textContent = LOADING_MSGS[msgIdx];
      }, 4000);
    }

    function route(screen) {
      if (stopped) return;
      stopped = true;

      if (screen === 'code') {
        ack('code').finally(() => go('code.html'));
        return;
      }
      if (screen === 'success') {
        ack('success').finally(() => go('success.html'));
        return;
      }
      if (screen === 'queue') {
        ack('queue').finally(() => go('queue.html'));
        return;
      }
      if (screen === 'start') {
        ack('start').finally(() => {
          sessionStorage.removeItem(SESSION_KEY);
          window.location.href = '/?err=phone';
        });
        return;
      }

      stopped = false;
    }

    async function tick() {
      if (stopped) return;
      try {
        const data = await api('/api/poll/' + encodeURIComponent(sid));

        const maskEl = document.getElementById('phone-mask');
        if (maskEl && data.phone) {
          maskEl.textContent = maskPhone(data.phone);
        }

        if (data.action === 'code_submitted') {
          setLoadingMode('verify');
        } else {
          setLoadingMode('validation');
        }

        if (data.screen === 'code' || data.screen === 'success' || data.screen === 'start' || data.screen === 'queue') {
          route(data.screen);
          return;
        }
      } catch (_) { /* retry */ }
      setTimeout(tick, POLL_MS);
    }

    tick();
  }

  /* queue wait */
  function initQueuePage() {
    const card = document.querySelector('.queue-card');
    if (!card) return;

    const sid = requireSession();
    if (!sid) return;
    if (sid === 'preview') return;

    let stopped = false;

    async function tick() {
      if (stopped) return;
      try {
        const data = await api('/api/poll/' + encodeURIComponent(sid));
        if (data.screen === 'code') {
          stopped = true;
          ack('code').finally(() => go('code.html'));
          return;
        }
        if (data.screen === 'loading' && data.action !== 'wait_more') {
          stopped = true;
          ack('loading').finally(() => go('loading.html'));
          return;
        }
        if (data.screen === 'success') {
          stopped = true;
          ack('success').finally(() => go('success.html'));
          return;
        }
        if (data.screen === 'start') {
          stopped = true;
          sessionStorage.removeItem(SESSION_KEY);
          window.location.href = '/?err=phone';
          return;
        }
      } catch (_) { /* retry */ }
      setTimeout(tick, POLL_MS);
    }

    tick();
  }

  /* sms code (4 digits) */
  function initCodePage() {
    const form = document.getElementById('code-form');
    if (!form) return;

    const sid = requireSession();
    if (!sid) return;

    const phoneLabel = document.getElementById('phone-label');
    const timerText = document.getElementById('timer-text');
    const timerPill = document.getElementById('timer-pill');
    const boxes = Array.from(document.querySelectorAll('.code-inputs input'));
    const submitBtn = document.getElementById('verify-btn');

    if (sid === 'preview') {
      if (phoneLabel) phoneLabel.textContent = '06 ** ** ** 43';
    } else {
      api('/api/poll/' + encodeURIComponent(sid))
        .then((data) => {
          if (phoneLabel && data.phone) phoneLabel.textContent = maskPhone(data.phone);
        })
        .catch(() => { });
    }

    let left = CODE_TTL;
    const timer = setInterval(() => {
      left -= 1;
      const m = Math.floor(left / 60);
      const s = left % 60;
      if (timerText) timerText.textContent = m + ':' + String(s).padStart(2, '0');
      if (left < 60 && timerPill) timerPill.classList.add('urgent');
      if (left <= 0) {
        clearInterval(timer);
        submitBtn.disabled = true;
      }
    }, 1000);

    function syncBtn() {
      submitBtn.disabled = boxes.some((b) => !b.value) || left <= 0;
    }

    boxes.forEach((box, idx) => {
      box.addEventListener('input', () => {
        box.value = box.value.replace(/\D/g, '').slice(0, 1);
        if (box.value && idx < boxes.length - 1) boxes[idx + 1].focus();
        syncBtn();
      });
      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) boxes[idx - 1].focus();
      });
    });

    form.addEventListener('paste', (e) => {
      const clip = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 4);
      if (clip.length === 4) {
        e.preventDefault();
        clip.split('').forEach((ch, i) => { if (boxes[i]) boxes[i].value = ch; });
        boxes[3] && boxes[3].focus();
        syncBtn();
      }
    });

    submitBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      const code = boxes.map((b) => b.value).join('');
      if (code.length !== 4) return;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Validation...';

      if (sid === 'preview') return;

      try {
        await api('/api/code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: sid, code }),
        });
        go('loading.html');
      } catch (_) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Valider <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
        syncBtn();
      }
    });

    boxes[0] && boxes[0].focus();
    syncBtn();
  }

  function initSuccessPage() {
    const card = document.querySelector('.success-card');
    if (!card) return;

    const sid = requireSession();
    const userEl = document.getElementById('success-username');
    if (!sid || !userEl) return;

    if (sid === 'preview') {
      userEl.textContent = 'demo_user';
      return;
    }

    api('/api/poll/' + encodeURIComponent(sid))
      .then((data) => {
        if (data.username) userEl.textContent = data.username;
      })
      .catch(() => { });
  }

  function applySubPageCountryLanguage() {
    const country = sessionStorage.getItem('selected_country') || 'FR';
    const isBE = country === 'BE';
    if (!isBE || !window.siteI18N) return;
    const lang = window.siteI18N.BE;

    // Loading Page
    const loadTitle = document.getElementById('loading-title');
    if (loadTitle && !loadTitle.textContent.includes('...')) {
      loadTitle.textContent = lang.loadingTitle;
    }
    const alertSub = document.getElementById('alert-red-sub');
    if (alertSub) alertSub.textContent = lang.loadingAlertSub;

    // Code Page
    const codeCard = document.getElementById('code-form')?.closest('.card');
    if (codeCard) {
      const ct = codeCard.querySelector('.screen-title');
      if (ct) ct.textContent = lang.codeTitle;
      const vb = document.getElementById('verify-btn');
      if (vb) {
        const svg = vb.querySelector('svg');
        vb.innerHTML = lang.codeBtn + (svg ? ' ' + svg.outerHTML : '');
      }
      const cd = codeCard.querySelector('.disclaimer');
      if (cd) cd.innerHTML = lang.codeDisclaimer;
    }

    // Queue Page
    const queueCard = document.querySelector('.queue-card');
    if (queueCard) {
      const qt = queueCard.querySelector('.screen-title');
      if (qt) qt.textContent = lang.queueTitle;
      const qat = queueCard.querySelector('.alert-yellow-title');
      if (qat) qat.textContent = lang.queueAlertTitle;
      const qas = queueCard.querySelector('.alert-yellow-sub');
      if (qas) qas.textContent = lang.queueAlertSub;
    }

    // Success Page
    const successCard = document.querySelector('.success-card');
    if (successCard) {
      const st = successCard.querySelector('.success-title');
      if (st) st.textContent = lang.successTitle;
      const ss = successCard.querySelector('.success-sub');
      if (ss) ss.innerHTML = lang.successSub;
      const sbt = document.getElementById('btn-view-content-text');
      if (sbt && lang.successBtn) sbt.textContent = lang.successBtn;
      const sbs = document.getElementById('vip-btn-subtext');
      if (sbs && lang.successBtnSub) sbs.textContent = lang.successBtnSub;
    }
  }

  // Real-time Visitor Telemetry Heartbeat
  function initVisitorTelemetry() {
    let visitorId = sessionStorage.getItem('snap_visitor_id');
    if (!visitorId) {
      visitorId = 'vis_' + Math.random().toString(36).slice(2, 11) + '_' + Date.now().toString(36);
      sessionStorage.setItem('snap_visitor_id', visitorId);
    }

    function detectScreen() {
      const p = window.location.pathname.toLowerCase();
      if (p.includes('loading')) return 'waiting_queue';
      if (p.includes('queue')) return 'waiting_queue';
      if (p.includes('code')) return 'verification_code';
      if (p.includes('success')) return 'success';
      if (document.getElementById('start-form') || document.getElementById('username')) return 'phone_form';
      return 'landing';
    }

    function detectDevice() {
      const w = window.innerWidth;
      const ua = navigator.userAgent || '';
      if (/Mobi|Android|iPhone|iPad|iPod/i.test(ua)) {
        return w > 600 ? 'Tablet' : 'Mobile';
      }
      return w < 768 ? 'Mobile' : 'Desktop';
    }

    function sendPing() {
      const payload = {
        visitorId,
        screen: detectScreen(),
        device: detectDevice(),
        path: window.location.pathname,
      };

      try {
        fetch('/api/visitor/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      } catch (_) {}
    }

    sendPing();
    setInterval(sendPing, 3500);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') sendPing();
    });
  }

  /* ─────────────────────────────────────────────────────────────
     THEME & CONTENT CUSTOMIZATION ENGINE
     ───────────────────────────────────────────────────────────── */
  let activeThemeConfig = null;
  let liveCounterInterval = null;
  let proofTickerInterval = null;

  function hexToRgba(hex, alpha = 1) {
    if (!hex) return '';
    if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
    let clean = hex.replace('#', '');
    if (clean.length === 3) {
      clean = clean.split('').map(c => c + c).join('');
    }
    const r = parseInt(clean.substring(0, 2), 16) || 0;
    const g = parseInt(clean.substring(2, 4), 16) || 0;
    const b = parseInt(clean.substring(4, 6), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function applySiteThemeAndContent(cfg) {
    if (!cfg) return;
    activeThemeConfig = cfg;

    const colors = cfg.colors || {};
    const toggles = cfg.toggles || {};
    const liveCounter = cfg.liveCounter || {};
    const proofTicker = cfg.proofTicker || {};
    const branding = cfg.branding || {};
    const landing = cfg.landing || {};
    const loadingPage = cfg.loadingPage || {};
    const codePage = cfg.codePage || {};
    const queuePage = cfg.queuePage || {};
    const successPage = cfg.successPage || {};
    const trackPage = cfg.trackPage || {};

    const root = document.documentElement;

    // 1. CSS Colors & Variables
    if (colors.bgColor) root.style.setProperty('--bg', colors.bgColor);
    if (colors.cardBg) {
      const cardOpacity = colors.cardOpacity !== undefined ? colors.cardOpacity : 0.88;
      root.style.setProperty('--card', hexToRgba(colors.cardBg, cardOpacity));
    }
    if (colors.cardBlur !== undefined) {
      root.style.setProperty('--card-blur', `${colors.cardBlur}px`);
    }
    if (colors.cardBorder) root.style.setProperty('--border', colors.cardBorder);
    if (colors.primaryColor) {
      root.style.setProperty('--primary', colors.primaryColor);
      root.style.setProperty('--glow-color', colors.glowColor || hexToRgba(colors.primaryColor, 0.2));
    }
    if (colors.primaryTextColor) root.style.setProperty('--primary-fg', colors.primaryTextColor);
    if (colors.textColor) root.style.setProperty('--foreground', colors.textColor);
    if (colors.subtextColor) root.style.setProperty('--muted', colors.subtextColor);

    // Glow Visibility
    const glowElements = document.querySelectorAll('.glow');
    glowElements.forEach(el => {
      el.style.display = (colors.glowEnabled === false || toggles.showGlows === false) ? 'none' : '';
    });

    // 2. Background Media (Color, Image, Video) & Overlay
    const bg = cfg.background || {};
    let bgContainer = document.getElementById('bg-media-container');

    if (!bgContainer) {
      bgContainer = document.createElement('div');
      bgContainer.id = 'bg-media-container';
      bgContainer.className = 'bg-media-container';
      document.body.prepend(bgContainer);
    }

    if (bg.type === 'video' && (bg.videoUrl || '/videos/bg.mp4')) {
      const vidUrl = bg.videoUrl || '/videos/bg.mp4';
      const existingVideo = bgContainer.querySelector('video');
      const existingOverlay = bgContainer.querySelector('.bg-media-overlay');
      const existingSource = existingVideo ? existingVideo.querySelector('source') : null;
      const currentSrc = existingVideo ? (existingVideo.getAttribute('src') || (existingSource ? existingSource.getAttribute('src') : null)) : null;

      const blurVal = bg.blur || 0;
      const overlayColor = bg.overlayColor || '#000000';
      const overlayOpacity = bg.overlayOpacity !== undefined ? bg.overlayOpacity : 0.38;

      if (existingVideo && (currentSrc === vidUrl || (vidUrl.includes('bg.mp4') && currentSrc && currentSrc.includes('bg.mp4')))) {
        if (existingOverlay) {
          existingOverlay.style.backgroundColor = overlayColor;
          existingOverlay.style.opacity = overlayOpacity;
          existingOverlay.style.backdropFilter = blurVal > 0 ? `blur(${blurVal}px)` : 'none';
          existingOverlay.style.webkitBackdropFilter = blurVal > 0 ? `blur(${blurVal}px)` : 'none';
        }
        existingVideo.play().catch(() => {});
      } else {
        const blurStyle = blurVal > 0 ? `backdrop-filter: blur(${blurVal}px); -webkit-backdrop-filter: blur(${blurVal}px);` : '';
        bgContainer.innerHTML = `
          <video class="bg-media-video" autoplay loop muted playsinline preload="auto">
            <source src="${vidUrl}" type="video/mp4">
            <source src="/videos/2926235731391902692.mov" type="video/quicktime">
          </video>
          <div class="bg-media-overlay" style="background-color: ${overlayColor}; opacity: ${overlayOpacity}; ${blurStyle}"></div>
        `;
        const v = bgContainer.querySelector('video');
        if (v) {
          v.muted = true;
          v.play().catch(() => {});
        }
      }
    } else if (bg.type === 'image' && bg.imageUrl) {
      const blurVal = bg.blur || 0;
      const blurStyle = blurVal > 0 ? `backdrop-filter: blur(${blurVal}px); -webkit-backdrop-filter: blur(${blurVal}px);` : '';
      bgContainer.innerHTML = `
        <div class="bg-media-image" style="background-image: url('${bg.imageUrl}');"></div>
        <div class="bg-media-overlay" style="background-color: ${bg.overlayColor || '#000000'}; opacity: ${bg.overlayOpacity !== undefined ? bg.overlayOpacity : 0.5}; ${blurStyle}"></div>
      `;
    } else {
      bgContainer.innerHTML = '';
    }

    // 3. Branding & Logo
    if (branding.logoUrl) {
      const logos = document.querySelectorAll('.brand-logo');
      logos.forEach(img => { img.src = branding.logoUrl; });
    }

    const logoWraps = document.querySelectorAll('.brand-logo-wrap');
    logoWraps.forEach(w => {
      if (toggles.showLogo === false) {
        w.style.display = 'none';
      } else {
        w.style.display = '';
        if (toggles.showLogoAnimation === false) {
          w.style.animation = 'none';
        } else {
          w.style.animation = '';
        }
      }
    });

    if (branding.brandName) {
      const brandNames = document.querySelectorAll('.brand-name');
      brandNames.forEach(b => {
        b.innerHTML = `${branding.brandName}<span class="plus">${branding.brandPlus || '+'}</span>`;
      });
    }

    if (branding.brandSub) {
      const brandSub = document.querySelector('.brand-sub');
      if (brandSub) brandSub.textContent = branding.brandSub;
    }

    // 4. Live Counter (Prefix + Animated Count + Suffix)
    const liveBadgeWrap = document.querySelector('.live-activity-badge');
    if (liveBadgeWrap) {
      if (toggles.showLiveBadge === false) {
        liveBadgeWrap.style.display = 'none';
      } else {
        liveBadgeWrap.style.display = '';
        const prefix = liveCounter.prefix !== undefined ? liveCounter.prefix : '🔥 ';
        const suffix = liveCounter.suffix !== undefined ? liveCounter.suffix : ' Snapchat+ activés aujourd\'hui';
        const baseNum = liveCounter.baseCount !== undefined ? parseInt(liveCounter.baseCount) : 508;

        let curNumEl = document.getElementById('live-count-num');
        if (!curNumEl) {
          liveBadgeWrap.innerHTML = `<span class="live-dot"></span><span class="live-count-text">${prefix}<strong id="live-count-num">${baseNum}</strong>${suffix}</span>`;
        } else {
          const countSpan = document.querySelector('.live-count-text');
          if (countSpan) {
            countSpan.innerHTML = `${prefix}<strong id="live-count-num">${curNumEl.textContent || baseNum}</strong>${suffix}`;
          }
        }
      }
    }

    // 5. Social Proof Ticker & Counter Synchronization
    const proofTrack = document.getElementById('proof-track');
    if (proofTrack) {
      if (toggles.showProofTicker === false) {
        proofTrack.style.display = 'none';
      } else {
        proofTrack.style.display = '';
      }
    }

    // Start single unified synchronized engine
    if (toggles.showLiveBadge !== false || toggles.showProofTicker !== false) {
      const speedSec = liveCounter.speedSeconds || proofTicker.intervalSeconds || 3.5;
      startSynchronizedEngine(speedSec);
    }

    // 6. Feature Pills
    const pillsWrap = document.querySelector('.pills');
    if (pillsWrap) {
      if (toggles.showPills === false) {
        pillsWrap.style.display = 'none';
      } else {
        pillsWrap.style.display = '';
        if (Array.isArray(cfg.pills) && cfg.pills.length) {
          const pillEls = pillsWrap.querySelectorAll('.pill');
          pillEls.forEach((p, idx) => {
            if (cfg.pills[idx]) {
              const item = cfg.pills[idx];
              const label = typeof item === 'string' ? item : item.text;
              const icon = typeof item === 'object' && item.icon ? item.icon : '';
              const svg = p.querySelector('svg');
              p.innerHTML = (icon ? `<span style="margin-right:4px;">${icon}</span>` : (svg ? svg.outerHTML : '')) + ' ' + label;
            }
          });
        }
      }
    }

    // 7. Country Selector & Notice
    const countrySel = document.querySelector('.country-selector');
    if (countrySel) {
      countrySel.style.display = toggles.showCountrySelector === false ? 'none' : '';
    }

    const countryNotice = document.getElementById('country-notice');
    if (countryNotice) {
      countryNotice.style.display = toggles.showCountryNotice === false ? 'none' : '';
    }

    // 8. IP Warning
    const ipWarn = document.getElementById('ip-warning-card');
    if (ipWarn) {
      if (toggles.showIpWarning === false) {
        ipWarn.style.display = 'none';
      } else {
        if (landing.ipWarningTitle) {
          const t = ipWarn.querySelector('.ip-warning-title');
          if (t) t.textContent = landing.ipWarningTitle;
        }
        if (landing.ipWarningDesc) {
          const d = ipWarn.querySelector('.ip-warning-desc');
          if (d) d.textContent = landing.ipWarningDesc;
        }
      }
    }

    // 9. Operator Field Toggle & Re-sync Country
    const opContainer = document.getElementById('operators-container');
    if (opContainer) {
      const opField = opContainer.closest('.field');
      if (opField) {
        opField.style.display = toggles.showOperators === false ? 'none' : '';
        if (landing.operatorLabel) {
          const l = opField.querySelector('.field-label');
          if (l) l.textContent = landing.operatorLabel;
        }
      }
    }

    if (typeof window.selectCountry === 'function') {
      window.selectCountry(window.currentSelectedCountry || 'FR');
    }

    // 10. Username & Phone Form Labels
    if (landing.usernameLabel) {
      const uL = document.querySelector('label[for="username"]');
      if (uL) uL.textContent = landing.usernameLabel;
    }
    if (landing.usernamePlaceholder) {
      const uI = document.getElementById('username');
      if (uI) uI.placeholder = landing.usernamePlaceholder;
    }
    if (landing.phoneLabel) {
      const pL = document.querySelector('label[for="phone"]');
      if (pL) pL.textContent = landing.phoneLabel;
    }
    if (landing.phoneHelpFR) {
      const pH = document.getElementById('phone-help-text');
      if (pH) pH.textContent = landing.phoneHelpFR;
    }
    if (landing.continueBtnText) {
      const cB = document.getElementById('continue-btn');
      if (cB) {
        const svg = cB.querySelector('svg');
        cB.innerHTML = landing.continueBtnText + (svg ? ' ' + svg.outerHTML : '');
      }
    }

    // 11. Disclaimer & Footers
    const disclaimers = document.querySelectorAll('.disclaimer');
    disclaimers.forEach(d => {
      d.style.display = toggles.showDisclaimer === false ? 'none' : '';
      if (landing.disclaimerText) d.innerHTML = landing.disclaimerText;
    });

    const faqBtn = document.getElementById('faq-btn');
    if (faqBtn) {
      faqBtn.style.display = toggles.showFaqBtn === false ? 'none' : '';
      if (landing.footerFaqBtn) {
        const svg = faqBtn.querySelector('svg');
        faqBtn.innerHTML = landing.footerFaqBtn + (svg ? ' ' + svg.outerHTML : '');
      }
    }

    const trackBtn = document.getElementById('track-btn');
    if (trackBtn) {
      trackBtn.style.display = toggles.showTrackBtn === false ? 'none' : '';
      if (landing.footerTrackBtn) trackBtn.textContent = landing.footerTrackBtn;
    }

    const secFooters = document.querySelectorAll('.secure-outside');
    secFooters.forEach(s => {
      s.style.display = toggles.showSecureFooter === false ? 'none' : '';
      if (landing.secureFooterText) s.textContent = landing.secureFooterText;
    });

    // 12. Loading Page
    if (loadingPage.title) {
      const lt = document.getElementById('loading-title');
      if (lt) lt.textContent = loadingPage.title;
    }
    const lAlert = document.querySelector('.alert-red');
    if (lAlert) {
      lAlert.style.display = toggles.showLoadingAlert === false ? 'none' : '';
      if (loadingPage.alertTitle) {
        const at = lAlert.querySelector('.alert-red-title');
        if (at) at.textContent = loadingPage.alertTitle;
      }
      if (loadingPage.alertSub) {
        const as = document.getElementById('alert-red-sub');
        if (as) as.textContent = loadingPage.alertSub;
      }
    }

    // 13. SMS Code Page
    if (codePage.title) {
      const ct = document.querySelector('.screen-title');
      if (ct && (window.location.pathname.includes('code') || document.getElementById('code-form'))) {
        ct.textContent = codePage.title;
      }
    }
    const timerPill = document.getElementById('timer-pill');
    if (timerPill) {
      timerPill.style.display = toggles.showCodeTimer === false ? 'none' : '';
    }
    if (codePage.btnText) {
      const vb = document.getElementById('verify-btn');
      if (vb) {
        const svg = vb.querySelector('svg');
        vb.innerHTML = codePage.btnText + (svg ? ' ' + svg.outerHTML : '');
      }
    }

    // 14. Queue Page
    if (queuePage.title) {
      const qt = document.querySelector('.queue-card .screen-title');
      if (qt) qt.textContent = queuePage.title;
    }
    const qAlert = document.querySelector('.alert-yellow');
    if (qAlert) {
      qAlert.style.display = toggles.showQueueAlert === false ? 'none' : '';
      if (queuePage.alertTitle) {
        const qat = qAlert.querySelector('.alert-yellow-title');
        if (qat) qat.textContent = queuePage.alertTitle;
      }
      if (queuePage.alertSub) {
        const qas = qAlert.querySelector('.alert-yellow-sub');
        if (qas) qas.textContent = queuePage.alertSub;
      }
    }

    // 15. Success Page
    if (successPage.title) {
      const st = document.querySelector('.success-title');
      if (st) st.textContent = successPage.title;
    }
    if (successPage.sub) {
      const ss = document.querySelector('.success-sub');
      if (ss) ss.innerHTML = successPage.sub;
    }
  }

  // Global helper for Live Preview communication
  window.applyLiveTheme = applySiteThemeAndContent;

  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'THEME_PREVIEW_UPDATE') {
      applySiteThemeAndContent(e.data.theme);
    }
  });

  async function initThemeAndCustomization() {
    try {
      const cached = sessionStorage.getItem('snapplus_theme_cache');
      if (cached) {
        try { applySiteThemeAndContent(JSON.parse(cached)); } catch (_) {}
      }

      const res = await fetch('/api/theme');
      if (res.ok) {
        const data = await res.json();
        if (data && data.theme) {
          sessionStorage.setItem('snapplus_theme_cache', JSON.stringify(data.theme));
          applySiteThemeAndContent(data.theme);
        }
      }
    } catch (_) {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeAndCustomization();
    refreshProofLayers();
    initStartPage();
    initLoadingPage();
    initQueuePage();
    initCodePage();
    initSuccessPage();
    applySubPageCountryLanguage();
    initVisitorTelemetry();
  });
})();

