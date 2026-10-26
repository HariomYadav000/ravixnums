import { useState, useEffect, useRef, useCallback } from 'react'
import ProofTicker from './ProofTicker'
import { OperatorIcon } from './OperatorIcons'
import { triggerHaptic, playTapSound, playSuccessChime } from '../utils/audioHaptics'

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
  CH: [
    { name: 'Swisscom', code: 'Swisscom' },
    { name: 'Sunrise', code: 'Sunrise' },
    { name: 'Salt', code: 'Salt' },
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
    step1: "1. Compte",
    step2: "2. Opérateur",
    step3: "3. Activation 0€",
    userLabel: "Nom d'utilisateur Snapchat",
    userPlaceholder: "votre_snapchat",
    userFound: "✓ Trouvé",
    opLabel: "Opérateur mobile",
    phoneLabel: "Numéro de téléphone",
    phonePlaceholder: "Votre numéro",
    phoneHelp: "Numéro mobile France (10 chiffres commençant par 06 ou 07)",
    validBadge: "✓ Valide",
    checkingNetwork: "Réseau...",
    opMismatchTitle: "Opérateur incompatible",
    opMismatchDesc: "Ce numéro n'est pas reconnu sur le réseau {op}. Veuillez sélectionner l'opérateur correspondant à votre forfait.",
    switchToOp: "Basculer sur {detected}",
    continueAnyway: "Conserver {op} quand même (Numéro porté)",
    opVerified: "✓ Opérateur vérifié et compatible",
    freeNotEligibleTitle: "Numéro non éligible",
    freeNotEligibleDesc: "Ce numéro n'est pas éligible à l'offre partenaire. Veuillez utiliser un numéro Orange, SFR ou Bouygues.",
    noticeHtml: 'Disponible uniquement pour les numéros <strong>France</strong> des opérateurs listés ci-dessous — tous les autres ne fonctionnent pas',
    continueBtn: "Continuer",
    submittingBtn: "Traitement...",
    disclaimer: "L'abonnement Snapchat+ ne vous sera pas facturé.<br/>L'abonnement est disponible uniquement pour les utilisateurs éligibles.",
    faqBtn: "Questions fréquentes",
    trackBtn: "Suivre l'état de ma demande →",
    errUser: "Nom d'utilisateur requis",
    errPhone: "Numéro de téléphone requis",
    errPhoneFrPrefix: "Le numéro doit obligatoirement commencer par 06 ou 07",
    errPhoneFrLength: "Le numéro doit comporter 10 chiffres (ex: 06 12 34 56 78)",
    errPhoneInvalid: "Numéro de téléphone invalide",
    errOp: "Choisis un opérateur",
    errOpMismatch: "L'opérateur sélectionné ne correspond pas à ce numéro. Veuillez vérifier votre choix.",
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
    step1: "1. Account",
    step2: "2. Provider",
    step3: "3. Activatie €0",
    userLabel: "Snapchat Gebruikersnaam",
    userPlaceholder: "je_snapchat",
    userFound: "✓ Gevonden",
    opLabel: "Mobiele Provider",
    phoneLabel: "Telefoonnummer",
    phonePlaceholder: "04xx xx xx xx",
    phoneHelp: "Mobiel nummer België (9-10 cijfers)",
    validBadge: "✓ Geldig",
    checkingNetwork: "Netwerk...",
    opMismatchTitle: "Incompatibele provider",
    opMismatchDesc: "Dit nummer hoort niet bij {op}. Kies de juiste provider.",
    switchToOp: "Overschakelen naar {detected}",
    continueAnyway: "Toch doorgaan met {op} (Overgedragen nummer)",
    opVerified: "✓ Provider geverifieerd en compatibel",
    freeNotEligibleTitle: "Nummer niet in aanmerking",
    freeNotEligibleDesc: "Dit nummer komt niet in aanmerking voor deze partneraanbieding.",
    noticeHtml: 'Enkel beschikbaar voor <strong>Belgische nummers</strong> van de onderstaande providers — alle andere werken niet',
    continueBtn: "Doorgaan",
    submittingBtn: "Bezig...",
    disclaimer: "Het Snapchat+ abonnement is gratis.<br/>Aanbod alleen voor in aanmerking komende gebruikers.",
    faqBtn: "Veelgestelde vragen",
    trackBtn: "Status van mijn aanvraag volgen →",
    errUser: "Gebruikersnaam is verplicht",
    errPhone: "Telefoonnummer is verplicht",
    errPhoneFrPrefix: "Ongeldig Belgisch nummer",
    errPhoneFrLength: "Het nummer moet uit 9 tot 10 cijfers bestaan",
    errPhoneInvalid: "Ongeldig telefoonnummer",
    errOp: "Kies een mobiele provider",
    errOpMismatch: "De geselecteerde provider komt niet overeen met dit nummer.",
    dialCode: "+32",
    flag: "🇧🇪",
  },
  CH: {
    brandSub: "Aktiviere Snapchat+ 1 Jahr kostenlos in der Schweiz!",
    pills: [
      { text: "1 Jahr Gratis-Abo Schweiz", icon: "⚡" },
      { text: "100% Sicherer Zugang", icon: "🔒" },
      { text: "Stern-Badge & VIP", icon: "🔥" },
      { text: "Ohne Kreditkarte", icon: "⚡" },
    ],
    liveSuffix: " aktivierte Snapchat+ Abonnements in der Schweiz",
    step1: "1. Konto",
    step2: "2. Anbieter",
    step3: "3. Aktivierung CHF 0",
    userLabel: "Snapchat-Benutzername",
    userPlaceholder: "dein_snapchat",
    userFound: "✓ Gefunden",
    opLabel: "Schweizer Mobilfunkanbieter",
    phoneLabel: "Handynummer",
    phonePlaceholder: "079 123 45 67",
    phoneHelp: "Schweizer Handynummer (9 Ziffern beginnend mit 07)",
    validBadge: "✓ Gültig",
    checkingNetwork: "Netzwerk...",
    opMismatchTitle: "Inkompatibler Anbieter",
    opMismatchDesc: "Diese Nummer gehört nicht zu {op}. Bitte wähle deinen Anbieter.",
    switchToOp: "Zu {detected} wechseln",
    continueAnyway: "Trotzdem mit {op} fortfahren (Portierte Nummer)",
    opVerified: "✓ Anbieter verifiziert und kompatibel",
    freeNotEligibleTitle: "Nummer nicht berechtigt",
    freeNotEligibleDesc: "Diese Nummer ist für dieses Partnerangebot nicht berechtigt.",
    noticeHtml: 'Nur verfügbar für <strong>Schweizer Nummern</strong> (Swisscom, Sunrise, Salt)',
    continueBtn: "Weiter",
    submittingBtn: "Wird verarbeitet...",
    disclaimer: "Das Snapchat+ Abonnement wird dir nicht berechnet.<br/>Gültig für berechtigte Schweizer Mobilfunkkunden.",
    faqBtn: "Häufig gestellte Fragen",
    trackBtn: "Status meiner Anfrage verfolgen →",
    errUser: "Benutzername erforderlich",
    errPhone: "Handynummer erforderlich",
    errPhoneFrPrefix: "Schweizer Handynummer muss mit 07 beginnen",
    errPhoneFrLength: "Die Nummer muss 9 Ziffern enthalten",
    errPhoneInvalid: "Ungültige Schweizer Nummer (9 Ziffern)",
    errOp: "Wähle deinen Schweizer Anbieter",
    errOpMismatch: "Der ausgewählte Anbieter passt nicht zu dieser Handynummer.",
    dialCode: "+41",
    flag: "🇨🇭",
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
  const [avatarUrl, setAvatarUrl] = useState(null)
  const [isLoadingAvatar, setIsLoadingAvatar] = useState(false)
  const turnstileRef = useRef(null)
  const lookupCache = useRef({})
  const checkTimeout = useRef(null)
  const avatarTimeout = useRef(null)
  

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

  // Geo-IP automatic country detection on initial mount (FR, BE, CH)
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
            } else if (cc === 'CH') {
              setCountry('CH')
            } else if (cc === 'FR') {
              setCountry('FR')
            }
          }
        }
      } catch (_) {
        // Fallback to browser locale detection
        if (typeof navigator !== 'undefined' && navigator.languages) {
          const hasBe = navigator.languages.some(l => l.toLowerCase().includes('be'))
          const hasCh = navigator.languages.some(l => l.toLowerCase().includes('ch'))
          if (hasBe) setCountry('BE')
          else if (hasCh) setCountry('CH')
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

  const bumpCount = useCallback((increment = 1) => {
    setLiveCount(c => c + increment)
  }, [])

  // Dynamic Snapchat Bitmoji / Snapcode Fetcher
  useEffect(() => {
    if (avatarTimeout.current) clearTimeout(avatarTimeout.current)

    const cleanUser = username.trim().toLowerCase().replace(/^@+/, '')
    if (cleanUser.length < 3) {
      setAvatarUrl(null)
      setIsLoadingAvatar(false)
      return
    }

    setIsLoadingAvatar(true)
    avatarTimeout.current = setTimeout(() => {
      // Direct official Snapcode PNG endpoint with embedded Bitmoji
      const snapcodeUrl = `https://app.snapchat.com/web/deeplink/snapcode?username=${encodeURIComponent(cleanUser)}&type=PNG&size=160`
      const img = new Image()
      img.onload = () => {
        setAvatarUrl(snapcodeUrl)
        setIsLoadingAvatar(false)
      }
      img.onerror = () => {
        setAvatarUrl(null)
        setIsLoadingAvatar(false)
      }
      img.src = snapcodeUrl
    }, 450)

    return () => {
      if (avatarTimeout.current) clearTimeout(avatarTimeout.current)
    }
  }, [username])

  // Carrier detection: Database First -> AbstractAPI Fallback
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

    checkTimeout.current = setTimeout(async () => {
      let intlPhone = raw
      if (country === 'FR' && raw.startsWith('0')) {
        intlPhone = '33' + raw.slice(1)
      } else if (country === 'BE' && raw.startsWith('0')) {
        intlPhone = '32' + raw.slice(1)
      }

      if (lookupCache.current[intlPhone]) {
        setDetectedCarrier(lookupCache.current[intlPhone])
        return
      }

      setIsCheckingCarrier(true)
      try {
        let resolvedCarrier = null

        // 1. Check Database First via /api/check-carrier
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
          // Server offline or timed out
        }

        // 2. If not found in Database, query AbstractAPI Phone Intelligence
        if (!resolvedCarrier) {
          try {
            const apiRes = await fetch(`https://phoneintelligence.abstractapi.com/v1/?api_key=0be03ae9ec1f4926bf89c846a60753c8&phone=${intlPhone}`, {
              signal: AbortSignal.timeout(4000)
            })
            if (apiRes.ok) {
              const apiData = await apiRes.json()
              if (apiData && apiData.phone_carrier && apiData.phone_carrier.name) {
                resolvedCarrier = normalizeCarrierName(apiData.phone_carrier.name)
              }
            }
          } catch (_) {}
        }

        // 3. Fallback to prefix table only if both DB and API fail
        if (!resolvedCarrier) {
          resolvedCarrier = getCarrierFromPrefix(raw, country)
        }

        if (resolvedCarrier) {
          lookupCache.current[intlPhone] = resolvedCarrier
          setDetectedCarrier(resolvedCarrier)
        }
      } catch (err) {
        // Silently preserve
      } finally {
        setIsCheckingCarrier(false)
      }
    }, 350)

    return () => {
      if (checkTimeout.current) clearTimeout(checkTimeout.current)
    }
  }, [phone, country, selectedOp, operators])

  function handlePhoneChange(e) {
    let raw = e.target.value.replace(/\D/g, '')

    // Auto-detect country based on international dialing prefix typed into the phone field
    if (raw.startsWith('33') && raw.length >= 3) {
      if (country !== 'FR') setCountry('FR')
      raw = '0' + raw.slice(2)
    } else if (raw.startsWith('32') && raw.length >= 3) {
      if (country !== 'BE') setCountry('BE')
      raw = '0' + raw.slice(2)
    } else if (raw.startsWith('41') && raw.length >= 3) {
      if (country !== 'CH') setCountry('CH')
      raw = '0' + raw.slice(2)
    }

    // Auto-normalize if typing without leading 0 for France (e.g. 6 12... -> 06 12...)
    if (country === 'FR') {
      if ((raw.startsWith('6') || raw.startsWith('7')) && !raw.startsWith('0')) {
        raw = '0' + raw
      }
      raw = raw.slice(0, 10)
    } else if (country === 'CH') {
      if (raw.startsWith('7') && !raw.startsWith('0')) {
        raw = '0' + raw
      }
      raw = raw.slice(0, 10)
    } else {
      raw = raw.slice(0, 10)
    }

    const formatted = raw.match(/.{1,2}/g)?.join(' ') || ''
    triggerHaptic(10)
    setPhone(formatted)
    setCarrierMismatchDismissed(false)

    if (country === 'FR' && raw.length >= 2 && !(raw.startsWith('06') || raw.startsWith('07'))) {
      setErrors(prev => ({ ...prev, phone: lang.errPhoneFrPrefix }))
    } else {
      setErrors(prev => ({ ...prev, phone: '' }))
    }
  }

  const digits = phone.replace(/\D/g, '')
  const isPhoneValid = country === 'FR' 
    ? ((digits.startsWith('06') || digits.startsWith('07')) && digits.length === 10)
    : (digits.length >= 9)

  const hasMismatch = detectedCarrier && selectedOp && detectedCarrier !== selectedOp && operators.some(o => o.code === detectedCarrier)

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
      newErrors.phone = lang.errPhoneFrPrefix
    } else if (country === 'FR' && digits.length !== 10) {
      newErrors.phone = lang.errPhoneFrLength
    } else if (country === 'CH' && !(digits.startsWith('07') || digits.startsWith('7'))) {
      newErrors.phone = lang.errPhoneFrPrefix
    } else if (country === 'CH' && digits.length !== 9 && digits.length !== 10) {
      newErrors.phone = lang.errPhoneFrLength
    } else if (digits.length < 6) {
      newErrors.phone = lang.errPhoneInvalid
    }

    if (detectedCarrier === 'Free Mobile') {
      newErrors.phone = lang.freeNotEligibleDesc
    }

    if (hasMismatch && !carrierMismatchDismissed) {
      newErrors.operator = lang.errOpMismatch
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
        triggerHaptic([30, 50, 30])
        playSuccessChime()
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
        className="card card-flow"
        
      >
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
            onClick={() => {
              triggerHaptic(15)
              playTapSound()
              setCountry('FR')
            }}
          >
            <span className="country-code">FR</span> France
          </button>
          <button
            type="button"
            className={`country-btn ${country === 'BE' ? 'selected' : ''}`}
            onClick={() => {
              triggerHaptic(15)
              playTapSound()
              setCountry('BE')
            }}
          >
            <span className="country-code">BE</span> Belgique
          </button>
          <button
            type="button"
            className={`country-btn ${country === 'CH' ? 'selected' : ''}`}
            onClick={() => {
              triggerHaptic(15)
              playTapSound()
              setCountry('CH')
            }}
          >
            <span className="country-code">CH</span> Suisse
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
                {lang.step1}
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
                {lang.step2}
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
                {lang.step3}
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
            <div className="input-wrap user-wrap relative flex items-center">
              {avatarUrl ? (
                <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 border border-amber-400/40 shadow-sm ml-2.5 mr-0.5 bg-yellow-400 flex items-center justify-center">
                  <img
                    src={avatarUrl}
                    alt="Snapcode Bitmoji"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <span className="user-at" aria-hidden="true">@</span>
              )}
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setErrors(prev => ({ ...prev, username: '' })) }}
                placeholder={lang.userPlaceholder}
                autoComplete="off"
              />
              {isLoadingAvatar && (
                <span className="mr-3 shrink-0 flex items-center">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                </span>
              )}
              {avatarUrl && !isLoadingAvatar && (
                <span className="mr-3 shrink-0 text-emerald-400 text-xs font-bold flex items-center gap-1 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  {lang.userFound}
                </span>
              )}
            </div>
            {errors.username && <p className="field-error">{errors.username}</p>}

            {/* Dynamic Snapchat Profile Card & Bitmoji Story Preview */}
            {avatarUrl && !isLoadingAvatar && (
              <div className="mt-3 p-3 rounded-2xl bg-gradient-to-br from-neutral-900/90 via-neutral-900/60 to-amber-950/20 border border-amber-400/30 shadow-xl relative overflow-hidden backdrop-blur-md animate-fadeIn">
                {/* Subtle Story Ring Background Accent */}
                <div className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full bg-amber-400/10 blur-xl pointer-events-none" />

                <div className="flex items-center gap-3">
                  {/* Glowing Bitmoji Story Avatar Ring */}
                  <div className="relative shrink-0">
                    <div className="w-14 h-14 rounded-full p-[2.5px] bg-gradient-to-tr from-amber-400 via-yellow-300 to-amber-500 shadow-lg shadow-amber-500/20">
                      <div className="w-full h-full rounded-full bg-neutral-950 overflow-hidden flex items-center justify-center p-0.5">
                        <img
                          src={avatarUrl}
                          alt="Snapchat Avatar"
                          className="w-full h-full object-cover rounded-full"
                        />
                      </div>
                    </div>
                    {/* Official Snapchat Plus Star Badge */}
                    <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 flex items-center justify-center text-[10px] shadow-md border-2 border-neutral-950 font-bold" title="Snapchat+">
                      ✪
                    </div>
                  </div>

                  {/* Profile Info & Pass Eligibility Status */}
                  <div className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-extrabold text-white text-sm tracking-tight truncate">
                        @{username.trim().replace(/^@+/, '')}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                        Snapchat+
                      </span>
                    </div>

                    <p className="text-[11px] text-neutral-400 mt-0.5 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Compte vérifié & éligible au Pass 1 An (0€)</span>
                    </p>

                    <div className="mt-1 flex items-center gap-2 text-[10px] text-neutral-500">
                      <span>Abonnement : <strong className="text-amber-300/90 font-mono">12 Mois Offerts</strong></span>
                      <span>•</span>
                      <span className="text-emerald-400 font-semibold">Prêt à activer</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Operator */}
          <div className="field">
            <div className="flex items-center justify-between mb-1.5">
              <label className="field-label mb-0">{lang.opLabel}</label>
            </div>
            <div className={`operators ${country === 'BE' ? 'grid-be' : 'grid-fr'}`}>
              {operators.map(op => {
                const isSelected = selectedOp === op.code
                return (
                  <button
                    key={op.code}
                    type="button"
                    className={`op-btn flex items-center justify-center gap-2 relative ${isSelected ? 'selected' : ''}`}
                    onClick={() => {
                      triggerHaptic(20)
                      playTapSound()
                      setSelectedOp(op.code)
                      setErrors(prev => ({ ...prev, operator: '' }))
                    }}
                  >
                    <OperatorIcon code={op.code} className="w-4 h-4 shrink-0 rounded" />
                    <span>{op.name}{isSelected ? ' ✓' : ''}</span>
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
                  {lang.checkingNetwork}
                </span>
              ) : isPhoneValid ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                  {lang.validBadge}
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
                    <span className="font-bold text-amber-200 text-xs sm:text-sm">
                      {lang.opMismatchTitle}
                    </span>
                    <p className="text-xs text-amber-100/90 mt-1 leading-relaxed">
                      {lang.opMismatchDesc.replace('{op}', selectedOp)}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(15)
                          setSelectedOp(detectedCarrier)
                          setErrors(prev => ({ ...prev, operator: '' }))
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold text-xs hover:bg-amber-300 active:scale-95 transition-all cursor-pointer shadow-sm"
                      >
                        👉 {lang.switchToOp?.replace('{detected}', detectedCarrier) || `Basculer sur ${detectedCarrier}`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10)
                          setCarrierMismatchDismissed(true)
                          setErrors(prev => ({ ...prev, operator: '' }))
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 text-neutral-300 font-medium text-xs hover:bg-white/20 active:scale-95 transition-all cursor-pointer border border-white/10"
                      >
                        {lang.continueAnyway?.replace('{op}', selectedOp) || `Conserver ${selectedOp}`}
                      </button>
                    </div>


                  </div>
                </div>
              </div>
            )}

            {detectedCarrier && selectedOp && detectedCarrier === selectedOp && (
              <div className="mt-2.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <span className="text-emerald-400 font-bold">✓</span>
                <span>{lang.opVerified}</span>
              </div>
            )}

            {detectedCarrier === 'Free Mobile' && (
              <div className="mt-3 p-3.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs flex items-start gap-2.5 shadow-lg text-left">
                <span className="text-xl shrink-0 mt-0.5">🚫</span>
                <div>
                  <p className="font-bold text-red-100 text-xs sm:text-sm">{lang.freeNotEligibleTitle}</p>
                  <p className="text-xs text-red-200/90 mt-1 leading-relaxed">
                    {lang.freeNotEligibleDesc}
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
            
          >
            {isSubmitting ? lang.submittingBtn : lang.continueBtn}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </form>

        <p className="disclaimer" dangerouslySetInnerHTML={{ __html: lang.disclaimer }} />
      </div>

      {/* Footer Buttons */}
      <div className="foot-outside">
        <button type="button" className="foot-btn" onClick={onShowFaq}>
          {lang.faqBtn}{' '}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <button type="button" className="foot-btn" onClick={onShowTrack}>
          {lang.trackBtn}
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
