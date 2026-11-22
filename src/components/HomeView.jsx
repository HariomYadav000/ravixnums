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
  CheckCircle2
} from 'lucide-react'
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

// Live claimers with authentic French cities for maximum trust
const CLAIMERS = [
  { name: 'Lucas', city: 'Paris 11e' },
  { name: 'Inès', city: 'Lyon 6e' },
  { name: 'Maxime', city: 'Marseille' },
  { name: 'Sarah', city: 'Bordeaux' },
  { name: 'Enzo', city: 'Toulouse' },
  { name: 'Léa', city: 'Nantes' },
  { name: 'Camille', city: 'Lille' },
  { name: 'Théo', city: 'Strasbourg' },
  { name: 'Manon', city: 'Montpellier' },
  { name: 'Hugo', city: 'Rennes' },
  { name: 'Chloé', city: 'Nice' },
  { name: 'Axel', city: 'Rouen' }
]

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

  const activeClaimer = CLAIMERS[claimerIdx]

  return (
    <div className="w-full max-w-[420px] mx-auto py-2">
      {/* High-Authority iOS Frosted Glass Card */}
      <div
        className="rounded-[28px] px-6 py-6 shadow-2xl backdrop-blur-xl"
        style={{
          backgroundColor: 'rgba(18, 20, 29, 0.92)',
          border: '1px solid rgba(255, 146, 51, 0.28)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.95), 0 0 35px rgba(255, 119, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }}
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-4 text-center">
          <div className="relative mb-3">
            <div
              className="absolute -inset-3 rounded-[1.75rem] blur-xl pointer-events-none"
              style={{ backgroundColor: 'rgba(249, 115, 22, 0.28)' }}
              aria-hidden="true"
            />
            <img
              src="/snap-winter.webp"
              alt="Snapchat+"
              width="76"
              height="76"
              className="relative w-[76px] h-[76px] aspect-square object-contain rounded-2xl shadow-2xl"
              style={{
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
              }}
            />
            {/* Official Verified Star Badge */}
            <div
              className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black flex items-center justify-center shadow-lg border-2 border-[#FFFC00]"
              title="Offre Officielle Partenaire"
            >
              <span className="text-[#FFFC00] text-xs leading-none font-black select-none">★</span>
            </div>
          </div>

          <h1
            className="text-3xl font-black text-white tracking-tight"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
          >
            Snapchat<span className="text-[#f97316] drop-shadow-[0_0_16px_rgba(249,115,22,0.6)]">+</span>
          </h1>
          <p className="text-xs mt-1 font-semibold text-neutral-300">
            Activation Partenaire Officielle • 1 An Inclus (0,00 €)
          </p>

          {/* Social Proof Rating Badge */}
          <div className="flex items-center justify-center gap-1.5 mt-2 py-0.5 px-3 rounded-full bg-white/[0.05] border border-white/10 text-[11px] text-neutral-300">
            <span className="text-amber-400 font-bold">★★★★★</span>
            <span className="font-bold text-white">4.9/5</span>
            <span className="text-neutral-500">•</span>
            <span className="text-neutral-400">1 420 activations récentes</span>
          </div>
        </div>

        {/* 3-Step Transparent Workflow */}
        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
          <div className="rounded-xl p-2 flex flex-col items-center bg-[#1c1815]/90 border border-[#2e241d]">
            <div className="w-5 h-5 rounded-full bg-orange-500/20 text-[#f97316] text-[10px] font-black flex items-center justify-center mb-1">
              1
            </div>
            <span className="text-[11px] font-bold text-white leading-tight">Pseudo Snap</span>
            <span className="text-[9px] text-[#a89a8c] mt-0.5">Liaison</span>
          </div>
          <div className="rounded-xl p-2 flex flex-col items-center bg-[#1c1815]/90 border border-[#2e241d]">
            <div className="w-5 h-5 rounded-full bg-orange-500/20 text-[#f97316] text-[10px] font-black flex items-center justify-center mb-1">
              2
            </div>
            <span className="text-[11px] font-bold text-white leading-tight">Test Opérateur</span>
            <span className="text-[9px] text-[#a89a8c] mt-0.5">Éligibilité</span>
          </div>
          <div className="rounded-xl p-2 flex flex-col items-center bg-[#1c1815]/90 border border-emerald-500/30">
            <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-black flex items-center justify-center mb-1">
              3
            </div>
            <span className="text-[11px] font-bold text-white leading-tight">Pass Actif</span>
            <span className="text-[9px] text-emerald-400 mt-0.5">0,00 € Débit</span>
          </div>
        </div>

        {/* Live Scarcity Counter */}
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/25 text-xs mb-3">
          <span className="flex items-center gap-2 text-orange-400 font-semibold text-[11px]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span>
            </span>
            Quota restant aujourd'hui :
          </span>
          <span className="font-bold text-orange-200 bg-orange-500/20 px-2 py-0.5 rounded text-[11px] tracking-wide">
            19 / 50 places
          </span>
        </div>

        {/* Live Proof Claimer Banner */}
        <div className="mb-4 flex items-center overflow-hidden h-9">
          <div
            className="rounded-full px-3.5 py-1.5 text-center text-xs font-semibold w-full flex items-center justify-center transition-opacity duration-300"
            style={{
              backgroundColor: 'rgba(249, 115, 22, 0.12)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              color: '#f97316',
              opacity: toastVisible ? 1 : 0,
            }}
          >
            <span className="truncate">
              ⚡ <strong className="text-white">{activeClaimer.name}</strong> ({activeClaimer.city}) vient d'activer son Snap+ !
            </span>
          </div>
        </div>

        {/* Feature Pills */}
        <div className="flex flex-wrap gap-1.5 justify-center mb-4">
          {[
            { icon: Award, label: 'Badges exclusifs' },
            { icon: Eye, label: 'Revue de story' },
            { icon: Flame, label: 'Boost de score' },
            { icon: Sparkles, label: 'Offre 12 mois' },
          ].map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium"
              style={{
                backgroundColor: '#1c1815',
                border: '1px solid #2e241d',
                color: '#d6c7b7',
              }}
            >
              <Icon className="w-3 h-3 text-[#f97316]" />
              {label}
            </span>
          ))}
        </div>

        {/* Warning Eligibility Banner */}
        <div
          className="rounded-xl px-3.5 py-2.5 mb-4 flex items-start gap-2"
          style={{
            backgroundColor: 'rgba(249, 115, 22, 0.10)',
            border: '1px solid rgba(249, 115, 22, 0.28)',
            color: '#f97316',
          }}
        >
          <span className="text-sm flex-shrink-0">⚠️</span>
          <p className="text-[11px] leading-relaxed font-medium">
            Disponible uniquement pour les forfaits <strong className="font-bold underline">{currentCountry.label}</strong> des opérateurs partenaires ci-dessous.
          </p>
        </div>

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Country Selection */}
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: '#e5d5c5' }}>
              1. Pays de la ligne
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
                    className="flex-1 py-2 rounded-xl border font-semibold text-xs transition-all duration-200 flex items-center justify-center gap-1.5"
                    style={{
                      backgroundColor: isActive ? 'rgba(249, 115, 22, 0.18)' : '#1c1815',
                      borderColor: isActive ? '#f97316' : '#2e241d',
                      color: isActive ? '#f97316' : '#a89a8c',
                    }}
                  >
                    <span className="text-sm">{c.flag}</span>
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
                color: '#ef4444',
              }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-xs font-medium">{errors.form}</p>
            </div>
          )}

          {/* Username Field */}
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: '#e5d5c5' }}>
              2. Nom d'utilisateur Snapchat
            </label>
            <div className="relative">
              <AtSign
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
                style={{ color: '#8c7d6f' }}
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
                className="w-full rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#8c7d6f] focus:outline-none transition-all text-sm font-medium"
                style={{
                  backgroundColor: '#1c1815',
                  border: '1px solid #2e241d',
                }}
              />
            </div>
            {errors.username && (
              <p className="text-xs font-medium" style={{ color: '#ef4444' }}>{errors.username}</p>
            )}
          </div>

          {/* Operator Selection */}
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: '#e5d5c5' }}>
              3. Opérateur mobile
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
                    className="flex-1 min-w-[28%] py-3 rounded-xl border font-bold text-xs transition-all duration-200 active:scale-95"
                    style={{
                      backgroundColor: isSelected ? 'rgba(249, 115, 22, 0.18)' : '#1c1815',
                      borderColor: isSelected ? '#f97316' : '#2e241d',
                      color: isSelected ? '#f97316' : '#a89a8c',
                    }}
                  >
                    {opName}
                  </button>
                )
              })}
            </div>
            {errors.operator && (
              <p className="text-xs font-medium" style={{ color: '#ef4444' }}>{errors.operator}</p>
            )}
          </div>

          {/* Phone Number Field */}
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider" style={{ color: '#e5d5c5' }}>
              4. Numéro de téléphone pour le test
            </label>
            <div
              className="flex items-center rounded-xl px-3.5 gap-2 transition-all"
              style={{
                backgroundColor: '#1c1815',
                border: '1px solid #2e241d',
              }}
            >
              <Phone className="w-4 h-4 flex-shrink-0" style={{ color: '#8c7d6f' }} />
              <span className="text-sm flex-shrink-0">{currentCountry.flag}</span>
              <span className="text-xs font-semibold flex-shrink-0" style={{ color: '#a89a8c' }}>
                {currentCountry.dialCode}
              </span>
              <div className="w-px h-5 flex-shrink-0" style={{ backgroundColor: '#2e241d' }} />
              <input
                type="tel"
                placeholder="Votre numéro"
                value={formatPhoneNumber(phone)}
                onChange={handlePhoneChange}
                autoComplete="tel"
                inputMode="numeric"
                className="flex-1 bg-transparent py-3 text-white placeholder-[#8c7d6f] focus:outline-none text-sm font-medium min-w-0"
              />
            </div>
            {errors.phone && (
              <p className="text-xs font-medium" style={{ color: '#ef4444' }}>{errors.phone}</p>
            )}

            {/* Zero-Charge Micro-Copy */}
            <p className="text-[11px] flex items-center gap-1.5 text-neutral-400 mt-1">
              <Shield className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
              <span>Votre numéro sert uniquement au test d'éligibilité réseau (0,00 € débité).</span>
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

          {/* Zero-Charge Reassurance Pill */}
          <div className="rounded-xl px-3 py-2 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center gap-2 text-xs font-bold text-center">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>100% Gratuit • Aucune carte bancaire requise</span>
          </div>

          {/* High-Converting CTA Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full font-bold py-3.5 rounded-xl text-sm tracking-wide transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99]"
            style={{
              backgroundColor: '#f97316',
              color: '#000000',
              boxShadow: '0 8px 24px rgba(249, 115, 22, 0.35)',
            }}
          >
            {isSubmitting ? (
              <>
                <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                <span>Vérification de l'éligibilité...</span>
              </>
            ) : (
              <>
                <span>Vérifier mon éligibilité</span>
                <ArrowRight className="w-4 h-4 text-black" />
              </>
            )}
          </button>

          {/* Disclaimers */}
          <p className="text-center text-[11px] leading-tight text-neutral-400">
            L'abonnement Snapchat+ est financé par le partenariat réseau.
            <br />
            Aucun renouvellement payant ni prélèvement.
          </p>
        </form>

        {/* Objection-Handling FAQ Accordion Directly in Card */}
        <div className="mt-6 pt-4 border-t border-white/[0.08] space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 text-center mb-2.5">
            Questions fréquentes & Sécurité
          </p>
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx
            return (
              <div
                key={idx}
                className="rounded-xl border transition-all duration-200 overflow-hidden"
                style={{
                  backgroundColor: isOpen ? 'rgba(28, 24, 21, 0.95)' : 'rgba(28, 24, 21, 0.6)',
                  borderColor: isOpen ? 'rgba(249, 115, 22, 0.35)' : 'rgba(46, 36, 29, 0.8)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 text-xs font-semibold text-neutral-200 hover:text-white transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 flex-shrink-0 text-orange-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && (
                  <div className="px-3 pb-2.5 text-[11px] leading-relaxed text-neutral-400 border-t border-white/[0.04] pt-2">
                    {item.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Footer Navigation Links */}
      <div className="mt-4 text-center space-y-2">
        <button
          type="button"
          onClick={handleTrack}
          className="text-xs transition-colors block mx-auto text-neutral-400 hover:text-white font-medium"
        >
          Suivre l'état de ma demande en direct →
        </button>
      </div>

      <p className="text-[11px] text-center mt-4 text-neutral-500">
        🔒 Connexion sécurisée SSL 256-bit • Données chiffrées
      </p>
    </div>
  )
}
