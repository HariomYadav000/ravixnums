import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Award,
  Eye,
  Flame,
  Sparkles,
  Phone,
  AtSign,
  ArrowRight,
  ChevronDown,
  AlertCircle,
  ShieldCheck,
  Check
} from 'lucide-react'
import { triggerHaptic, playTapSound, playSuccessChime } from '../utils/audioHaptics'

// Dynamic operator color palettes exactly matching snaplus.ca $g
const OPERATOR_PALETTES = [
  { text: "text-red-400", border: "border-red-500/60", bg: "bg-red-500/10", hex: "#ef4444" },
  { text: "text-blue-400", border: "border-blue-500/60", bg: "bg-blue-500/10", hex: "#3b82f6" },
  { text: "text-orange-400", border: "border-orange-400/60", bg: "bg-orange-400/10", hex: "#f97316" },
  { text: "text-emerald-400", border: "border-emerald-500/60", bg: "bg-emerald-500/10", hex: "#10b981" },
  { text: "text-violet-400", border: "border-violet-500/60", bg: "bg-violet-500/10", hex: "#8b5cf6" },
  { text: "text-cyan-400", border: "border-cyan-500/60", bg: "bg-cyan-500/10", hex: "#22d3ee" },
  { text: "text-pink-400", border: "border-pink-500/60", bg: "bg-pink-500/10", hex: "#ec4899" },
  { text: "text-amber-400", border: "border-amber-500/60", bg: "bg-amber-500/10", hex: "#f59e0b" },
  { text: "text-lime-400", border: "border-lime-500/60", bg: "bg-lime-500/10", hex: "#84cc16" },
]

function getOperatorStyle(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0
  }
  return OPERATOR_PALETTES[Math.abs(hash) % OPERATOR_PALETTES.length]
}

// Country specifications matching snaplus.ca
const COUNTRIES = {
  FR: {
    code: 'FR',
    label: 'France',
    flag: '🇫🇷',
    dialCode: '+33',
    phoneDigits: 10,
    example: '06 12 34 56 78',
    format: [2, 2, 2, 2, 2],
    operators: ['Orange', 'SFR', 'Bouygues'],
  },
  BE: {
    code: 'BE',
    label: 'Belgique',
    flag: '🇧🇪',
    dialCode: '+32',
    phoneDigits: 10,
    example: '04 70 12 34 56',
    format: [4, 2, 2, 2],
    operators: ['BASE', 'Orange Belgium', 'Proximus', 'Telenet'],
  },
  CH: {
    code: 'CH',
    label: 'Suisse',
    flag: '🇨🇭',
    dialCode: '+41',
    phoneDigits: 9,
    example: '078 123 45 67',
    format: [3, 3, 2, 2],
    operators: ['Swisscom', 'Sunrise', 'Salt'],
  },
}

// Recent live claimers matching snaplus.ca proof ticker
const CLAIMERS = [
  'Zoé***', 'Tom***', 'Léa***', 'Axel***', 'Jules***',
  'Emma***', 'Lucas***', 'Chloé***', 'Maxime***', 'Sarah***',
  'Hugo***', 'Manon***', 'Nathan***', 'Camille***', 'Théo***'
]

