import { useState, useEffect, useRef } from 'react'
import { Phone, AlertCircle, CheckCircle2, Clock, RotateCw, ArrowLeft, Star, Pin, Eye, Smartphone, Sparkles, ExternalLink, ShieldCheck, Lock, Share2, Check } from 'lucide-react'
import { triggerHaptic, playTapSound, playSmsPromptChime, playSuccessChime } from '../utils/audioHaptics'
import { OperatorIcon } from './OperatorIcons'

function ConfettiCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animationFrameId
    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const colors = ['#FFFC00', '#10B981', '#FF9233', '#FFFFFF', '#F59E0B', '#34D399']
    const pieces = Array.from({ length: 65 }, () => ({
      x: Math.random() * width,
      y: Math.random() * -height * 0.4,
      w: Math.random() * 8 + 4,
      h: Math.random() * 6 + 3,
      color: colors[Math.floor(Math.random() * colors.length)],
      vy: Math.random() * 2.8 + 2.0,
      vx: (Math.random() - 0.5) * 1.6,
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 8,
      opacity: 1
    }))

    const startTime = Date.now()
    const render = () => {
      const elapsed = Date.now() - startTime
      if (elapsed > 4500) {
        ctx.clearRect(0, 0, width, height)
        return
      }
      ctx.clearRect(0, 0, width, height)

      pieces.forEach(p => {
        p.y += p.vy
        p.x += p.vx + Math.sin(p.y / 24) * 0.6
        p.rotation += p.vRot
        if (elapsed > 3000) {
          p.opacity = Math.max(0, 1 - (elapsed - 3000) / 1500)
        }

        ctx.save()
        ctx.globalAlpha = p.opacity
        ctx.translate(p.x, p.y)
        ctx.rotate((p.rotation * Math.PI) / 180)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        ctx.restore()
      })

      animationFrameId = requestAnimationFrame(render)
    }

    render()

    const handleResize = () => {
      if (!canvas) return
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', handleResize)

    return () => {
      cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-50 w-full h-full"
      style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh' }}
    />
  )
}

const STATUS_MESSAGES = [
  "Un administrateur traite votre demande, le code vous sera envoyé dans quelques instants.",
  "Vérification de votre numéro en cours...",
  "Préparation du code SMS...",
  "Nous contactons votre opérateur...",
  "Presque prêt, patience !"
]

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

function formatPhoneDisplay(num = '') {
  const clean = String(num).replace(/\D/g, '')
  return clean.replace(/(\d{2})(?=\d)/g, '$1 ').trim()
}

