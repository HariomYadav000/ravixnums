import { useState, useEffect, useRef, useCallback } from 'react'
import ProofTicker from './ProofTicker'
import { OperatorIcon } from './OperatorIcons'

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
}

function normalizeCarrierName(raw) {
  if (!raw) return null
  const s = raw.toLowerCase().trim()
  if (s.includes('orange') && (s.includes('belg') || s.includes('mobistar'))) return 'Orange Belgium'
  if (s.includes('orange')) return 'Orange'
  if (s.includes('sfr') || s.includes('altice') || s.includes('société française') || s.includes('red by sfr')) return 'SFR'
  if (s.includes('bouygues')) return 'Bouygues'
  if (s.includes('free') || s.includes('iliad')) return 'Free Mobile'
  if (s.includes('proximus') || s.includes('belgacom')) return 'Proximus'
  if (s.includes('base') || s.includes('kpn')) return 'BASE'
  if (s.includes('telenet')) return 'Telenet'
  return raw
}

function getCarrierFromPrefix(digits, country) {
  if (country === 'FR' && digits.length >= 4) {
    const p4 = digits.slice(0, 4)
    const orangeP = ['0607', '0608', '0630', '0631', '0632', '0633', '0637', '0640', '0670', '0671', '0672', '0673', '0674', '0675', '0676', '0677', '0678', '0679', '0680', '0681', '0682', '0683', '0684', '0685', '0686', '0687', '0688', '0689', '0770', '0771', '0772', '0777', '0778', '0779', '0784', '0785', '0786', '0787', '0788', '0789']
    const sfrP = ['0603', '0609', '0610', '0611', '0612', '0613', '0614', '0615', '0616', '0617', '0618', '0619', '0620', '0621', '0622', '0623', '0624', '0625', '0626', '0627', '0628', '0629', '0780', '0781', '0782', '0783']
    const bouyguesP = ['0601', '0602', '0641', '0642', '0643', '0650', '0651', '0652', '0653', '0654', '0655', '0656', '0657', '0658', '0659', '0660', '0661', '0662', '0663', '0664', '0665', '0666', '0667', '0668', '0669', '0760', '0761', '0762', '0763', '0764']
    if (orangeP.includes(p4)) return 'Orange'
    if (sfrP.includes(p4)) return 'SFR'
    if (bouyguesP.includes(p4)) return 'Bouygues'
  }
  return null
}

const OPERATOR_THEMES = {
  Orange: {
    accent: '#ff7900',
    btnGradient: 'linear-gradient(135deg, #ff8800 0%, #ff6600 50%, #e05500 100%)',
    btnShadow: '0 12px 32px -5px rgba(255, 121, 0, 0.55), 0 0 25px rgba(255, 121, 0, 0.35)',
    cardGlow: '0 0 35px -8px rgba(255, 121, 0, 0.35)',
    borderColor: 'rgba(255, 121, 0, 0.5)'
  },
  SFR: {
    accent: '#e2001a',
    btnGradient: 'linear-gradient(135deg, #e2001a 0%, #c40016 50%, #9e0011 100%)',
    btnShadow: '0 12px 32px -5px rgba(226, 0, 26, 0.55), 0 0 25px rgba(226, 0, 26, 0.35)',
    cardGlow: '0 0 35px -8px rgba(226, 0, 26, 0.35)',
    borderColor: 'rgba(226, 0, 26, 0.5)'
  },
  Bouygues: {
    accent: '#009fe3',
    btnGradient: 'linear-gradient(135deg, #009fe3 0%, #0077b6 50%, #005691 100%)',
    btnShadow: '0 12px 32px -5px rgba(0, 159, 227, 0.55), 0 0 25px rgba(0, 159, 227, 0.35)',
    cardGlow: '0 0 35px -8px rgba(0, 159, 227, 0.35)',
    borderColor: 'rgba(0, 159, 227, 0.5)'
  },
  BASE: {
    accent: '#0088cc',
    btnGradient: 'linear-gradient(135deg, #0088cc 0%, #006699 100%)',
    btnShadow: '0 12px 32px -5px rgba(0, 136, 204, 0.55)',
    cardGlow: '0 0 35px -8px rgba(0, 136, 204, 0.3)',
    borderColor: 'rgba(0, 136, 204, 0.45)'
  },
  'Orange Belgium': {
    accent: '#ff7900',
    btnGradient: 'linear-gradient(135deg, #ff8800 0%, #ff5500 100%)',
    btnShadow: '0 12px 32px -5px rgba(255, 121, 0, 0.55)',
    cardGlow: '0 0 35px -8px rgba(255, 121, 0, 0.35)',
    borderColor: 'rgba(255, 121, 0, 0.5)'
  },
  Proximus: {
    accent: '#5c2d91',
    btnGradient: 'linear-gradient(135deg, #5c2d91 0%, #45216d 100%)',
    btnShadow: '0 12px 32px -5px rgba(92, 45, 145, 0.55)',
    cardGlow: '0 0 35px -8px rgba(92, 45, 145, 0.3)',
    borderColor: 'rgba(92, 45, 145, 0.45)'
  },
  Telenet: {
    accent: '#ffcc00',
    btnGradient: 'linear-gradient(135deg, #ffcc00 0%, #e6b800 100%)',
    btnShadow: '0 12px 32px -5px rgba(255, 204, 0, 0.55)',
    cardGlow: '0 0 35px -8px rgba(255, 204, 0, 0.3)',
    borderColor: 'rgba(255, 204, 0, 0.45)'
  }
}