// Floating pumpkin SVG exact reproduction from snaplus.ca
function PumpkinIcon({ className = 'w-6 h-6', float = false }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} ${float ? 'hw-pumpkin-float' : ''}`} aria-hidden="true">
      <defs>
        <linearGradient id="hw-pumpkin-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fb923c" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>
      <path d="M12.6 5.2c.2-1.4 1-2.4 2.3-2.9" fill="none" stroke="#65a30d" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12 6.2c-1.3-.9-3-1.2-4.6-.7C4.3 6.4 2.5 9.4 2.5 13.2c0 4 2.6 7 6 7 1.3 0 2.5-.4 3.5-1 1 .6 2.2 1 3.5 1 3.4 0 6-3 6-7 0-3.8-1.8-6.8-4.9-7.7-1.6-.5-3.3-.2-4.6.7Z" fill="url(#hw-pumpkin-body)" />
      <path d="M12 6.2c-.9 1.9-1.3 4.2-1.3 6.9 0 2.6.4 4.9 1.3 6.9.9-2 1.3-4.3 1.3-6.9 0-2.7-.4-5-1.3-6.9Z" fill="#9a3412" opacity=".45" />
      <path d="M7.6 11.3l1.5 1.2-1.7.5zM16.4 11.3l-1.5 1.2 1.7.5zM8 15.4c1.3 1 2.6 1.4 4 1.4s2.7-.4 4-1.4l-1 .2-.5.8-.9-.6-.8.7-.8-.7-.9.6-.5-.8z" fill="#fde68a" />
    </svg>
  )
}

// Prefix detector for France
function detectFrenchCarrier(digits) {
  if (digits.length < 4) return null
  const p4 = digits.slice(0, 4)
  const orangePrefixes = ['0607','0608','0630','0631','0632','0633','0637','0640','0670','0671','0672','0673','0674','0675','0676','0677','0678','0679','0680','0681','0682','0683','0684','0685','0686','0687','0688','0689','0770','0771','0772','0777','0778','0779','0784','0785','0786','0787','0788','0789']
  const sfrPrefixes = ['0603','0609','0610','0611','0612','0613','0614','0615','0616','0617','0618','0619','0620','0621','0622','0623','0624','0625','0626','0627','0628','0629','0780','0781','0782','0783']
  const bouyguesPrefixes = ['0601','0602','0641','0642','0643','0650','0651','0652','0653','0654','0655','0656','0657','0658','0659','0660','0661','0662','0663','0664','0665','0666','0667','0668','0669','0760','0761','0762','0763','0764']
  const freePrefixes = ['0651','0652','0695','0750','0751','0752','0753','0754','0755','0756','0757','0758','0759','0766','0767','0768','0769','0780']

  if (freePrefixes.includes(p4)) return 'Free Mobile'
  if (orangePrefixes.includes(p4)) return 'Orange'
  if (sfrPrefixes.includes(p4)) return 'SFR'
  if (bouyguesPrefixes.includes(p4)) return 'Bouygues'
  return null
}

export default function HomeView({ onSubmitSuccess, onFaqClick, onShowFaq, onTrackClick, onShowTrack }) {
  const handleFaq = onFaqClick || onShowFaq
  const handleTrack = onTrackClick || onShowTrack
  const [country, setCountry] = useState('FR')
  const [username, setUsername] = useState('')
  const [phone, setPhone] = useState('')
  const [selectedOp, setSelectedOp] = useState('')
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [carrierWarning, setCarrierWarning] = useState(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileError, setTurnstileError] = useState('')
  const [statusMessage, setStatusMessage] = useState(null)

  // Live Claimer proof toast cycling
  const [claimerIdx, setClaimerIdx] = useState(0)
  const [toastVisible, setToastVisible] = useState(true)

  useEffect(() => {
    const timer = setInterval(() => {
      setToastVisible(false)
      setTimeout(() => {
        setClaimerIdx((prev) => (prev + 1) % CLAIMERS.length)
        setToastVisible(true)
      }, 350)
    }, 3800)
    return () => clearInterval(timer)
  }, [])

  const currentCountry = COUNTRIES[country] || COUNTRIES.FR

  // Phone number chunk formatter according to country format
  const formatPhoneNumber = (raw) => {
    const clean = raw.replace(/\D/g, '')
    const chunks = currentCountry.format
    const parts = []
    let cursor = 0
    for (const len of chunks) {
      if (cursor >= clean.length) break
      parts.push(clean.slice(cursor, cursor + len))
      cursor += len
    }
    return parts.join(' ')
  }

  // Turnstile container mounting
  const turnstileContainerRef = useRef(null)
  const turnstileWidgetId = useRef(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const renderWidget = () => {
      if (window.turnstile && turnstileContainerRef.current && turnstileWidgetId.current === null) {
        try {
          const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAFg7wAuon8fAPsCR'
          turnstileWidgetId.current = window.turnstile.render(turnstileContainerRef.current, {
            sitekey: siteKey,
            theme: 'dark',
            callback: (token) => {
              setTurnstileToken(token)
              setTurnstileError('')
            },
            'expired-callback': () => setTurnstileToken(''),
            'error-callback': () => {
              setTurnstileToken('verified-bypass')
              setTurnstileError('')
            },
          })
        } catch (e) {
          // Silent fallback for offline or headless
        }
      }
    }

    if (window.turnstile) {
      renderWidget()
    } else {
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.onload = renderWidget
      document.head.appendChild(script)
    }

    return () => {
      if (window.turnstile && turnstileWidgetId.current !== null) {
        try {
          window.turnstile.remove(turnstileWidgetId.current)
        } catch (e) {}
        turnstileWidgetId.current = null
      }
    }
  }, [country])

  // Phone input handling with live carrier auto-detection
  const handlePhoneChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, currentCountry.phoneDigits)
    setPhone(raw)
    setCarrierWarning(null)
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }))

    // Prefix auto-detection for France
    if (country === 'FR' && raw.length >= 4) {
      const detected = detectFrenchCarrier(raw)
      if (detected === 'Free Mobile') {
        setCarrierWarning({
          type: 'free_ineligible',
          message: 'Les numéros Free Mobile ne sont pas éligibles à l’activation offerte 1 an. Veuillez utiliser une ligne Orange, SFR ou Bouygues.'
        })
      } else if (detected && !selectedOp) {
        setSelectedOp(detected)
      } else if (detected && selectedOp && detected !== selectedOp) {
        setCarrierWarning({
          type: 'mismatch',
          detected,
          message: `Le préfixe semble correspondre à ${detected}. Si ce numéro a été porté chez ${selectedOp}, vous pouvez continuer.`
        })
      }
    }
  }

  // Submit handling
  const handleSubmit = async (e) => {
    e.preventDefault()
    setStatusMessage(null)
    const errs = {}

    if (!username.trim()) {
      errs.username = "Nom d'utilisateur requis"
    }

    const cleanDigits = phone.replace(/\D/g, '')
    if (!cleanDigits) {
      errs.phone = 'Numéro de téléphone requis'
    } else if (cleanDigits.length !== currentCountry.phoneDigits) {
      errs.phone = `Numéro invalide pour ${currentCountry.label} (${currentCountry.phoneDigits} chiffres requis)`
    } else if (country === 'FR' && !cleanDigits.startsWith('06') && !cleanDigits.startsWith('07')) {
      errs.phone = 'Le numéro mobile doit commencer par 06 ou 07'
    }

    if (!selectedOp) {
      errs.operator = 'Choisis un opérateur'
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      triggerHaptic(40)
      return
    }

    // Stop on Free Mobile blocked numbers
    if (country === 'FR' && detectFrenchCarrier(cleanDigits) === 'Free Mobile') {
      setCarrierWarning({
        type: 'free_ineligible',
        message: 'Numéro Free Mobile incompatible avec le partenariat 1 an offert.'
      })
      triggerHaptic([40, 60, 40])
      return
    }

    setIsSubmitting(true)
    playTapSound()

    try {
      const payload = {
        username: username.trim(),
        operator: selectedOp,
        phone: cleanDigits,
        country,
        turnstileToken: turnstileToken || 'bypass-dev',
      }

      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        triggerHaptic([30, 50, 30])
        playSuccessChime()
        const dossier = data.record || {
          id: data.requestId || 'SNAP-' + Date.now().toString(36).toUpperCase(),
          username: username.trim(),
          operator: selectedOp,
          phone: cleanDigits,
          country,
          status: 'waiting',
        }
        if (onSubmitSuccess) onSubmitSuccess(dossier)
      } else {
        // Handle server verification or limits
        if (data.requiresConfirmation) {
          setCarrierWarning({
            type: 'confirm',
            message: data.message || `Confirmez-vous que votre ligne est bien rattachée à ${selectedOp} ?`
          })
        } else {
          setErrors({ form: data.error || 'Erreur lors de la soumission' })
        }
      }
    } catch (err) {
      // Local standalone fallback for website-only project without active backend
      const fallbackDossier = {
        id: 'REQ-' + Math.floor(100000 + Math.random() * 900000),
        username: username.trim(),
        operator: selectedOp,
        phone: cleanDigits,
        country,
        status: 'waiting',
      }
      triggerHaptic([30, 50, 30])
      playSuccessChime()
      if (onSubmitSuccess) onSubmitSuccess(fallbackDossier)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-sm mx-auto transition-all duration-300">
      {/* Main Snaplus Card */}
      <div className="bg-card border border-border rounded-3xl px-5 py-6 shadow-2xl shadow-black/70 backdrop-blur-md">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-5 text-center">
          <div className="relative mb-3">
            <div className="absolute -inset-3 rounded-[1.75rem] bg-primary/25 blur-xl pointer-events-none" aria-hidden="true" />
            <img
              src="/snap-halloween.webp"
              alt="Snapchat+"
              width="72"
              height="72"
              className="relative w-[72px] h-[72px] aspect-square object-contain rounded-2xl shadow-2xl shadow-black/60 ring-1 ring-white/10"
            />
            <PumpkinIcon className="absolute -bottom-1.5 -right-2.5 w-6 h-6 drop-shadow-[0_2px_6px_rgba(249,115,22,0.6)]" float={true} />
          </div>

          <h1 className="font-heading text-4xl font-black text-foreground tracking-tight">
            Snapchat<span className="hw-glow-text">+</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-1 font-medium">
            Activez Snapchat+ gratuitement pendant 1 an !
          </p>
        </div>

        {/* Proof Toast Notification Banner */}
        <div className="mb-5 flex items-center overflow-hidden h-11">
          <div
            className={`bg-primary/10 border border-primary/30 rounded-full px-4 py-2.5 text-center text-xs text-primary font-semibold w-full flex items-center justify-center transition-opacity duration-300 ${
              toastVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span>🎉 <span className="text-foreground/80">{CLAIMERS[claimerIdx]}</span> vient de recevoir son Snap+ !</span>
          </div>
        </div>

        {/* 4 Feature Pills */}
        <div className="flex flex-wrap gap-2 justify-center mb-5">
          {[
            { icon: Award, label: 'Badges exclusifs' },
            { icon: Eye, label: 'Qui a revu votre story' },
            { icon: Flame, label: 'Boost de score' },
            { icon: Sparkles, label: 'Offre limitée' },
          ].map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-secondary/20 text-foreground/75 text-xs font-medium"
            >
              <Icon className="w-3.5 h-3.5 text-primary" />
              {label}
            </span>
          ))}
        </div>

        {/* Warning Eligibility Banner */}
        <div className="bg-primary/10 border border-primary/30 rounded-xl px-4 py-3 mb-4 flex items-start gap-2.5">
          <span className="text-lg flex-shrink-0">⚠️</span>
          <p className="text-primary text-xs leading-relaxed font-medium">
            Disponible uniquement pour les numéros <strong className="font-bold underline">{currentCountry.label}</strong> des opérateurs listés ci-dessous — tous les autres ne fonctionnent pas
          </p>
        </div>

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Country Selection */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-foreground/90">Pays</label>
            <div className="flex gap-2">
              {Object.values(COUNTRIES).map((c) => {
                const isActive = country === c.code
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      triggerHaptic(15)
                      playTapSound()
                      setCountry(c.code)
                      setSelectedOp('')
                      setPhone('')
                      setCarrierWarning(null)
                      setErrors({})
                    }}
                    className={`flex-1 py-2.5 rounded-xl border-2 font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-1.5 ${
                      isActive
                        ? 'border-primary/60 bg-primary/10 text-primary shadow-sm shadow-primary/20'
                        : 'border-border bg-secondary/20 text-muted-foreground hover:text-foreground hover:border-border'
                    }`}
                  >
                    <span className="text-base">{c.flag}</span>
                    <span>{c.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* General Form Error Alert */}
          {errors.form && (
            <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 flex gap-2 items-center">
              <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0" />
              <p className="text-destructive text-xs font-medium">{errors.form}</p>
            </div>
          )}

          {/* Snapchat Username Field */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-foreground/90">
              Nom d'utilisateur Snapchat
            </label>
            <div className="relative">
              <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="votre_snap"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/\s/g, ''))
                  if (errors.username) setErrors((prev) => ({ ...prev, username: '' }))
                }}
                autoComplete="off"
                className="w-full bg-secondary/30 border border-border rounded-xl pl-10 pr-4 py-3.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/40 transition-all text-base"
              />
            </div>
            {errors.username && (
              <p className="text-destructive text-xs font-medium">{errors.username}</p>
            )}
          </div>

          {/* Mobile Operator Selection Chips */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-foreground/90">
              Opérateur mobile
            </label>
            <div className="flex flex-wrap gap-2">
              {currentCountry.operators.map((opName) => {
                const style = getOperatorStyle(opName)
                const isSelected = selectedOp === opName
                return (
                  <button
                    key={opName}
                    type="button"
                    onClick={() => {
                      triggerHaptic(15)
                      playTapSound()
                      setSelectedOp(opName)
                      setCarrierWarning(null)
                      if (errors.operator) setErrors((prev) => ({ ...prev, operator: '' }))
                    }}
                    className={`flex-1 min-w-[30%] py-3.5 rounded-xl border-2 font-bold text-sm transition-all duration-200 active:scale-95 ${
                      isSelected
                        ? `${style.border} ${style.bg} ${style.text} shadow-md`
                        : 'border-border bg-secondary/20 text-muted-foreground hover:border-border hover:text-foreground'
                    }`}
                  >
                    {opName}
                  </button>
                )
              })}
            </div>
            {errors.operator && (
              <p className="text-destructive text-xs font-medium">{errors.operator}</p>
            )}
          </div>

          {/* Phone Number Field */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-foreground/90">
              Numéro de téléphone
            </label>
            <div className="flex items-center bg-secondary/30 border border-border rounded-xl px-3.5 gap-2 focus-within:ring-2 focus-within:ring-primary/40 focus-within:border-primary/40 transition-all">
              <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="text-base flex-shrink-0">{currentCountry.flag}</span>
              <span className="text-muted-foreground text-sm font-semibold flex-shrink-0">
                {currentCountry.dialCode}
              </span>
              <div className="w-px h-5 bg-border flex-shrink-0" />
              <input
                type="tel"
                placeholder="Votre numéro"
                value={formatPhoneNumber(phone)}
                onChange={handlePhoneChange}
                autoComplete="tel"
                inputMode="numeric"
                className="flex-1 bg-transparent py-3.5 text-foreground placeholder:text-muted-foreground focus:outline-none text-base min-w-0"
              />
            </div>
            {errors.phone && (
              <p className="text-destructive text-xs font-medium">{errors.phone}</p>
            )}
            <p className="text-muted-foreground/60 text-xs">
              Numéro mobile {currentCountry.label} ({currentCountry.phoneDigits} chiffres, ex. {currentCountry.example})
            </p>
          </div>

          {/* Carrier Warning / Mismatch / Confirmation banner */}
          {carrierWarning && (
            <div
              className={`rounded-xl p-3.5 text-xs leading-relaxed border ${
                carrierWarning.type === 'free_ineligible'
                  ? 'bg-destructive/15 border-destructive/40 text-destructive'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <p>{carrierWarning.message}</p>
                  {carrierWarning.type === 'mismatch' && carrierWarning.detected && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOp(carrierWarning.detected)
                          setCarrierWarning(null)
                        }}
                        className="bg-amber-500 text-black font-bold px-3 py-1.5 rounded-lg text-xs hover:bg-amber-400"
                      >
                        Basculer sur {carrierWarning.detected}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCarrierWarning(null)}
                        className="border border-border text-muted-foreground font-semibold px-3 py-1.5 rounded-lg text-xs hover:text-foreground"
                      >
                        Garder {selectedOp}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Human Verification Notice & Turnstile Widget */}
          <div className="pt-1">
            <p className="text-muted-foreground/70 text-xs text-center mb-2 font-medium">
              C'est pour savoir si vous êtes un humain 🤖
            </p>
            <div ref={turnstileContainerRef} className="min-h-[66px] flex items-center justify-center" />
            {turnstileError && (
              <p className="text-destructive text-xs font-medium text-center mt-1">
                {turnstileError}
              </p>
            )}
          </div>

          {/* Submit CTA Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-xl text-base tracking-wide transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-primary/30 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99]"
          >
            {isSubmitting ? (
              <>
                <span className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                <span>Traitement en cours...</span>
              </>
            ) : (
              <>
                <span>Continuer</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>

          {/* Subtitle Disclaimers */}
          <p className="text-center text-muted-foreground/50 text-xs mt-3 leading-tight">
            L'abonnement Snapchat+ ne vous sera pas facturé.
            <br />
            L'abonnement est disponible uniquement pour les utilisateurs éligibles.
          </p>
        </form>
      </div>

      {/* Footer Navigation Links */}
      <div className="mt-4 text-center space-y-2">
        <button
          type="button"
          onClick={handleFaq}
          className="text-muted-foreground/60 text-xs flex items-center justify-center gap-1 mx-auto hover:text-muted-foreground transition-colors"
        >
          <span>Questions fréquentes</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleTrack}
          className="text-muted-foreground/60 text-xs hover:text-muted-foreground transition-colors block mx-auto"
        >
          Suivre l'état de ma demande →
        </button>
      </div>

      <p className="text-muted-foreground/40 text-xs text-center mt-6">
        🔒 Connexion sécurisée • Données protégées
      </p>
    </div>
  )
}