export default function WaitingView({ dossier, onBack }) {
  const [status, setStatus] = useState(dossier?.status || 'waiting')
  const [codeLength, setCodeLength] = useState(dossier?.codeLength || 4)
  const [msgIndex, setMsgIndex] = useState(0)

  // OTP state
  const [digits, setDigits] = useState(Array(codeLength).fill(''))
  const [isSubmittingCode, setIsSubmittingCode] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(30)
  const [resendMsg, setResendMsg] = useState(null)
  const [errorMessage, setErrorMessage] = useState(null)
  const [fakeProgress, setFakeProgress] = useState(14)
  const [shareFeedback, setShareFeedback] = useState(null)
  const [shareCount, setShareCount] = useState(0)
  const inputRefs = useRef([])

  // Automatic filling progress bar when code is submitted
  useEffect(() => {
    if (status !== 'code_submitted') {
      setFakeProgress(14)
      return
    }

    setFakeProgress(18)
    const timer = setInterval(() => {
      setFakeProgress((prev) => {
        if (prev >= 95) return 95
        if (prev < 45) {
          return prev + Math.floor(Math.random() * 5 + 4)
        } else if (prev < 75) {
          return prev + Math.floor(Math.random() * 3 + 2)
        } else if (prev < 90) {
          return prev + (Math.random() > 0.3 ? 1 : 0)
        } else {
          return prev + (Math.random() > 0.6 ? 1 : 0)
        }
      })
    }, 400)

    return () => clearInterval(timer)
  }, [status])

  useEffect(() => {
    setDigits(Array(codeLength).fill(''))
  }, [codeLength])

  // Status message rotation
  useEffect(() => {
    const timer = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % STATUS_MESSAGES.length)
    }, 4000)
    return () => clearInterval(timer)
  }, [])

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((c) => (c > 0 ? c - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  // Poll backend status
  useEffect(() => {
    if (!dossier?.id || status === 'approved' || status === 'rejected') return

    const poll = async () => {
      try {
        const res = await fetch(`/api/status?id=${encodeURIComponent(dossier.id)}`, {
          headers: { 'Bypass-Tunnel-Reminder': 'true' }
        })
        if (!res.ok) return
        const data = await res.json()

        if (data.status && data.status !== status) {
          if (data.status === 'awaiting_code' && status !== 'awaiting_code') {
            playSmsPromptChime()
            triggerHaptic([50, 100, 50])
            setErrorMessage(null)
          } else if (data.status === 'approved') {
            playSuccessChime()
            triggerHaptic([40, 80, 40, 120])
          } else if (data.status === 'code_error') {
            // Operator marked wrong code: reset digits, show error, focus input
            triggerHaptic([80, 50, 80])
            setDigits(Array(data.codeLength || codeLength).fill(''))
            setErrorMessage('Code incorrect. Veuillez entrer le code correct reçu par SMS.')
            setTimeout(() => {
              inputRefs.current[0]?.focus()
            }, 100)
          }
          setStatus(data.status)
        }

        if (data.codeLength && data.codeLength !== codeLength) {
          setCodeLength(data.codeLength)
        }
      } catch (err) {
        // Silent polling error handling
      }
    }

    const pollInterval = status === 'code_submitted' ? 1500 : 2500
    const interval = setInterval(poll, pollInterval)
    poll()
    return () => clearInterval(interval)
  }, [dossier?.id, status, codeLength])

  // Handle OTP digit changes
  const handleDigitChange = (index, value) => {
    const val = value.replace(/\D/g, '')
    const newDigits = [...digits]

    if (val.length > 1) {
      // Paste handling
      const pasted = val.slice(0, codeLength).split('')
      pasted.forEach((ch, idx) => {
        newDigits[idx] = ch
      })
      setDigits(newDigits)
      const nextIdx = Math.min(pasted.length, codeLength - 1)
      inputRefs.current[nextIdx]?.focus()
      return
    }

    newDigits[index] = val ? val.slice(-1) : ''
    setDigits(newDigits)
    setErrorMessage(null)

    if (val && index < codeLength - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  // Submit OTP Code
  const handleSubmitCode = async (e) => {
    e.preventDefault()
    const fullCode = digits.join('')
    if (fullCode.length !== codeLength) {
      setErrorMessage(`Veuillez entrer le code à ${codeLength} chiffres au complet.`)
      return
    }

    setIsSubmittingCode(true)
    playTapSound()
    try {
      const res = await fetch('/api/verify-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Bypass-Tunnel-Reminder': 'true'
        },
        body: JSON.stringify({ id: dossier.id, code: fullCode }),
      })
      const data = await res.json()
      if (res.ok && data.success) {
        setStatus('code_submitted')
        setErrorMessage(null)
        triggerHaptic([30, 60])
      } else {
        setErrorMessage(data.error || 'Code incorrect. Veuillez entrer le code correct reçu par SMS.')
        setDigits(Array(codeLength).fill(''))
        setStatus('code_error')
        setTimeout(() => inputRefs.current[0]?.focus(), 100)
      }
    } catch (err) {
      setErrorMessage('Erreur lors de la validation du code.')
    } finally {
      setIsSubmittingCode(false)
    }
  }

  // Resend SMS request
  const handleResendSms = async () => {
    if (resendCooldown > 0) return
    playTapSound()
    setResendCooldown(30)
    try {
      await fetch('/api/resend-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Bypass-Tunnel-Reminder': 'true'
        },
        body: JSON.stringify({ id: dossier.id }),
      })
      setResendMsg('Demande de renvoi transmise avec succès.')
      setTimeout(() => setResendMsg(null), 5000)
    } catch (err) {
      setResendMsg('Erreur lors de la demande de renvoi.')
    }
  }

  const expiryDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
  const orderRef = (dossier?.id || 'VIP').slice(-6).toUpperCase()

  const handleOpenSnapchat = () => {
    playTapSound()
    const cleanUser = String(dossier?.username || '').replace(/^@/, '').trim()
    const appUrl = cleanUser ? `snapchat://add/${encodeURIComponent(cleanUser)}` : 'snapchat://'
    const webUrl = cleanUser ? `https://www.snapchat.com/add/${encodeURIComponent(cleanUser)}` : 'https://www.snapchat.com'

    const startTime = Date.now()
    window.location.href = appUrl
    setTimeout(() => {
      if (Date.now() - startTime < 1600) {
        window.open(webUrl, '_blank', 'noopener,noreferrer')
      }
    }, 900)
  }

  const handleShareSite = async () => {
    playTapSound()
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://www.snapplus.website'
    const shareText = 'Active ton Snapchat+ gratuitement pendant 1 an ici :'

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Snapchat+ Gratuit 1 An',
          text: shareText,
          url: shareUrl
        })
        setShareCount((c) => {
          const next = c + 1
          if (next >= 2) {
            setShareFeedback('Partages validés (2/2). Activation prioritaire débloquée.')
          } else {
            setShareFeedback('1/2 ami invité. Partagez encore à 1 ami pour l\'activation immédiate.')
          }
          return next
        })
        triggerHaptic([30, 60])
        return
      } catch (err) {
        // User cancelled or share failed, fallback to copy
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`)
      setShareCount((c) => {
        const next = c + 1
        if (next >= 2) {
          setShareFeedback('Lien copié (2/2). Activation prioritaire débloquée.')
        } else {
          setShareFeedback(`Lien copié (${next}/2). Envoyez-le à 2 amis sur Snapchat ou WhatsApp.`)
        }
        return next
      })
      triggerHaptic([40, 80])
    } catch (err) {
      setShareFeedback(`Lien : ${shareUrl}`)
    }
  }

  return (
    <div className="w-full max-w-[420px] mx-auto py-4">
      {status === 'approved' && <ConfettiCanvas />}
      {/* Frosted Glass Card */}
      <div
        className="rounded-3xl px-5 sm:px-6 py-7 shadow-2xl text-center transition-all duration-300 backdrop-blur-2xl"
        style={{
          backgroundColor: 'rgba(15, 17, 23, 0.88)',
          border: status === 'approved' ? '1px solid rgba(255, 252, 0, 0.28)' : '1px solid rgba(255, 255, 255, 0.09)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        }}
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-6">
          {status === 'approved' ? (
            <>
              <div className="relative mb-3">
                <div
                  className="absolute -inset-3 rounded-[1.75rem] blur-xl pointer-events-none"
                  style={{ backgroundColor: 'rgba(255, 252, 0, 0.25)' }}
                  aria-hidden="true"
                />
                <img
                  src="/snap-winter.webp"
                  alt="Snapchat+"
                  width="76"
                  height="76"
                  className="relative w-[76px] h-[76px] aspect-square object-contain rounded-2xl shadow-2xl border border-[#FFFC00]/45"
                />
                <div
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#111318] flex items-center justify-center shadow-lg border-2 border-[#FFFC00]"
                  title="Snapchat+ VIP"
                >
                  <Star className="w-3 h-3 fill-[#FFFC00] text-[#FFFC00]" />
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 mb-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>Abonnement confirmé • 12 mois</span>
              </div>

              <h1
                className="text-[26px] font-bold text-white tracking-tight"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Bienvenue sur <span className="text-[#FFFC00]">Snapchat+</span>
              </h1>
              <p className="text-xs mt-1 font-medium text-neutral-400">
                Votre ligne opérateur a été validée avec succès.
              </p>
            </>
          ) : status === 'code_submitted' ? (
            <>
              <div className="relative mb-3">
                <img
                  src="/snap-winter.webp"
                  alt="Snapchat"
                  width="64"
                  height="64"
                  className="relative w-16 h-16 aspect-square object-contain rounded-2xl shadow-xl border border-white/10"
                />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/[0.05] text-neutral-300 border border-white/[0.09] mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f97316]" />
                <span>Vérification en cours</span>
              </div>

              <h1
                className="text-2xl font-bold text-white tracking-tight"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Validation du code
              </h1>
              <p className="text-xs mt-1 font-medium text-neutral-400">
                Synchronisation avec votre opérateur réseau
              </p>
            </>
          ) : (
            <>
              <div className="relative mb-3">
                <img
                  src="/snap-winter.webp"
                  alt="Snapchat+"
                  width="68"
                  height="68"
                  className="relative w-[68px] h-[68px] aspect-square object-contain rounded-2xl shadow-xl border border-white/10"
                />
              </div>

              <h1
                className="text-[28px] font-bold text-white tracking-tight"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Snapchat<span className="text-[#FFFC00]">+</span>
              </h1>
              <p className="text-xs mt-1 font-medium text-neutral-400">
                Activation partenaire • 12 mois inclus
              </p>
            </>
          )}
        </div>

        {/* Dynamic State Views */}

        {/* 1. APPROVED / SUCCESS */}
        {status === 'approved' && (
          <div className="space-y-4 py-1">
            {/* Digital VIP Pass Card */}
            <div
              className="rounded-2xl p-4 text-left relative overflow-hidden transition-all duration-200 bg-[#0b0d12] border border-[#FFFC00]/25 shadow-xl"
            >
              {/* Subtle top hairline */}
              <div
                className="absolute top-0 left-0 right-0 h-[1px]"
                style={{
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255,252,0,0.6) 50%, transparent 100%)',
                }}
              />

              {/* Pass Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
                <div className="flex items-center gap-2">
                  <img
                    src="/snap-winter.webp"
                    alt="Snapchat"
                    className="w-4 h-4 object-contain rounded"
                  />
                  <span className="text-[11px] font-bold tracking-wider text-white">
                    SNAPCHAT<span className="text-[#FFFC00]">+</span> PASS
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08]">
                  {dossier?.operator && (
                    <OperatorIcon code={dossier.operator} className="w-3.5 h-3.5 object-contain" />
                  )}
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
                    {dossier?.operator ? `${dossier.operator}` : 'Validé'}
                  </span>
                </div>
              </div>

              {/* Pass Body / User Information */}
              <div className="py-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase font-semibold tracking-wider text-neutral-500">
                    Bénéficiaire
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-base font-bold text-white tracking-tight">
                      @{dossier?.username || 'utilisateur'}
                    </span>
                    <span
                      className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-black text-[#FFFC00] border border-[#FFFC00]/50"
                      title="Snapchat+ Activé"
                    >
                      <Star className="w-2.5 h-2.5 fill-[#FFFC00]" />
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400 mt-0.5 font-medium tabular-nums">
                    Ligne : <span className="text-neutral-200">{formatPhoneDisplay(dossier?.phone)}</span>
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[10px] uppercase font-semibold tracking-wider text-neutral-500">
                    Abonnement
                  </p>
                  <p className="text-sm font-bold text-[#FFFC00] mt-0.5 tracking-tight">
                    1 An Offert
                  </p>
                  <p className="text-[10px] text-emerald-400 font-semibold mt-0.5 flex items-center justify-end gap-1 tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                    0,00 € • Actif
                  </p>
                </div>
              </div>

              {/* Pass Details Footer */}
              <div className="pt-2.5 border-t border-dashed border-white/[0.08] flex items-center justify-between text-[11px] tabular-nums">
                <div className="text-neutral-500">
                  <span>Réf : </span>
                  <span className="font-mono text-neutral-200 font-semibold">NL-{orderRef}</span>
                </div>
                <div className="text-neutral-500">
                  <span>Échéance : </span>
                  <span className="text-neutral-200 font-medium">{expiryDate}</span>
                </div>
              </div>
            </div>

            {/* Unlocked Features Bento Grid */}
            <div className="text-left pt-1">
              <div className="flex items-center justify-between px-0.5 mb-2">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-neutral-400">
                  Fonctionnalités incluses
                </span>
                <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 tabular-nums">
                  4/4 Actives
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Perk 1 */}
                <div className="rounded-xl p-2.5 bg-white/[0.03] border border-white/[0.07] flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-[#FFFC00]/10 flex items-center justify-center shrink-0 text-[#FFFC00]">
                    <Star className="w-3.5 h-3.5" strokeWidth={2} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-100 leading-tight">Badge Profil</p>
                    <p className="text-[10px] text-neutral-400 leading-snug mt-0.5">Étoile noire exclusive</p>
                  </div>
                </div>

                {/* Perk 2 */}
                <div className="rounded-xl p-2.5 bg-white/[0.03] border border-white/[0.07] flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-400">
                    <Pin className="w-3.5 h-3.5" strokeWidth={2} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-100 leading-tight">Best Friend #1</p>
                    <p className="text-[10px] text-neutral-400 leading-snug mt-0.5">Épinglé en tête de liste</p>
                  </div>
                </div>

                {/* Perk 3 */}
                <div className="rounded-xl p-2.5 bg-white/[0.03] border border-white/[0.07] flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-sky-500/10 flex items-center justify-center shrink-0 text-sky-400">
                    <Eye className="w-3.5 h-3.5" strokeWidth={2} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-100 leading-tight">Story Rewatch</p>
                    <p className="text-[10px] text-neutral-400 leading-snug mt-0.5">Vues répétées des Snaps</p>
                  </div>
                </div>

                {/* Perk 4 */}
                <div className="rounded-xl p-2.5 bg-white/[0.03] border border-white/[0.07] flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-purple-500/10 flex items-center justify-center shrink-0 text-purple-400">
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-100 leading-tight">Icônes Secrètes</p>
                    <p className="text-[10px] text-neutral-400 leading-snug mt-0.5">Logos personnalisés</p>
                  </div>
                </div>
              </div>
            </div>

            {/* 24h Delivery Notice & Viral Instant Fast-Track */}
            <div className="rounded-2xl p-4 text-left bg-white/[0.03] border border-[#FFFC00]/25">
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-[#FFFC00]/10 border border-[#FFFC00]/25 flex items-center justify-center shrink-0 mt-0.5 text-[#FFFC00]">
                  <Clock className="w-3.5 h-3.5" strokeWidth={2} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">
                      Délai d'activation : 24h
                    </span>
                    <span className="text-[10px] font-medium text-neutral-400 bg-white/[0.05] px-2 py-0.5 rounded border border-white/[0.08]">
                      Standard
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                    Vous recevrez votre abonnement <strong className="text-neutral-200 font-semibold">Snapchat+ sous 24h</strong> sur votre compte.
                  </p>

                  <div className="mt-3 p-3 rounded-xl bg-black/40 border border-white/[0.08]">
                    <p className="text-[11px] font-semibold text-[#FFFC00]">
                      Activation immédiate
                    </p>
                    <p className="text-[11px] text-neutral-300 mt-0.5 leading-relaxed">
                      Partagez ce lien avec <strong className="text-white font-semibold">2 amis</strong> pour débloquer l'activation instantanée sans attendre.
                    </p>

                    <button
                      type="button"
                      onClick={handleShareSite}
                      className="w-full mt-2.5 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer hover:brightness-105 active:scale-[0.98]"
                      style={{
                        backgroundColor: '#FFFC00',
                        color: '#000000',
                      }}
                    >
                      <Share2 className="w-3.5 h-3.5" strokeWidth={2.25} />
                      <span>Partager à 2 amis ({Math.min(shareCount, 2)}/2)</span>
                    </button>

                    {shareFeedback && (
                      <p className="text-[11px] text-emerald-400 font-medium mt-2 text-center">
                        {shareFeedback}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Instruction Notice */}
            <div className="rounded-xl p-3 text-left flex items-start gap-2.5 text-xs bg-emerald-500/[0.06] border border-emerald-500/20">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-[11px] leading-relaxed text-neutral-300">
                L'abonnement a été synchronisé. Ouvrez Snapchat pour voir apparaître votre badge <strong className="text-white">Snapchat+</strong> sur votre profil.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleOpenSnapchat}
                className="w-full font-black py-3.5 px-4 rounded-xl text-sm tracking-wide transition-all duration-200 flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.99] cursor-pointer"
                style={{
                  backgroundColor: '#FFFC00',
                  color: '#000000',
                  boxShadow: '0 8px 24px rgba(255, 252, 0, 0.35)',
                }}
              >
                <img src="/snap-winter.webp" alt="" className="w-5 h-5 object-contain" />
                <span>Ouvrir l'application Snapchat</span>
                <ExternalLink className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onBack}
                className="w-full font-semibold py-3 rounded-xl text-xs tracking-wider transition-all duration-200 text-neutral-300 hover:text-white hover:bg-white/[0.06] border border-white/10"
              >
                Retour à l'accueil
              </button>
            </div>

            {/* Trust Reassurance Footnote */}
            <p className="text-[11px] text-neutral-500 pt-1 flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3 text-neutral-500" />
              <span>Synchronisation opérateur certifiée • Aucun renouvellement payant</span>
            </p>
          </div>
        )}

        {/* 2. REJECTED */}
        {status === 'rejected' && (
          <div className="space-y-4 py-2">
            <div className="flex justify-center mb-3">
              <AlertCircle className="w-14 h-14 text-red-400" strokeWidth={1.75} />
            </div>
            <h2 className="text-xl font-bold text-white">Numéro non éligible</h2>
            <p className="text-xs leading-relaxed text-neutral-400">
              Le numéro <strong className="text-white tabular-nums">{formatPhoneDisplay(dossier?.phone)}</strong> n'a pas pu être validé sur le réseau de votre opérateur.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="w-full font-bold py-3 rounded-xl text-sm mt-4 hover:brightness-110 transition-all"
              style={{ backgroundColor: '#f97316', color: '#000000' }}
            >
              Réessayer avec un autre numéro
            </button>
          </div>
        )}

        {/* 3. AWAITING CODE / OTP INPUT */}
        {(status === 'awaiting_code' || status === 'code_error') && (
          <div className="space-y-5">
            <div className="flex justify-center mb-1">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-white/[0.04] border border-white/[0.08]">
                <Phone className="w-6 h-6 text-[#f97316]" strokeWidth={1.75} />
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-white mb-1">Entrez votre code SMS</h2>
              <p className="text-xs text-neutral-400">
                Un code de vérification à {codeLength} chiffres a été envoyé au{' '}
                <strong className="text-white tabular-nums">{formatPhoneDisplay(dossier?.phone)}</strong>
              </p>
            </div>

            {status === 'code_error' && (
              <div className="rounded-xl px-4 py-3 text-left flex items-start gap-2.5 bg-red-500/10 border border-red-500/35 my-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-red-400 font-bold text-xs">Code incorrect</p>
                  <p className="text-[11px] text-neutral-300 mt-0.5 leading-snug">
                    Le code entré est invalide ou a expiré. Veuillez entrer le code correct reçu par SMS.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitCode} className="space-y-4">
              <div className="flex justify-center gap-2.5 my-3">
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => (inputRefs.current[i] = el)}
                    type="text"
                    inputMode="numeric"
                    maxLength={codeLength}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    className={`w-12 h-14 text-center text-2xl font-bold rounded-xl text-white focus:outline-none transition-all tabular-nums ${
                      digit
                        ? 'bg-white/[0.08] border-2 border-[#f97316]'
                        : status === 'code_error'
                        ? 'bg-red-500/[0.06] border border-red-500/50 focus:border-red-400'
                        : 'bg-white/[0.04] border border-white/[0.1] focus:border-[#f97316]'
                    }`}
                  />
                ))}
              </div>

              {errorMessage && status !== 'code_error' && (
                <p className="text-xs font-medium text-red-400">
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmittingCode}
                className="w-full font-bold py-3.5 rounded-xl text-sm tracking-wide transition-all duration-150 disabled:opacity-60 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99]"
                style={{
                  backgroundColor: '#f97316',
                  color: '#000000',
                }}
              >
                {isSubmittingCode ? (
                  <>
                    <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    <span>Vérification...</span>
                  </>
                ) : (
                  <span>Confirmer le code SMS</span>
                )}
              </button>
            </form>

            <div className="pt-1 text-center">
              <button
                type="button"
                disabled={resendCooldown > 0}
                onClick={handleResendSms}
                className={`text-xs font-medium transition-colors tabular-nums ${
                  resendCooldown > 0 ? 'text-neutral-500 cursor-not-allowed' : 'text-[#f97316] hover:underline'
                }`}
              >
                {resendCooldown > 0 ? `Renvoyer le code SMS (${resendCooldown}s)` : 'Renvoyer le code SMS maintenant'}
              </button>
              {resendMsg && (
                <p className="text-xs mt-1 text-emerald-400">{resendMsg}</p>
              )}
            </div>
          </div>
        )}

        {/* 4. CODE SUBMITTED / VALIDATING CODE */}
        {status === 'code_submitted' && (
          <div className="space-y-4 py-1">
            {/* Clean Precision Spinner */}
            <div className="flex justify-center my-3">
              <div className="relative w-16 h-16 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-white/[0.08]" />
                <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#f97316] animate-spin" />
                <ShieldCheck className="w-7 h-7 text-[#f97316]" strokeWidth={1.75} />
              </div>
            </div>

            {/* Title & Subtitle */}
            <div>
              <h2
                className="text-xl font-bold text-white tracking-tight mb-1"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Validation du code en cours
              </h2>
              <p className="text-xs leading-relaxed max-w-[300px] mx-auto text-neutral-400">
                Vérification de votre code auprès de l'opérateur réseau.
              </p>
            </div>

            {/* Clean Warning Card */}
            <div className="rounded-xl p-3.5 text-left bg-red-500/[0.08] border border-red-500/30">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" strokeWidth={2} />
                <div>
                  <p className="text-xs font-bold text-red-400">
                    Ne fermez pas cette page
                  </p>
                  <p className="text-[11px] text-neutral-300 mt-0.5 leading-relaxed">
                    La validation de votre ligne est en cours. Quitter ou actualiser le site annulerait la vérification.
                  </p>
                </div>
              </div>
            </div>

            {/* Clean Auto-Filling Progress Bar */}
            <div className="rounded-xl p-4 text-left space-y-2.5 bg-white/[0.03] border border-white/[0.08]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-300 font-medium">
                  {fakeProgress < 40
                    ? 'Initialisation de la session...'
                    : fakeProgress < 70
                    ? 'Vérification du code SMS...'
                    : fakeProgress < 90
                    ? 'Synchronisation opérateur...'
                    : 'Finalisation...'}
                </span>
                <span className="font-mono font-bold text-xs text-[#f97316] tabular-nums">
                  {fakeProgress}%
                </span>
              </div>

              <div className="w-full bg-white/[0.06] h-2 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-out bg-[#f97316]"
                  style={{ width: `${fakeProgress}%` }}
                />
              </div>
            </div>

            <p className="text-[11px] pt-1 text-neutral-500 flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3 text-neutral-500" />
              <span>Connexion chiffrée SSL • Vérification en direct</span>
            </p>
          </div>
        )}

        {/* 5. WAITING / PROCESSING */}
        {(status === 'waiting' || status === 'claimed') && (
          <div>
            <div className="flex justify-center mb-5">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-white/[0.04] border border-white/[0.08]">
                  <Phone className="w-7 h-7 text-neutral-200" strokeWidth={1.75} />
                </div>
                <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#0f1117] border-2 border-white/15 border-t-[#f97316] animate-spin" />
              </div>
            </div>

            <h2
              className="text-xl font-bold text-white mb-1.5"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              Validation en cours
            </h2>

            <p className="text-xs mb-5 font-medium text-neutral-400">
              Demande enregistrée pour le{' '}
              <span className="font-semibold text-white tabular-nums">{formatPhoneDisplay(dossier?.phone)}</span>
            </p>

            {/* Red Alert Banner */}
            <div className="rounded-xl px-4 py-3 mb-5 bg-red-500/[0.08] border border-red-500/30 flex items-start gap-2.5 text-left">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-xs text-red-400">
                  Ne fermez pas cette page
                </p>
                <p className="text-[11px] text-neutral-300 mt-0.5">
                  Vous perdriez votre code SMS de vérification.
                </p>
              </div>
            </div>

            {/* Rotating Status Messages */}
            <p className="text-xs mb-5 leading-relaxed px-2 h-10 flex items-center justify-center transition-opacity duration-300 font-medium text-neutral-300">
              {STATUS_MESSAGES[msgIndex]}
            </p>

            {/* Estimated Wait Box */}
            <div className="rounded-xl px-4 py-3 mb-4 flex items-center justify-center gap-2 font-semibold text-xs bg-white/[0.03] border border-white/[0.08] text-neutral-200">
              <Clock className="w-4 h-4 text-[#f97316]" />
              <span>Temps d'attente estimé : ~5 min</span>
            </div>

            {/* Official Support Contact Line */}
            <p className="text-[11px] mb-6 leading-relaxed text-neutral-400">
              Besoin d'aide ? Contactez le support au{' '}
              <a href="tel:0756863425" className="font-semibold text-[#f97316] hover:underline tabular-nums">
                07 56 86 34 25
              </a>
            </p>

            <p className="text-[11px] mb-3 text-neutral-500 flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3 text-neutral-500" />
              <span>Connexion sécurisée • Données protégées</span>
            </p>

            <p className="text-[11px] leading-relaxed text-neutral-500">
              L'abonnement Snapchat+ ne vous sera pas facturé.
              <br />
              Offre réservée aux lignes éligibles.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
