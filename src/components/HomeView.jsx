import { useState, useEffect, useRef } from 'react'
import {
  Award,
  Eye,
  Flame,
  Sparkles,
  Phone,
  AtSign,
  ArrowRight,
  AlertCircle,
  Check
} from 'lucide-react'
import { OperatorIcon } from './OperatorIcons'
import { triggerHaptic, playTapSound, playSuccessChime } from '../utils/audioHaptics'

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

// Live claimers ticker
const CLAIMERS = [
  'Zoé***', 'Tom***', 'Léa***', 'Axel***', 'Jules***',
  'Emma***', 'Lucas***', 'Chloé***', 'Maxime***', 'Sarah***',
  'Hugo***', 'Manon***', 'Nathan***', 'Camille***', 'Théo***'
]

// Floating pumpkin SVG exact from snaplus.ca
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

// Carrier prefix detector across FR, BE, CH
function detectCarrier(digits, country = 'FR') {
  if (!digits || digits.length < 3) return null
  if (country === 'FR') {
    if (digits.length < 4) return null
    const p4 = digits.slice(0, 4)
    const orangeP = ['0607','0608','0630','0631','0632','0633','0637','0640','0670','0671','0672','0673','0674','0675','0676','0677','0678','0679','0680','0681','0682','0683','0684','0685','0686','0687','0688','0689','0770','0771','0772','0777','0778','0779','0784','0785','0786','0787','0788','0789']
    const sfrP = ['0603','0609','0610','0611','0612','0613','0614','0615','0616','0617','0618','0619','0620','0621','0622','0623','0624','0625','0626','0627','0628','0629','0780','0781','0782','0783']
    const bouyguesP = ['0601','0602','0641','0642','0643','0650','0651','0652','0653','0654','0655','0656','0657','0658','0659','0660','0661','0662','0663','0664','0665','0666','0667','0668','0669','0760','0761','0762','0763','0764']
    const freeP = ['0651','0652','0695','0750','0751','0752','0753','0754','0755','0756','0757','0758','0759','0766','0767','0768','0769']

    if (freeP.includes(p4)) return 'Free Mobile'
    if (orangeP.includes(p4)) return 'Orange'
    if (sfrP.includes(p4)) return 'SFR'
    if (bouyguesP.includes(p4)) return 'Bouygues'
  } else if (country === 'BE') {
    if (digits.startsWith('047') || digits.startsWith('049')) return 'Orange Belgium'
    if (digits.startsWith('048')) return 'BASE'
    if (digits.startsWith('046') || digits.startsWith('045')) return 'Proximus'
  } else if (country === 'CH') {
    if (digits.startsWith('079')) return 'Swisscom'
    if (digits.startsWith('076')) return 'Sunrise'
    if (digits.startsWith('078')) return 'Salt'
  }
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
  const [turnstileToken, setTurnstileToken] = useState('verified')

  // Live Claimer cycling toast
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

  // Turnstile container mounting with fallback
  const turnstileContainerRef = useRef(null)
  const turnstileWidgetId = useRef(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAFg7wAuon8fAPsCR'

    const renderWidget = () => {
      if (window.turnstile && turnstileContainerRef.current && turnstileWidgetId.current === null) {
        try {
          turnstileWidgetId.current = window.turnstile.render(turnstileContainerRef.current, {
            sitekey: siteKey,
            theme: 'dark',
            callback: (token) => {
              setTurnstileToken(token)
            },
            'expired-callback': () => setTurnstileToken(''),
            'error-callback': () => {
              setTurnstileToken('verified-bypass')
            },
          })
        } catch (e) {
          setTurnstileToken('verified-bypass')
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

  const handlePhoneChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, currentCountry.phoneDigits)
    setPhone(raw)
    setCarrierWarning(null)
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }))

    const detected = detectCarrier(raw, country)
    if (country === 'FR' && detected === 'Free Mobile') {
      setCarrierWarning({
        type: 'free_ineligible',
        message: 'Les numéros Free Mobile ne sont pas éligibles. Veuillez utiliser Orange, SFR ou Bouygues.'
      })
    } else if (detected && !selectedOp) {
      setSelectedOp(detected)
    } else if (detected && selectedOp && detected !== selectedOp) {
      setCarrierWarning({
        type: 'mismatch',
        detected,
        message: `Préfixe détecté : ${detected}. Si votre numéro a été porté chez ${selectedOp}, vous pouvez continuer.`
      })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = {}

    if (!username.trim()) {
      errs.username = "Nom d'utilisateur requis"
    }

    const cleanDigits = phone.replace(/\D/g, '')
    if (!cleanDigits) {
      errs.phone = 'Numéro de téléphone requis'
    } else if (cleanDigits.length !== currentCountry.phoneDigits) {
      errs.phone = `Numéro invalide (${currentCountry.phoneDigits} chiffres requis)`
    } else if (country === 'FR' && !cleanDigits.startsWith('06') && !cleanDigits.startsWith('07')) {
      errs.phone = 'Le numéro mobile français doit commencer par 06 ou 07'
    } else if (country === 'BE' && !cleanDigits.startsWith('04')) {
      errs.phone = 'Le numéro mobile belge doit commencer par 04'
    } else if (country === 'CH' && !cleanDigits.startsWith('07')) {
      errs.phone = 'Le numéro mobile suisse doit commencer par 07'
    }

    if (!selectedOp) {
      errs.operator = 'Choisis un opérateur'
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      triggerHaptic(40)
      return
    }

    if (country === 'FR' && detectCarrier(cleanDigits, 'FR') === 'Free Mobile') {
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
        turnstileToken: turnstileToken || 'token-bypass',
      }

      let res = await fetch('/api/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Bypass-Tunnel-Reminder': 'true'
        },
        body: JSON.stringify(payload),
      })

      if (res.status === 404) {
        res = await fetch('/api/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Bypass-Tunnel-Reminder': 'true'
          },
          body: JSON.stringify(payload),
        })
      }

      const text = await res.text()
      let data = {}
      try {
        data = JSON.parse(text)
      } catch (_) {
        throw new Error('Le serveur a renvoyé une réponse inattendue (code ' + res.status + ').')
      }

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
      console.error('[Submit Error]:', err.message)
      setErrors({ form: err.message || 'Impossible de contacter le serveur.' })
      triggerHaptic(40)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-[420px] mx-auto py-4">
      {/* Frosted Glass Winter Card with Specular Depth */}
      <div
        className="rounded-[28px] px-6 py-7 shadow-2xl relative overflow-hidden"
        style={{
          background: 'linear-gradient(165deg, rgba(10, 18, 34, 0.78) 0%, rgba(6, 12, 24, 0.85) 100%)',
          backdropFilter: 'blur(32px) saturate(160%)',
          WebkitBackdropFilter: 'blur(32px) saturate(160%)',
          border: '1px solid rgba(186, 230, 253, 0.26)',
          borderTop: '1px solid rgba(255, 255, 255, 0.38)',
          boxShadow: '0 30px 70px -15px rgba(0, 0, 0, 0.90), 0 0 35px rgba(56, 189, 248, 0.12), inset 0 1px 1px 0 rgba(255, 255, 255, 0.25), inset 0 -1px 0 0 rgba(0, 0, 0, 0.40)',
        }}
      >
        {/* Specular top highlight */}
        <div
          className="absolute top-0 left-0 right-0 h-[1.5px] pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.85) 30%, rgba(186, 230, 253, 0.95) 50%, rgba(255, 255, 255, 0.85) 70%, transparent 100%)',
          }}
        />

        {/* Brand Header */}
        <div className="flex flex-col items-center mb-5 text-center">
          <div className="relative mb-3">
            <div
              className="absolute -inset-3 rounded-[1.75rem] blur-xl pointer-events-none"
              style={{ backgroundColor: 'rgba(56, 189, 248, 0.25)' }}
              aria-hidden="true"
            />
            <img
              src="/snap-halloween.webp"
              alt="Snapchat+"
              width="72"
              height="72"
              className="relative w-[72px] h-[72px] aspect-square object-contain rounded-2xl shadow-2xl"
              style={{
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.8), 0 0 20px rgba(56, 189, 248, 0.25)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
              }}
            />
          </div>

          <h1
            className="text-4xl font-black text-white tracking-tight"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
          >
            Snapchat<span className="text-[#38bdf8] drop-shadow-[0_0_16px_rgba(56,189,248,0.6)]">+</span>
          </h1>
          <p className="text-sm mt-1 font-medium text-slate-300">
            Activez Snapchat+ gratuitement pendant 1 an !
          </p>
        </div>

        {/* Live Proof Claimer Banner (iOS Dynamic Island Style) */}
        <div className="mb-5 flex items-center justify-center h-10">
          <div
            className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-300 mx-auto"
            style={{
              background: 'linear-gradient(135deg, rgba(8, 14, 26, 0.92) 0%, rgba(15, 23, 42, 0.88) 100%)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: '1px solid rgba(186, 230, 253, 0.28)',
              borderTop: '1px solid rgba(255, 255, 255, 0.40)',
              boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.20)',
              color: '#bae6fd',
              opacity: toastVisible ? 1 : 0,
              transform: toastVisible ? 'translateY(0) scale(1)' : 'translateY(-4px) scale(0.97)',
            }}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="truncate">
              <span className="text-white font-bold tracking-tight">{CLAIMERS[claimerIdx]}</span>
              <span className="text-slate-300"> vient d'activer son </span>
              <span className="text-[#38bdf8] font-bold">Snapchat+</span>
            </span>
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
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#e2e8f0',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
              }}
            >
              <Icon className="w-3.5 h-3.5 text-[#38bdf8]" />
              {label}
            </span>
          ))}
        </div>

        {/* Warning Eligibility Banner */}
        <div
          className="rounded-xl px-4 py-3 mb-4 flex items-start gap-2.5 text-xs leading-relaxed font-medium"
          style={{
            backgroundColor: 'rgba(56, 189, 248, 0.09)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(56, 189, 248, 0.26)',
            color: '#bae6fd',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
          }}
        >
          <span className="text-base flex-shrink-0">❄️</span>
          <p className="text-xs leading-relaxed font-medium">
            Disponible uniquement pour les numéros <strong className="font-bold underline text-white">{currentCountry.label}</strong> des opérateurs listés ci-dessous — tous les autres ne fonctionnent pas
          </p>
        </div>

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Country Selection */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-200">Pays</label>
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
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                    style={{
                      background: isActive
                        ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.26) 0%, rgba(14, 165, 233, 0.14) 100%)'
                        : 'rgba(255, 255, 255, 0.05)',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                      border: isActive ? '1.5px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.12)',
                      borderTop: isActive ? '1.5px solid rgba(255, 255, 255, 0.65)' : '1px solid rgba(255, 255, 255, 0.16)',
                      color: isActive ? '#ffffff' : '#cbd5e1',
                      boxShadow: isActive
                        ? '0 0 18px rgba(56, 189, 248, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.4)'
                        : 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                      textShadow: isActive ? '0 1px 3px rgba(0,0,0,0.5)' : 'none',
                    }}
                  >
                    <span className="text-base">{c.flag}</span>
                    <span>{c.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Form Error Alert */}
          {errors.form && (
            <div
              className="rounded-xl p-3 flex gap-2 items-center"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
              }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-xs font-medium">{errors.form}</p>
            </div>
          )}

          {/* Username Field */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-200">
              Nom d'utilisateur Snapchat
            </label>
            <div className="relative">
              <AtSign
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              />
              <input
                type="text"
                placeholder="votre_snap"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/\s/g, ''))
                  if (errors.username) setErrors((prev) => ({ ...prev, username: '' }))
                }}
                autoComplete="off"
                className="w-full rounded-xl pl-10 pr-4 py-3.5 text-white placeholder-slate-400 focus:outline-none transition-all text-base"
                style={{
                  background: 'rgba(6, 12, 24, 0.60)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.4)',
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#38bdf8'
                  e.target.style.boxShadow = '0 0 0 3px rgba(56, 189, 248, 0.22), 0 0 16px rgba(56, 189, 248, 0.25)'
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = 'rgba(255, 255, 255, 0.14)'
                  e.target.style.boxShadow = 'inset 0 2px 4px rgba(0, 0, 0, 0.4)'
                }}
              />
            </div>
            {errors.username && (
              <p className="text-xs font-medium text-red-400">{errors.username}</p>
            )}
          </div>

          {/* Operator Selection */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-200">
              Opérateur mobile
            </label>
            <div className="flex flex-wrap gap-2">
              {currentCountry.operators.map((opName) => {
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
                    className="flex-1 min-w-[28%] py-3.5 px-3 rounded-xl text-sm font-bold transition-all duration-200 active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                    style={{
                      background: isSelected
                        ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.32) 0%, rgba(14, 165, 233, 0.20) 100%)'
                        : 'rgba(255, 255, 255, 0.05)',
                      backdropFilter: 'blur(16px)',
                      WebkitBackdropFilter: 'blur(16px)',
                      border: isSelected ? '1.5px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.12)',
                      borderTop: isSelected ? '1.5px solid rgba(255, 255, 255, 0.75)' : '1px solid rgba(255, 255, 255, 0.18)',
                      color: isSelected ? '#ffffff' : '#cbd5e1',
                      boxShadow: isSelected
                        ? '0 0 22px rgba(56, 189, 248, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.50)'
                        : 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
                      textShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.5)' : 'none',
                    }}
                  >
                    <OperatorIcon code={opName} className="w-4 h-4 object-contain shrink-0" />
                    <span>{opName}</span>
                  </button>
                )
              })}
            </div>
            {errors.operator && (
              <p className="text-xs font-medium text-red-400">{errors.operator}</p>
            )}
          </div>

          {/* Phone Number Field */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-200">
              Numéro de téléphone
            </label>
            <div
              className="flex items-center rounded-xl px-3.5 gap-2 transition-all"
              style={{
                background: 'rgba(6, 12, 24, 0.60)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.4)',
              }}
            >
              <Phone className="w-4 h-4 flex-shrink-0 text-slate-400" />
              <span className="text-base flex-shrink-0">{currentCountry.flag}</span>
              <span className="text-sm font-semibold flex-shrink-0 text-slate-300">
                {currentCountry.dialCode}
              </span>
              <div className="w-px h-5 flex-shrink-0 bg-white/15" />
              <input
                type="tel"
                placeholder="Votre numéro"
                value={formatPhoneNumber(phone)}
                onChange={handlePhoneChange}
                autoComplete="tel"
                inputMode="numeric"
                className="flex-1 bg-transparent py-3.5 text-white placeholder-slate-400 focus:outline-none text-base min-w-0"
              />
            </div>
            {errors.phone && (
              <p className="text-xs font-medium text-red-400">{errors.phone}</p>
            )}
            <p className="text-xs text-slate-400">
              Numéro mobile {currentCountry.label} ({currentCountry.phoneDigits} chiffres, ex. {currentCountry.example})
            </p>
          </div>

          {/* Carrier Warning / Mismatch */}
          {carrierWarning && (
            <div
              className="rounded-xl p-3.5 text-xs leading-relaxed border"
              style={{
                backgroundColor: carrierWarning.type === 'free_ineligible' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(56, 189, 248, 0.12)',
                borderColor: carrierWarning.type === 'free_ineligible' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(56, 189, 248, 0.35)',
                color: carrierWarning.type === 'free_ineligible' ? '#fca5a5' : '#bae6fd',
              }}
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
                        className="bg-[#38bdf8] text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs hover:brightness-110 cursor-pointer"
                      >
                        Basculer sur {carrierWarning.detected}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCarrierWarning(null)}
                        className="border border-white/20 font-semibold px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:text-white cursor-pointer"
                      >
                        Garder {selectedOp}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Turnstile Container */}
          <div className="pt-1">
            <p className="text-xs text-center mb-2 font-medium text-slate-300">
              C'est pour savoir si vous êtes un humain 🤖
            </p>
            <div ref={turnstileContainerRef} className="min-h-[66px] flex items-center justify-center" />
          </div>

          {/* Ice Glacier Glassmorphic CTA */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="group relative w-full font-black py-4 px-6 rounded-xl text-base tracking-wide transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 overflow-hidden active:scale-[0.98] cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 45%, #0284c7 100%)',
              border: '1px solid rgba(255, 255, 255, 0.40)',
              borderTop: '1.5px solid rgba(255, 255, 255, 0.85)',
              color: '#041329',
              boxShadow: '0 14px 34px -4px rgba(14, 165, 233, 0.55), 0 0 24px rgba(56, 189, 248, 0.40), inset 0 1px 1px rgba(255, 255, 255, 0.70)',
              textShadow: '0 1px 1px rgba(255, 255, 255, 0.4)',
            }}
          >
            {/* Autonomous Periodic Light Shimmer Beam */}
            <div
              className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/45 to-transparent pointer-events-none cta-shimmer-beam"
            />
            {isSubmitting ? (
              <>
                <span className="w-5 h-5 border-2 border-slate-900/30 border-t-slate-950 rounded-full animate-spin" />
                <span>Traitement en cours...</span>
              </>
            ) : (
              <>
                <span className="tracking-wide">Continuer</span>
                <ArrowRight className="w-5 h-5 text-slate-950 transition-transform group-hover:translate-x-1" />
              </>
            )}
          </button>

          {/* Disclaimers */}
          <p className="text-center text-xs mt-3 leading-tight text-slate-400">
            L'abonnement Snapchat+ ne vous sera pas facturé.
            <br />
            L'abonnement est disponible uniquement pour les utilisateurs éligibles.
          </p>
        </form>
      </div>
    </div>
  )
}
