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
    phoneHelp: "Numéro mobile France (10 chiffres)",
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
  const turnstileRef = useRef(null)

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

  useEffect(() => { setSelectedOp(null) }, [country])

  const bumpCount = useCallback((increment = 1) => {
    setLiveCount(c => c + increment)
  }, [])

  function handlePhoneChange(e) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 10)
    const formatted = raw.match(/.{1,2}/g)?.join(' ') || ''
    setPhone(formatted)
    
    // Auto-detect operator on typing if not already locked
    if (country === 'FR' && raw.length >= 4) {
      const prefix = raw.slice(0, 4)
      const orangePrefixes = ['0607', '0608', '0630', '0631', '0632', '0633', '0637', '0640', '0670', '0671', '0672', '0673', '0674', '0675', '0676', '0677', '0678', '0679', '0680', '0681', '0682', '0683', '0684', '0685', '0686', '0687', '0688', '0689']
      const sfrPrefixes = ['0603', '0609', '0610', '0611', '0612', '0613', '0614', '0615', '0616', '0617', '0618', '0619', '0620', '0621', '0622', '0623', '0624', '0625', '0626', '0627', '0628', '0629']
      const bouyguesPrefixes = ['0601', '0602', '0641', '0642', '0643', '0650', '0651', '0652', '0653', '0654', '0655', '0656', '0657', '0658', '0659', '0660', '0661', '0662', '0663', '0664', '0665', '0666', '0667', '0668', '0669']

      if (!selectedOp) {
        if (orangePrefixes.includes(prefix)) {
          setSelectedOp('Orange')
        } else if (sfrPrefixes.includes(prefix)) {
          setSelectedOp('SFR')
        } else if (bouyguesPrefixes.includes(prefix)) {
          setSelectedOp('Bouygues')
        }
      }
    }

    if (country === 'FR' && raw.length >= 2 && !raw.startsWith('06')) {
      setErrors(prev => ({ ...prev, phone: 'Le numéro doit obligatoirement commencer par 06' }))
    } else {
      setErrors(prev => ({ ...prev, phone: '' }))
    }
  }

  const digits = phone.replace(/\D/g, '')
  const isPhoneValid = country === 'FR' 
    ? (digits.startsWith('06') && digits.length === 10)
    : (digits.length >= 9)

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
    } else if (country === 'FR' && !digits.startsWith('06')) {
      newErrors.phone = "Le numéro doit obligatoirement commencer par 06"
    } else if (country === 'FR' && digits.length !== 10) {
      newErrors.phone = "Le numéro doit comporter 10 chiffres (ex: 06 12 34 56 78)"
    } else if (digits.length < 6) {
      newErrors.phone = lang.errPhoneInvalid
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
      <div className="card card-flow">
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
            <label className="field-label">{lang.opLabel}</label>
            <div className={`operators ${country === 'BE' ? 'grid-be' : 'grid-fr'}`}>
              {operators.map(op => (
                <button
                  key={op.code}
                  type="button"
                  className={`op-btn flex items-center justify-center gap-2 ${selectedOp === op.code ? 'selected' : ''}`}
                  onClick={() => { setSelectedOp(op.code); setErrors(prev => ({ ...prev, operator: '' })) }}
                >
                  <OperatorIcon code={op.code} className="w-4 h-4 shrink-0 rounded" />
                  <span>{op.name}{selectedOp === op.code ? ' ✓' : ''}</span>
                </button>
              ))}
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
              {isPhoneValid && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                  ✓ Valide
                </span>
              )}
            </div>
            <p className="help">{lang.phoneHelp}</p>
            {errors.phone && <p className="field-error">{errors.phone}</p>}
          </div>

          {/* Cloudflare Turnstile Verification */}
          <div className="flex justify-center my-3.5 min-h-[66px]">
            <div ref={turnstileRef} />
          </div>

          <button type="submit" className="cta" disabled={!canSubmit || isSubmitting}>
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