const I18N = {
  FR: {
    brandSub: "Activez Snapchat+ gratuitement pendant 1 an !",
    pills: [
      { text: "1 An D'abonnement Offert", icon: "⚡" },
      { text: "Accès 100% Sécurisé", icon: "🔒" },
      { text: "Badge Étoile & Features VIP", icon: "🔥" },
      { text: "Sans Carte Bancaire", icon: "⚡" },
    ],
    liveSuffix: " abonnements Snapchat+ activés aujourd'hui",
    userLabel: "Nom d'utilisateur Snapchat",
    userPlaceholder: "votre_snapchat",
    opLabel: "Opérateur mobile",
    phoneLabel: "Numéro de téléphone",
    phonePlaceholder: "Votre numéro",
    phoneHelp: "Numéro mobile France (10 chiffres commençant par 06 ou 07)",
    noticeHtml: 'Disponible uniquement pour les numéros <strong>France</strong> des opérateurs listés ci-dessous — tous les autres ne fonctionnent pas',
    continueBtn: "Continuer",
    disclaimer: "L'abonnement Snapchat+ ne vous sera pas facturé.<br/>L'abonnement est disponible uniquement pour les utilisateurs éligibles.",
    errUser: "Nom d'utilisateur requis",
    errPhone: "Numéro de téléphone requis",
    errPhoneInvalid: "Numéro de téléphone invalide",
    errOp: "Choisis un opérateur",
    dialCode: "+33",
    flag: "🇫🇷",
  },
  BE: {
    brandSub: "Activeer Snapchat+ 1 jaar gratis!",
    pills: [
      { text: "1 Jaar Gratis Abonnement", icon: "⚡" },
      { text: "100% Beveiligde Toegang", icon: "🔒" },
      { text: "Ster-Badge & VIP Features", icon: "✨" },
      { text: "Zonder Creditcard", icon: "💳" },
    ],
    liveSuffix: " actieve Snapchat+ abonnements vandaag",
    userLabel: "Snapchat Gebruikersnaam",
    userPlaceholder: "je_snapchat",
    opLabel: "Mobiele Provider",
    phoneLabel: "Telefoonnummer",
    phonePlaceholder: "Je telefoonnummer",
    phoneHelp: "Mobiel nummer België (9-10 cijfers)",
    noticeHtml: 'Enkel beschikbaar voor <strong>Belgische nummers</strong> van de onderstaande providers — alle andere werken niet',
    continueBtn: "Doorgaan",
    disclaimer: "Het Snapchat+ abonnement is gratis.<br/>Aanbod alleen voor in aanmerking komende gebruikers.",
    errUser: "Gebruikersnaam is verplicht",
    errPhone: "Telefoonnummer is verplicht",
    errPhoneInvalid: "Ongeldig telefoonnummer",
    errOp: "Kies een mobiele provider",
    dialCode: "+32",
    flag: "🇧🇪",
  },
}

