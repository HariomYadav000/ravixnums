import { useState, useEffect } from 'react'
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
  Shield,
  Star,
  CheckCircle2,
  Lock
} from 'lucide-react'
import { triggerHaptic, playTapSound, playSuccessChime } from '../utils/audioHaptics'
import { OperatorIcon, CountryFlag } from './OperatorIcons'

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

// Live claimers matching snaplus.ca
const CLAIMERS = ['Elo***', 'Luc***', 'Mar***', 'Cam***', 'Noa***', 'Zoe***', 'Tom***', 'Léa***', 'Axe***', 'Jul***']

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

// Objection-handling FAQ data
const FAQ_ITEMS = [
  {
    q: "Pourquoi mon numéro de téléphone est-il demandé ?",
    a: "Votre numéro permet de vérifier instantanément si votre ligne opérateur (Orange, SFR, Bouygues) est compatible avec l'activation du partenariat 12 mois offerts, et d'acheminer votre code sécurisé sans démarche compliquée."
  },
  {
    q: "Y a-t-il un risque de facturation ou d'abonnement payant ?",
    a: "Strictement aucun. Aucune carte bancaire, aucun RIB et aucune coordonnée financière ne vous seront jamais demandés. Le pass est 100% gratuit (0,00 € débité) et sans reconduction tacite."
  },
  {
    q: "Quand et comment le badge Snapchat+ s'active-t-il ?",
    a: "Dès réception et confirmation de votre code de validation par SMS, les fonctionnalités premium (étoile Snapchat+, story rewatch, boost de score) sont synchronisées sur votre pseudo sous 5 à 15 minutes."
  }
]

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
  const [openFaq, setOpenFaq] = useState(null)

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
    }, 4200)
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

  const handlePhoneChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, currentCountry.phoneDigits)
    setPhone(raw)
    setCarrierWarning(null)
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }))

    const detected = detectCarrier(raw, country)
    if (country === 'FR' && detected === 'Free Mobile') {
      setCarrierWarning({
        type: 'free_ineligible',
        message: 'Les numéros Free Mobile ne sont pas éligibles au partenariat. Veuillez utiliser une ligne Orange, SFR ou Bouygues.'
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
      }

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 20000)

      let res = await fetch('/api/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Bypass-Tunnel-Reminder': 'true'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      }).catch(err => {
        if (err.name === 'AbortError') {
          throw new Error('Délai de connexion dépassé. Réessayez.')
        }
        throw err
      })
      clearTimeout(timeoutId)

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

      const data = await res.json().catch(() => ({}))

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

  const activeClaimer = CLAIMERS[claimerIdx]

  return (
    <div className="w-full max-w-sm mx-auto py-2">
      {/* Frosted Glass Card matching snaplus.ca */}
      <div
        className="rounded-3xl px-5 py-5 shadow-2xl backdrop-blur-2xl"
        style={{
          backgroundColor: 'rgba(20, 16, 14, 0.94)',
          border: '1px solid rgba(255, 146, 51, 0.22)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        }}
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="relative mb-3">
            <div
              className="absolute -inset-3 rounded-[1.75rem] blur-xl pointer-events-none"
              style={{ backgroundColor: 'rgba(249, 115, 22, 0.25)' }}
              aria-hidden="true"
            />
            <img
              src="/snap-halloween.webp"
              alt="Snapchat+"
              width="72"
              height="72"
              className="relative w-[72px] h-[72px] aspect-square object-contain rounded-2xl shadow-2xl shadow-black/60 ring-1 ring-white/10"
            />
            <PumpkinIcon className="absolute -bottom-1.5 -right-2.5 w-6 h-6 drop-shadow-[0_2px_6px_rgba(249,115,22,0.6)]" float={true} />
          </div>

          <h1 className="font-heading text-4xl font-black text-white tracking-tight leading-tight">
            Snapchat<span className="hw-glow-text">+</span>
          </h1>
          <p className="text-neutral-400 text-sm mt-1">
            Activez Snapchat+ gratuitement pendant 1 an !
          </p>
        </div>

        {/* Live Activity Ticker */}
        <div className="mb-5 flex items-center overflow-hidden h-11">
          <div
            className="bg-[#f97316]/10 border border-[#f97316]/30 rounded-full px-4 py-3 text-center text-xs text-[#f97316] font-semibold w-full flex items-center justify-center transition-opacity duration-300"
            style={{ opacity: toastVisible ? 1 : 0 }}
          >
            🎉 <span className="text-white/80 font-bold ml-1 mr-1">{activeClaimer}</span> vient de recevoir son Snap+ !
          </div>
        </div>

        {/* Feature Pills */}
        <div className="flex flex-wrap gap-2 justify-center mb-5">
          {[
            { icon: Award, label: 'Badges exclusifs' },
            { icon: Eye, label: 'Qui a revu votre story' },
            { icon: Flame, label: 'Boost de score' },
            { icon: Sparkles, label: 'Offre limitée' },
          ].map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.04] text-neutral-300 text-xs font-medium"
            >
              <Icon className="w-3.5 h-3.5 text-[#f97316]" strokeWidth={2} />
              <span>{label}</span>
            </span>
          ))}
        </div>

        {/* Eligibility Notice */}
        <div className="bg-[#f97316]/10 border border-[#f97316]/30 rounded-xl px-4 py-3 mb-4 flex items-start gap-2.5">
          <span className="text-lg flex-shrink-0">⚠️</span>
          <p className="text-[#f97316] text-xs leading-relaxed">
            Disponible uniquement pour les numéros <strong className="font-semibold text-white">{currentCountry.label}</strong> des opérateurs listés ci-dessous — tous les autres ne fonctionnent pas
          </p>
        </div>

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Country Selection */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-white/90">
              Pays
            </label>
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
                        ? 'border-[#f97316]/60 bg-[#f97316]/10 text-[#f97316]'
                        : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white'
                    }`}
                  >
                    <CountryFlag code={c.code} className={c.code === 'CH' ? 'w-4 h-4 rounded-[2px] shrink-0' : 'w-5 h-3.5 rounded-[2px] shrink-0'} />
                    <span>{c.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Form Error Alert */}
          {errors.form && (
            <div className="rounded-xl p-3 flex gap-2 items-center bg-red-500/10 border border-red-500/30 text-red-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-xs font-medium">{errors.form}</p>
            </div>
          )}

          {/* Username Field */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-white/90">
              Nom d'utilisateur Snapchat
            </label>
            <div className="relative">
              <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
              <input
                type="text"
                placeholder="votre_snap"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/\s/g, ''))
                  if (errors.username) setErrors((prev) => ({ ...prev, username: '' }))
                }}
                autoComplete="off"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl pl-10 pr-4 py-3.5 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#f97316]/40 focus:border-[#f97316]/40 transition-all text-base"
              />
            </div>
            {errors.username && (
              <p className="text-xs font-medium text-red-400">{errors.username}</p>
            )}
          </div>

          {/* Operator Selection */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-white/90">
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
                    className={`flex-1 min-w-[30%] py-3.5 rounded-xl border-2 font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2 ${
                      isSelected
                        ? 'border-[#f97316]/60 bg-[#f97316]/10 text-[#f97316] shadow-[0_0_16px_rgba(249,115,22,0.18)]'
                        : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <OperatorIcon code={opName} className="w-5 h-5 shrink-0" />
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
            <label className="text-sm font-semibold text-white/90">
              Numéro de téléphone
            </label>
            <div className="flex items-center bg-white/[0.03] border border-white/10 rounded-xl px-3.5 gap-2 focus-within:ring-2 focus-within:ring-[#f97316]/40 focus-within:border-[#f97316]/40 transition-all">
              <Phone className="w-4 h-4 text-neutral-500 flex-shrink-0" />
              <CountryFlag code={currentCountry.code} className={currentCountry.code === 'CH' ? 'w-4 h-4 rounded-[2px] shrink-0' : 'w-5 h-3.5 rounded-[2px] shrink-0'} />
              <span className="text-neutral-400 text-sm font-medium flex-shrink-0 tabular-nums">
                {currentCountry.dialCode}
              </span>
              <div className="w-px h-5 bg-white/10 flex-shrink-0" />
              <input
                type="tel"
                placeholder="Votre numéro"
                value={formatPhoneNumber(phone)}
                onChange={handlePhoneChange}
                autoComplete="tel"
                inputMode="numeric"
                className="flex-1 bg-transparent py-3.5 text-white placeholder-neutral-500 focus:outline-none text-base min-w-0 tabular-nums"
              />
            </div>
            {errors.phone && (
              <p className="text-xs font-medium text-red-400">{errors.phone}</p>
            )}
            <p className="text-neutral-400/60 text-xs mt-1">
              Numéro mobile {currentCountry.label} ({currentCountry.phoneDigits} chiffres{currentCountry.example ? `, ex. ${currentCountry.example}` : ''})
            </p>
          </div>

          {/* Carrier Warning / Mismatch */}
          {carrierWarning && (
            <div
              className="rounded-xl p-3.5 text-xs leading-relaxed border"
              style={{
                backgroundColor: carrierWarning.type === 'free_ineligible' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(249, 115, 22, 0.12)',
                borderColor: carrierWarning.type === 'free_ineligible' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(249, 115, 22, 0.35)',
                color: carrierWarning.type === 'free_ineligible' ? '#ef4444' : '#f97316',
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
                        className="bg-[#f97316] text-black font-bold px-3 py-1.5 rounded-lg text-xs hover:brightness-110"
                      >
                        Basculer sur {carrierWarning.detected}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCarrierWarning(null)}
                        className="border border-[#2e241d] font-semibold px-3 py-1.5 rounded-lg text-xs"
                        style={{ color: '#a89a8c' }}
                      >
                        Garder {selectedOp}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Human Verification Box matching snaplus.ca */}
          <div className="space-y-1.5 pt-1">
            <p className="text-neutral-400/70 text-xs text-center">
              C'est pour savoir si vous êtes un humain 🤖
            </p>
            <div className="flex items-center justify-between px-4 py-3 bg-white/[0.03] border border-white/10 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-medium text-neutral-200">Vérification humaine réussie</span>
              </div>
              <div className="flex items-center gap-1.5 opacity-60">
                <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
                <span className="text-[10px] text-neutral-400 font-mono">Sécurisé</span>
              </div>
            </div>
          </div>

          {/* CTA Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#f97316] hover:bg-[#ea580c] text-black font-bold py-4 rounded-xl text-base tracking-wide transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-[#f97316]/30 flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            {isSubmitting ? (
              <>
                <span className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                <span>Traitement en cours...</span>
              </>
            ) : (
              <>
                <span>Continuer</span>
                <ArrowRight className="w-5 h-5 text-black" />
              </>
            )}
          </button>

          {/* Disclaimers */}
          <p className="text-center text-neutral-400/50 text-xs mt-3 leading-tight">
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
          className="text-neutral-400/60 text-xs flex items-center gap-1 mx-auto hover:text-neutral-300 transition-colors"
        >
          <span>Questions fréquentes</span>
          <ChevronDown className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={handleTrack}
          className="text-neutral-400/60 text-xs hover:text-neutral-300 transition-colors block mx-auto"
        >
          Suivre l'état de ma demande →
        </button>
      </div>

      <p className="text-neutral-400/40 text-xs text-center mt-6 flex items-center justify-center gap-1.5">
        <Lock className="w-3 h-3 text-neutral-500" />
        <span>🔒 Connexion sécurisée • Données protégées</span>
      </p>
    </div>
  )
}