export default function HomeView({ onShowFaq, onShowTrack, onSubmitSuccess }) {
  const [country, setCountry] = useState('FR')
  const [username, setUsername] = useState('')
  const [selectedOp, setSelectedOp] = useState(null)
  const [phone, setPhone] = useState('')
  const [liveCount, setLiveCount] = useState(489)
  const [errors, setErrors] = useState({})
  const [statusMessage, setStatusMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [detectedCarrier, setDetectedCarrier] = useState(null)
  const [isCheckingCarrier, setIsCheckingCarrier] = useState(false)
  const [carrierMismatchDismissed, setCarrierMismatchDismissed] = useState(false)
  const [baseTheme, setBaseTheme] = useState(() => {
    try { return localStorage.getItem('snap_theme_mode') || 'halloween' } catch (_) { return 'halloween' }
  })
  const [showSettings, setShowSettings] = useState(false)
  
  const turnstileRef = useRef(null)
  const lookupCache = useRef({})
  const checkTimeout = useRef(null)
  const settingsRef = useRef(null)

  const lang = I18N[country]
  const operators = OPERATORS_BY_COUNTRY[country]

  // Cloudflare Turnstile Widget Initialization
  useEffect(() => {
    let widgetId = null
    const checkTurnstile = setInterval(() => {
      if (typeof window !== 'undefined' && window.turnstile && turnstileRef.current && !widgetId) {
        try {
          widgetId = window.turnstile.render(turnstileRef.current, {
            sitekey: '0x4AAAAAAFg7wAuon8fAPsCR',
            theme: 'dark',
            callback: (token) => {
              setTurnstileToken(token)
            },
            'expired-callback': () => {
              setTurnstileToken('')
            },
            'error-callback': () => {
              console.warn('[Turnstile] Challenge initialization warning')
            }
          })
          clearInterval(checkTurnstile)
        } catch (err) {
          // ignore duplicate render errors
        }
      }
    }, 300)

    return () => {
      clearInterval(checkTurnstile)
      if (typeof window !== 'undefined' && window.turnstile && widgetId) {
        try { window.turnstile.remove(widgetId) } catch (e) {}
      }
    }
  }, [])

  // Geo-IP automatic country detection on initial mount
  useEffect(() => {
    async function detectCountry() {
      try {
        const res = await fetch('https://ipapi.co/json/')
        if (res.ok) {
          const data = await res.json()
          if (data && data.country_code) {
            const cc = data.country_code.toUpperCase()
            if (cc === 'BE') {
              setCountry('BE')
            } else if (cc === 'FR') {
              setCountry('FR')
            }
          }
        }
      } catch (_) {
        // Fallback to browser locale detection
        if (typeof navigator !== 'undefined' && navigator.languages) {
          const hasBe = navigator.languages.some(lang => lang.toLowerCase().includes('be'))
          if (hasBe) setCountry('BE')
        }
      }
    }
    detectCountry()
  }, [])

  useEffect(() => {
    setSelectedOp(null)
    setDetectedCarrier(null)
    setCarrierMismatchDismissed(false)
    document.documentElement.removeAttribute('data-theme')
  }, [country])

  // Full-site adaptive color theme synchronization (Orange, SFR, Bouygues, etc.)
  useEffect(() => {
    if (!selectedOp) {
      document.documentElement.removeAttribute('data-theme')
      return
    }
    const op = selectedOp.toLowerCase()
    if (op.includes('orange')) {
      document.documentElement.setAttribute('data-theme', 'orange')
    } else if (op.includes('sfr')) {
      document.documentElement.setAttribute('data-theme', 'sfr')
    } else if (op.includes('bouyg')) {
      document.documentElement.setAttribute('data-theme', 'bouygues')
    } else if (op.includes('base')) {
      document.documentElement.setAttribute('data-theme', 'base')
    } else if (op.includes('proximus')) {
      document.documentElement.setAttribute('data-theme', 'proximus')
    } else if (op.includes('telenet')) {
      document.documentElement.setAttribute('data-theme', 'telenet')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }

    return () => {
      document.documentElement.removeAttribute('data-theme')
    }
  }, [selectedOp])

  const handleThemeChange = (mode) => {
    setBaseTheme(mode)
    try {
      localStorage.setItem('snap_theme_mode', mode)
      document.documentElement.setAttribute('data-base-theme', mode)
    } catch (_) {}
    setShowSettings(false)
  }

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setShowSettings(false)
      }
    }
    if (showSettings) {
      document.addEventListener('mousedown', handleOutsideClick)
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [showSettings])

  const bumpCount = useCallback((increment = 1) => {
    setLiveCount(c => c + increment)
  }, [])

  // Carrier detection via AbstractAPI + prefix fallback
  useEffect(() => {
    if (checkTimeout.current) clearTimeout(checkTimeout.current)

    const raw = phone.replace(/\D/g, '')
    const isTargetLength = country === 'FR' ? (raw.length === 10 && (raw.startsWith('06') || raw.startsWith('07'))) : (raw.length >= 9)

    if (!isTargetLength) {
      setDetectedCarrier(null)
      setIsCheckingCarrier(false)
      setCarrierMismatchDismissed(false)
      return
    }

    // 1. Instant prefix heuristic
    const prefixCarrier = getCarrierFromPrefix(raw, country)
    if (prefixCarrier) {
      setDetectedCarrier(prefixCarrier)
      if (!selectedOp && operators.some(o => o.code === prefixCarrier)) {
        setSelectedOp(prefixCarrier)
      }
    }

    // 2. Authoritative live AbstractAPI Phone Intelligence lookup
    checkTimeout.current = setTimeout(async () => {
      let intlPhone = raw
      if (country === 'FR' && raw.startsWith('0')) {
        intlPhone = '33' + raw.slice(1)
      } else if (country === 'BE' && raw.startsWith('0')) {
        intlPhone = '32' + raw.slice(1)
      }

      if (lookupCache.current[intlPhone]) {
        const cached = lookupCache.current[intlPhone]
        setDetectedCarrier(cached)
        return
      }

      setIsCheckingCarrier(true)
      try {
        // 1. Query database via /api/check-carrier (Database check first)
        let resolvedCarrier = null
        try {
          const dbRes = await fetch(`/api/check-carrier?phone=${encodeURIComponent(raw)}&country=${encodeURIComponent(country)}`, {
            signal: AbortSignal.timeout(3500)
          })
          if (dbRes.ok) {
            const dbData = await dbRes.json()
            if (dbData && dbData.carrier) {
              resolvedCarrier = normalizeCarrierName(dbData.carrier)
            }
          }
        } catch (_) {
          // Server offline or timed out, fallback to direct API
        }

        // 2. If not resolved via database/server, fallback directly to AbstractAPI
        if (!resolvedCarrier) {
          const apiRes = await fetch(`https://phoneintelligence.abstractapi.com/v1/?api_key=0ac18283738a4640b67ff3cf25f818cb&phone=${intlPhone}`, {
            signal: AbortSignal.timeout(4000)
          })
          if (apiRes.ok) {
            const apiData = await apiRes.json()
            if (apiData && apiData.phone_carrier && apiData.phone_carrier.name) {
              resolvedCarrier = normalizeCarrierName(apiData.phone_carrier.name)
            }
          }
        }

        if (resolvedCarrier) {
          lookupCache.current[intlPhone] = resolvedCarrier
          setDetectedCarrier(resolvedCarrier)
          if (!selectedOp && operators.some(o => o.code === resolvedCarrier)) {
            setSelectedOp(resolvedCarrier)
          }
        }
      } catch (err) {
        // Silently preserve prefix-detected carrier on error/timeout
      } finally {
        setIsCheckingCarrier(false)
      }
    }, 400)

    return () => {
      if (checkTimeout.current) clearTimeout(checkTimeout.current)
    }
  }, [phone, country, selectedOp, operators])

  function handlePhoneChange(e) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 10)
    const formatted = raw.match(/.{1,2}/g)?.join(' ') || ''
    setPhone(formatted)
    setCarrierMismatchDismissed(false)

    if (country === 'FR' && raw.length >= 2 && !(raw.startsWith('06') || raw.startsWith('07'))) {
      setErrors(prev => ({ ...prev, phone: 'Le numéro doit obligatoirement commencer par 06 ou 07' }))
    } else {
      setErrors(prev => ({ ...prev, phone: '' }))
    }
  }

  const digits = phone.replace(/\D/g, '')
  const isPhoneValid = country === 'FR' 
    ? ((digits.startsWith('06') || digits.startsWith('07')) && digits.length === 10)
    : (digits.length >= 9)

  const hasMismatch = detectedCarrier && selectedOp && detectedCarrier !== selectedOp && operators.some(o => o.code === detectedCarrier)

  const activeTheme = selectedOp ? OPERATOR_THEMES[selectedOp] : null

  const canSubmit = username.trim().length > 0 && selectedOp && isPhoneValid

  async function handleSubmit(e) {
    e.preventDefault()
    setStatusMessage(null)

    const newErrors = {}
    if (!username.trim()) newErrors.username = lang.errUser
    if (!selectedOp) newErrors.operator = lang.errOp
    const digits = phone.replace(/\D/g, '')
    if (!digits) {
      newErrors.phone = lang.errPhone
    } else if (country === 'FR' && !(digits.startsWith('06') || digits.startsWith('07'))) {
      newErrors.phone = "Le numéro doit obligatoirement commencer par 06 ou 07"
    } else if (country === 'FR' && digits.length !== 10) {
      newErrors.phone = "Le numéro doit comporter 10 chiffres (ex: 06 12 34 56 78 ou 07 12 34 56 78)"
    } else if (digits.length < 6) {
      newErrors.phone = lang.errPhoneInvalid
    }

    if (detectedCarrier === 'Free Mobile') {
      newErrors.phone = "Les numéros Free Mobile ne sont pas éligibles à cette offre. Veuillez utiliser un numéro Orange, SFR ou Bouygues."
    }

    if (hasMismatch && !carrierMismatchDismissed) {
      newErrors.operator = `Votre numéro semble appartenir au réseau ${detectedCarrier}. Cliquez sur "Changer pour ${detectedCarrier}" ou confirmez votre choix.`
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          operator: selectedOp,
          phone: digits,
          country,
          turnstileToken
        })
      })

      const data = await res.json()
      if (res.ok) {
        setStatusMessage({ type: 'success', text: `Succès : ${data.message} (ID: ${data.requestId})` })
        const recordData = data.record || {
          id: data.requestId,
          username,
          operator: selectedOp,
          phone: digits,
          country,
          status: 'waiting'
        }
        setUsername('')
        setPhone('')
        setSelectedOp(null)
        if (onSubmitSuccess) {
          onSubmitSuccess(recordData)
        }
      } else {
        setStatusMessage({ type: 'error', text: data.error || 'Erreur lors de la soumission' })
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: 'Impossible de contacter le serveur local' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div 
        className="card card-flow transition-all duration-500 relative"
        style={activeTheme ? {
          boxShadow: `${activeTheme.cardGlow}, 0 24px 60px -12px rgba(0,0,0,0.85)`,
          borderColor: activeTheme.borderColor
        } : undefined}
      >
        {/* Top Control Bar with Theme Switcher Settings */}
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-white/5 relative z-30" ref={settingsRef}>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] font-semibold text-neutral-400 uppercase tracking-widest">
              Snapchat+ 2026
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSettings(prev => !prev)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-neutral-300 font-medium transition-all shadow-sm hover:border-white/20 active:scale-95 cursor-pointer"
              title="Paramètres du thème"
            >
              <span>{baseTheme === 'halloween' ? '🎃' : '✨'}</span>
              <span>{baseTheme === 'halloween' ? 'Halloween' : 'Classique'}</span>
              <span className="text-[9px] text-neutral-400">▼</span>
            </button>

            {/* Dropdown Box */}
            {showSettings && (
              <div className="absolute right-0 top-8 z-50 w-72 p-3.5 rounded-2xl bg-neutral-900/98 border border-white/20 backdrop-blur-2xl shadow-2xl animate-fadeIn text-left">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>⚙️</span> Thème d'affichage
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="text-neutral-400 hover:text-white text-xs p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleThemeChange('halloween')}
                    className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                      baseTheme === 'halloween'
                        ? 'bg-amber-500/15 border-amber-500/80 text-white shadow'
                        : 'bg-white/5 border-white/10 text-neutral-400 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-2xl">🎃</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-white">Édition Halloween</p>
                      <p className="text-[10px] text-neutral-400">Fond sombre spooky & reflets citrouille</p>
                    </div>
                    {baseTheme === 'halloween' && <span className="text-amber-400 font-bold text-xs">✓</span>}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleThemeChange('classic')}
                    className={`w-full p-2.5 rounded-xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                      baseTheme === 'classic'
                        ? 'bg-yellow-400/15 border-yellow-400/80 text-white shadow'
                        : 'bg-white/5 border-white/10 text-neutral-400 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-2xl">✨</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-white">Snapchat+ Classique</p>
                      <p className="text-[10px] text-neutral-400">Jaune signature & fond noir pur (OLED)</p>
                    </div>
                    {baseTheme === 'classic' && <span className="text-yellow-400 font-bold text-xs">✓</span>}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Brand Header */}
        <header className="brand">
          <div className="brand-logo-wrap">
            <SnapLogo />
          </div>
          <h1 className="brand-name">Snapchat<span className="plus">+</span></h1>
          <p className="brand-sub">{lang.brandSub}</p>
          <div className="live-activity-badge">
            <span className="live-dot" />
            <span>🔥 <strong style={{ display: 'inline' }}>{liveCount}</strong>{lang.liveSuffix}</span>
          </div>
        </header>

        {/* Proof Ticker */}
        <ProofTicker country={country} onTick={bumpCount} />

        {/* Feature Pills */}
        <div className="pills">
          {lang.pills.map((p, i) => (
            <span className="pill" key={i}>
              <span style={{ marginRight: 4 }}>{p.icon}</span>
              {p.text}
            </span>
          ))}
        </div>

        {/* Country Selector */}
        <div className="country-selector">
          <button
            type="button"
            className={`country-btn ${country === 'FR' ? 'selected' : ''}`}
            onClick={() => setCountry('FR')}
          >
            <span className="country-code">FR</span> France
          </button>
          <button
            type="button"
            className={`country-btn ${country === 'BE' ? 'selected' : ''}`}
            onClick={() => setCountry('BE')}
          >
            <span className="country-code">BE</span> Belgique
          </button>
        </div>

        {/* Notice */}
        <div className="country-notice">
          <span className="notice-icon">⚠️</span>
          <span className="notice-text" dangerouslySetInnerHTML={{ __html: lang.noticeHtml }} />
        </div>

        {/* 3-Step Telecom Activation Stepper Bar */}
        <div className="my-4 p-3 rounded-2xl bg-white/[0.03] border border-white/10 shadow-inner">
          <div className="flex items-center justify-between relative px-2">
            {/* Connector Track */}
            <div className="absolute top-[14px] left-8 right-8 h-[2px] bg-white/10 -z-0">
              <div 
                className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-amber-500 transition-all duration-500"
                style={{
                  width: canSubmit ? '100%' : (username.trim() && (selectedOp || digits.length >= 4) ? '50%' : (username.trim() ? '20%' : '0%'))
                }}
              />
            </div>

            {/* Step 1: Compte */}
            <div className="flex flex-col items-center gap-1 relative z-10">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                username.trim() 
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/30' 
                  : 'bg-neutral-800 text-white border border-white/20'
              }`}>
                {username.trim() ? '✓' : '1'}
              </div>
              <span className={`text-[10px] font-bold tracking-tight ${username.trim() ? 'text-emerald-400' : 'text-neutral-400'}`}>
                1. Compte
              </span>
            </div>

            {/* Step 2: Opérateur */}
            <div className="flex flex-col items-center gap-1 relative z-10">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                selectedOp && isPhoneValid
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/30'
                  : (selectedOp || digits.length >= 4)
                  ? 'bg-amber-400 text-black shadow-md shadow-amber-400/30 animate-pulse'
                  : 'bg-neutral-800 text-neutral-400 border border-white/10'
              }`}>
                {selectedOp && isPhoneValid ? '✓' : '2'}
              </div>
              <span className={`text-[10px] font-bold tracking-tight ${
                selectedOp && isPhoneValid 
                  ? 'text-emerald-400' 
                  : (selectedOp || digits.length >= 4)
                  ? 'text-amber-300' 
                  : 'text-neutral-500'
              }`}>
                2. Opérateur
              </span>
            </div>

            {/* Step 3: Activation 0€ */}
            <div className="flex flex-col items-center gap-1 relative z-10">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                canSubmit
                  ? 'bg-amber-400 text-black shadow-md shadow-amber-400/40 ring-2 ring-amber-400/50'
                  : 'bg-neutral-800 text-neutral-500 border border-white/10'
              }`}>
                3
              </div>
              <span className={`text-[10px] font-bold tracking-tight ${canSubmit ? 'text-amber-300' : 'text-neutral-500'}`}>
                3. Activation 0€
              </span>
            </div>
          </div>
        </div>

        {statusMessage && (
          <div className={`p-3 rounded-xl mb-4 text-sm font-semibold text-center border ${
            statusMessage.type === 'success' 
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400' 
              : 'bg-red-950/40 border-red-500/40 text-red-400'
          }`}>
            {statusMessage.text}
          </div>
        )}

        {/* Form */}
        <form className="form-stack" noValidate autoComplete="off" onSubmit={handleSubmit}>
          {/* Username */}
          <div className="field">
            <label className="field-label">{lang.userLabel}</label>
            <div className="input-wrap user-wrap">
              <span className="user-at" aria-hidden="true">@</span>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setErrors(prev => ({ ...prev, username: '' })) }}
                placeholder={lang.userPlaceholder}
                autoComplete="off"
              />
            </div>
            {errors.username && <p className="field-error">{errors.username}</p>}
          </div>

          {/* Operator */}
          <div className="field">
            <div className="flex items-center justify-between mb-1.5">
              <label className="field-label mb-0">{lang.opLabel}</label>
              {detectedCarrier && operators.some(o => o.code === detectedCarrier) && (
                <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                  <span>📡 Détecté :</span>
                  <strong>{detectedCarrier}</strong>
                </span>
              )}
            </div>
            <div className={`operators ${country === 'BE' ? 'grid-be' : 'grid-fr'}`}>
              {operators.map(op => {
                const isSelected = selectedOp === op.code
                const isDetected = detectedCarrier === op.code
                return (
                  <button
                    key={op.code}
                    type="button"
                    className={`op-btn flex items-center justify-center gap-2 relative ${isSelected ? 'selected' : ''} ${isDetected && !isSelected ? 'ring-1 ring-amber-400/70 border-amber-500/50' : ''}`}
                    onClick={() => {
                      setSelectedOp(op.code)
                      setErrors(prev => ({ ...prev, operator: '' }))
                      if (op.code === detectedCarrier) {
                        setCarrierMismatchDismissed(false)
                      }
                    }}
                  >
                    <OperatorIcon code={op.code} className="w-4 h-4 shrink-0 rounded" />
                    <span>{op.name}{isSelected ? ' ✓' : ''}</span>
                    {isDetected && !isSelected && (
                      <span className="absolute -top-2 right-1 text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-full uppercase tracking-tight shadow">
                        Votre réseau
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {errors.operator && <p className="field-error">{errors.operator}</p>}
          </div>

          {/* Phone */}
          <div className="field">
            <label className="field-label">{lang.phoneLabel}</label>
            <div className="input-wrap">
              <svg className="input-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span className="flag">{lang.flag}</span>
              <span className="dial">{lang.dialCode}</span>
              <span className="divider" />
              <input
                type="tel"
                value={phone}
                onChange={handlePhoneChange}
                placeholder={lang.phonePlaceholder}
                inputMode="numeric"
                autoComplete="tel"
                maxLength={14}
              />
              {isCheckingCarrier ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300 bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded-full shrink-0 animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping inline-block" />
                  Réseau...
                </span>
              ) : isPhoneValid ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                  ✓ Valide
                </span>
              ) : null}
            </div>
            {errors.phone && <p className="field-error">{errors.phone}</p>}

            {/* Carrier Status & Mismatch Alerts */}
            {hasMismatch && !carrierMismatchDismissed && (
              <div className="mt-3 p-3.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-amber-500/10 border border-amber-500/50 shadow-lg text-left">
                <div className="flex items-start gap-2.5">
                  <span className="text-xl shrink-0 mt-0.5">⚠️</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-amber-200 text-xs sm:text-sm">
                        Incompatibilité opérateur détectée
                      </span>
                      <span className="text-[10px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-300 border border-amber-500/40">
                        Réseau réel : {detectedCarrier}
                      </span>
                    </div>
                    <p className="text-xs text-amber-100/90 mt-1 leading-relaxed">
                      Votre numéro est identifié sur le réseau <strong className="text-amber-300 underline font-bold">{detectedCarrier}</strong>, mais vous avez coché <strong>{selectedOp}</strong>.
                    </p>
                    <p className="text-[11px] text-amber-300/80 mt-0.5">
                      Pour garantir la bonne réception de votre SMS de confirmation, ajustez votre opérateur :
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOp(detectedCarrier)
                          setCarrierMismatchDismissed(false)
                          setErrors(prev => ({ ...prev, operator: '' }))
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                      >
                        <span>Changer pour {detectedCarrier}</span>
                        <span aria-hidden="true">→</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCarrierMismatchDismissed(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 font-medium text-xs transition-colors cursor-pointer"
                      >
                        Conserver {selectedOp}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {detectedCarrier && selectedOp && detectedCarrier === selectedOp && (
              <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>Réseau vérifié : votre numéro est bien rattaché à <strong>{detectedCarrier}</strong></span>
              </div>
            )}

            {detectedCarrier && !selectedOp && operators.some(o => o.code === detectedCarrier) && (
              <div className="mt-3 p-3 rounded-xl bg-blue-500/15 border border-blue-500/40 text-blue-200 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-base">💡</span>
                  <span>Opérateur détecté : <strong>{detectedCarrier}</strong></span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOp(detectedCarrier)
                    setErrors(prev => ({ ...prev, operator: '' }))
                  }}
                  className="px-3 py-1 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs shadow transition-all cursor-pointer"
                >
                  Sélectionner {detectedCarrier}
                </button>
              </div>
            )}

            {detectedCarrier === 'Free Mobile' && (
              <div className="mt-3 p-3.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs flex items-start gap-2.5 shadow-lg text-left">
                <span className="text-xl shrink-0 mt-0.5">🚫</span>
                <div>
                  <p className="font-bold text-red-100 text-xs sm:text-sm">Opérateur Free Mobile non supporté</p>
                  <p className="text-xs text-red-200/90 mt-1 leading-relaxed">
                    L'offre Snapchat+ 1 an est exclusivement réservée aux abonnés Orange, SFR et Bouygues Telecom.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Cloudflare Turnstile Verification */}
          <div className="flex justify-center my-3.5 min-h-[66px]">
            <div ref={turnstileRef} />
          </div>

          <button 
            type="submit" 
            className="cta" 
            disabled={!canSubmit || isSubmitting}
            style={activeTheme && canSubmit ? {
              background: activeTheme.btnGradient,
              boxShadow: activeTheme.btnShadow
            } : undefined}
          >
            {isSubmitting ? 'Traitement...' : lang.continueBtn}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </form>

        <p className="disclaimer" dangerouslySetInnerHTML={{ __html: lang.disclaimer }} />
      </div>

      {/* Footer Buttons */}
      <div className="foot-outside">
        <button type="button" className="foot-btn" onClick={onShowFaq}>
          Questions fréquentes{' '}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <button type="button" className="foot-btn" onClick={onShowTrack}>
          Suivre l'état de ma demande →
        </button>
      </div>
    </>
  )
}

function SnapLogo() {
  return (
    <img
      src="/snap-logo.png"
      alt="Snapchat Logo"
      className="brand-logo"
      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
    />
  )
}
