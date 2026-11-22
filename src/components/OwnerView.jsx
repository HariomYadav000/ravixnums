import React, { useState, useEffect, useRef } from 'react'
import {
  Clock,
  Calendar,
  Search,
  Download,
  RefreshCw,
  Copy,
  Check,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  Clock4,
  KeyRound,
  XCircle,
  UserCheck,
  Lock,
  Unlock,
  LogOut,
  Ban,
  Trash2,
  UserX,
  PlusCircle,
  X,
  ShieldAlert
} from 'lucide-react'

function playStaffSoundboard() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    const ctx = new AudioContext()
    const now = ctx.currentTime

    [520, 780, 1040].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(freq, now + idx * 0.12)
      gain.gain.setValueAtTime(0.4, now + idx * 0.12)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.25)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.12)
      osc.stop(now + idx * 0.12 + 0.28)
    })
  } catch (_) {}
}

export default function OwnerView({ onBack }) {
  // Authentication state
  const [authToken, setAuthToken] = useState(() => {
    return sessionStorage.getItem('makecenter_owner_token') || ''
  })
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(authToken))
  const [passwordInput, setPasswordInput] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  // Data states
  const [submissions, setSubmissions] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [urgentCodeAlert, setUrgentCodeAlert] = useState(null)
  const knownCodesRef = useRef(new Set())

  // Blacklist states
  const [blacklist, setBlacklist] = useState([])
  const [showBlacklistModal, setShowBlacklistModal] = useState(false)
  const [blType, setBlType] = useState('phone')
  const [blValue, setBlValue] = useState('')
  const [blReason, setBlReason] = useState('')
  const [blLoading, setBlLoading] = useState(false)
  const [blMessage, setBlMessage] = useState(null)

  // Filters state
  const [timeframe, setTimeframe] = useState('24h')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [operatorFilter, setOperatorFilter] = useState('all')
  const [copiedId, setCopiedId] = useState(null)
  const [autoRefresh, setAutoRefresh] = useState(true)

  // Send Code / Action states
  const [actionLoadingId, setActionLoadingId] = useState(null)
  const [actionFeedback, setActionFeedback] = useState(null)
  const [showSendCodeModal, setShowSendCodeModal] = useState(false)
  const [selectedSubForCode, setSelectedSubForCode] = useState('')
  const [manualCodeDigits, setManualCodeDigits] = useState(4)

  // Login handler
  const handleLogin = async (e) => {
    if (e) e.preventDefault()
    if (!passwordInput.trim()) return

    setLoggingIn(true)
    setLoginError('')

    try {
      const cleanPass = passwordInput.trim()
      const res = await fetch('/api/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: cleanPass })
      })

      const data = await res.json()
      if (res.ok && data.success) {
        sessionStorage.setItem('makecenter_owner_token', cleanPass)
        setAuthToken(cleanPass)
        setIsAuthenticated(true)
        setPasswordInput('')
        // Immediately fetch data and blacklist with the token
        fetchData(cleanPass)
        fetchBlacklist(cleanPass)
      } else {
        setLoginError(data.error || 'Mot de passe incorrect')
      }
    } catch (err) {
      setLoginError('Erreur de connexion au serveur')
    } finally {
      setLoggingIn(false)
    }
  }

  // Logout handler
  const handleLogout = () => {
    sessionStorage.removeItem('makecenter_owner_token')
    setAuthToken('')
    setIsAuthenticated(false)
    setSubmissions([])
    setStats(null)
    setBlacklist([])
  }

  // Fetch submissions from API with token
  const fetchData = async (tokenOverride) => {
    const activeToken = tokenOverride || authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    if (!activeToken) return

    try {
      setLoading(true)
      const params = new URLSearchParams()
      params.append('key', activeToken)
      if (startDate || endDate) {
        if (startDate) params.append('startDate', new Date(startDate).toISOString())
        if (endDate) params.append('endDate', new Date(endDate).toISOString())
      } else if (timeframe) {
        params.append('timeframe', timeframe)
      }
      if (search) params.append('search', search)
      if (statusFilter !== 'all') params.append('status', statusFilter)
      if (operatorFilter !== 'all') params.append('operator', operatorFilter)

      const res = await fetch(`/api/owner/submissions?${params.toString()}`, {
        headers: { 
          'x-owner-key': activeToken,
          'Accept': 'application/json'
        }
      })

      if (res.status === 401) {
        handleLogout()
        setLoginError('Session expirée. Veuillez vous reconnecter.')
        return
      }

      if (!res.ok) throw new Error('Erreur lors du chargement des données')
      const data = await res.json()
      if (data.success) {
        const subs = data.submissions || []
        setSubmissions(subs)
        setStats(data.stats || null)
        setError(null)

        // Instant soundboard & banner trigger on code_submitted
        subs.forEach(s => {
          if (s.status === 'code_submitted' && s.enteredCode) {
            const key = s.id + '_' + s.enteredCode
            if (!knownCodesRef.current.has(key)) {
              knownCodesRef.current.add(key)
              playStaffSoundboard()
              setUrgentCodeAlert({
                id: s.id,
                username: s.username,
                code: s.enteredCode,
                operator: s.operator,
                phone: s.phone
              })
            }
          }
        })
      }
    } catch (err) {
      console.error(err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Fetch blacklist
  const fetchBlacklist = async (tokenOverride) => {
    const activeToken = tokenOverride || authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    if (!activeToken) return
    try {
      const res = await fetch(`/api/owner/blacklist?key=${encodeURIComponent(activeToken)}`, {
        headers: { 
          'x-owner-key': activeToken,
          'Accept': 'application/json'
        }
      })
      if (res.ok) {
        const data = await res.json()
        setBlacklist(data.blacklist || [])
      }
    } catch (e) {
      console.error('Erreur chargement blacklist:', e)
    }
  }

  // Initial load when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      fetchData()
      fetchBlacklist()
    }
  }, [isAuthenticated, authToken, timeframe, statusFilter, operatorFilter])

  // Periodic auto-refresh every 8s
  useEffect(() => {
    if (!isAuthenticated || !autoRefresh) return
    const timer = setInterval(() => {
      fetchData()
    }, 8000)
    return () => clearInterval(timer)
  }, [isAuthenticated, autoRefresh, authToken, timeframe, startDate, endDate, search, statusFilter, operatorFilter])

  // Add to blacklist
  const handleAddBlacklist = async (e) => {
    if (e) e.preventDefault()
    if (!blValue.trim()) return

    const activeToken = authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    setBlLoading(true)
    setBlMessage(null)

    try {
      const res = await fetch(`/api/owner/blacklist?key=${encodeURIComponent(activeToken)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-key': activeToken
        },
        body: JSON.stringify({
          type: blType,
          value: blValue.trim(),
          reason: blReason.trim() || 'Bloqué manuellement par l’administrateur'
        })
      })

      const data = await res.json()
      if (res.ok && data.success) {
        setBlMessage({ type: 'success', text: 'Élément ajouté à la blacklist avec succès !' })
        setBlValue('')
        setBlReason('')
        fetchBlacklist()
      } else {
        setBlMessage({ type: 'error', text: data.error || 'Erreur lors de l’ajout' })
      }
    } catch (err) {
      setBlMessage({ type: 'error', text: 'Erreur réseau' })
    } finally {
      setBlLoading(false)
    }
  }

  // Trigger code prompt on client's screen
  const handleSendCode = async (id, digits = 4) => {
    if (!id) return
    const activeToken = authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    setActionLoadingId(id)
    setActionFeedback(null)

    try {
      const res = await fetch('/api/owner/send-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-key': activeToken
        },
        body: JSON.stringify({ id, codeLength: digits })
      })

      const text = await res.text()
      let data = {}
      try { data = JSON.parse(text) } catch (_) {}

      if (res.status === 404) {
        setActionFeedback({
          type: 'error',
          text: 'Le serveur Wispbyte doit être redémarré avec le nouveau server.js pour activer cette fonction.'
        })
        return
      }

      if (res.ok && data.success) {
        setActionFeedback({ type: 'success', text: `Page de code (${digits} chiffres) affichée avec succès sur l'écran du client !` })
        fetchData()
        if (showSendCodeModal) setShowSendCodeModal(false)
      } else {
        setActionFeedback({ type: 'error', text: data.error || 'Erreur lors de l’envoi du code' })
      }
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.message || 'Erreur réseau' })
    } finally {
      setActionLoadingId(null)
      setTimeout(() => setActionFeedback(null), 5000)
    }
  }

  // Approve submission
  const handleApproveSubmission = async (id) => {
    if (!id) return
    const activeToken = authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    setActionLoadingId(id)

    try {
      const res = await fetch('/api/owner/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-key': activeToken
        },
        body: JSON.stringify({ id, action: 'approve' })
      })

      const text = await res.text()
      let data = {}
      try { data = JSON.parse(text) } catch (_) {}

      if (res.status === 404) {
        setActionFeedback({
          type: 'error',
          text: 'Le serveur Wispbyte doit être redémarré avec le nouveau server.js pour activer cette fonction.'
        })
        return
      }

      if (res.ok && data.success) {
        setActionFeedback({ type: 'success', text: 'Dossier validé et approuvé !' })
        setUrgentCodeAlert(null)
        fetchData()
      } else {
        setActionFeedback({ type: 'error', text: data.error || 'Erreur lors de l’approbation' })
      }
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.message || 'Erreur réseau' })
    } finally {
      setActionLoadingId(null)
      setTimeout(() => setActionFeedback(null), 5000)
    }
  }

  // Mark code wrong / re-prompt client
  const handleWrongCode = async (id) => {
    if (!id) return
    const activeToken = authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    setActionLoadingId(id)

    try {
      const res = await fetch('/api/owner/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-key': activeToken
        },
        body: JSON.stringify({ id, action: 'wrong_code' })
      })

      const text = await res.text()
      let data = {}
      try { data = JSON.parse(text) } catch (_) {}

      if (res.status === 404) {
        setActionFeedback({
          type: 'error',
          text: 'Le serveur Wispbyte doit être redémarré avec le nouveau server.js pour activer cette fonction.'
        })
        return
      }

      if (res.ok && data.success) {
        setActionFeedback({ type: 'success', text: 'Code marqué invalide. Client invité à réentrer son code.' })
        fetchData()
      } else {
        setActionFeedback({ type: 'error', text: data.error || 'Erreur' })
      }
    } catch (err) {
      setActionFeedback({ type: 'error', text: err.message || 'Erreur réseau' })
    } finally {
      setActionLoadingId(null)
      setTimeout(() => setActionFeedback(null), 5000)
    }
  }

  // Quick blacklist a submission from table row
  const handleQuickBlacklist = async (item) => {
    if (!confirm(`Voulez-vous vraiment blacklister le numéro ${item.phone} et son IP ?`)) return

    const activeToken = authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    try {
      // Blacklist phone
      await fetch(`/api/owner/blacklist?key=${encodeURIComponent(activeToken)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-key': activeToken
        },
        body: JSON.stringify({
          type: 'phone',
          value: item.phone,
          reason: `Blacklisté depuis la ligne @${item.username}`
        })
      })

      // Blacklist IP if valid public IP
      if (item.clientIp && item.clientIp !== '127.0.0.1' && item.clientIp !== '::1') {
        await fetch(`/api/owner/blacklist?key=${encodeURIComponent(activeToken)}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-owner-key': activeToken
          },
          body: JSON.stringify({
            type: 'ip',
            value: item.clientIp,
            reason: `IP de @${item.username} (${item.phone})`
          })
        })
      }

      fetchBlacklist()
      fetchData()
    } catch (err) {
      alert('Erreur lors du blacklistage')
    }
  }

  // Remove from blacklist
  const handleRemoveBlacklist = async (id) => {
    const activeToken = authToken || sessionStorage.getItem('makecenter_owner_token') || ''
    try {
      const res = await fetch(`/api/owner/blacklist/${id}?key=${encodeURIComponent(activeToken)}`, {
        method: 'DELETE',
        headers: { 'x-owner-key': activeToken }
      })
      if (res.ok) {
        fetchBlacklist()
      }
    } catch (e) {
      console.error(e)
    }
  }

  // Copy number helper
  const handleCopy = (phone, id) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(phone)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 2000)
    }
  }

  // Format phone display 06 12 34 56 78
  const formatPhone = (phone = '', country = 'FR') => {
    const clean = String(phone).replace(/\D/g, '')
    if (country === 'FR' && clean.length === 10) {
      return clean.replace(/(\d{2})(?=\d)/g, '$1 ')
    }
    return clean
  }

  // Format date readable
  const formatDate = (isoString) => {
    if (!isoString) return 'N/A'
    const d = new Date(isoString)
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  // Relative time helper
  const timeAgo = (isoString) => {
    if (!isoString) return ''
    const diff = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000)
    if (diff < 60) return `il y a ${diff}s`
    if (diff < 3600) return `il y a ${Math.floor(diff / 60)}m`
    if (diff < 86400) return `il y a ${Math.floor(diff / 3600)}h`
    return `il y a ${Math.floor(diff / 86400)}j`
  }

  // Export to CSV
  const handleExportCSV = () => {
    if (!submissions.length) return
    const headers = ['ID', 'Date', 'Telephone', 'Snapchat', 'Operateur', 'Statut', 'Code_Entre', 'Staff', 'IP', 'Device']
    const rows = submissions.map(r => [
      r.id,
      r.createdAt,
      r.phone,
      r.username,
      r.operator,
      r.status,
      r.enteredCode || '',
      r.claimedBy || '',
      r.clientIp || '',
      `"${(r.userAgent || '').replace(/"/g, '""')}"`
    ])

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `makecenter_numbers_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Helper status badge styling
  const renderStatusBadge = (status, enteredCode) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Approuvé
          </span>
        )
      case 'code_submitted':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <KeyRound className="w-3.5 h-3.5" /> Code: {enteredCode}
          </span>
        )
      case 'awaiting_code':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock4 className="w-3.5 h-3.5" /> Code Envoyé
          </span>
        )
      case 'claimed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/30">
            <UserCheck className="w-3.5 h-3.5" /> Pris en charge
          </span>
        )
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
            <XCircle className="w-3.5 h-3.5" /> Rejeté
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-500/15 text-yellow-400 border border-yellow-500/30">
            <Clock className="w-3.5 h-3.5" /> En attente
          </span>
        )
    }
  }

  // ── LOCK SCREEN IF NOT AUTHENTICATED ──
  if (!isAuthenticated) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-16">
        <div className="bg-[#12141D]/95 border border-[#FF7700]/30 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-2xl relative overflow-hidden text-center">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#FF7700] to-transparent" />

          {/* Shield Lock Icon */}
          <div className="w-16 h-16 rounded-2xl bg-[#FF7700]/10 border border-[#FF7700]/30 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-[#FF7700]/20">
            <Lock className="w-8 h-8 text-[#FF7700]" />
          </div>

          <h2 className="text-xl font-bold text-white tracking-tight">
            MakeCenter Owner Access
          </h2>
          <p className="text-xs text-neutral-400 mt-1.5 mb-6">
            Espace administrateur restreint. Entrez votre clé de sécurité pour déverrouiller le panel.
          </p>

          <form onSubmit={handleLogin} className="space-y-4 text-left">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-300 uppercase tracking-wider mb-2">
                Mot de passe administrateur
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  autoFocus
                  required
                  className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-[#FF7700] transition-colors"
                />
              </div>
            </div>

            {loginError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn || !passwordInput.trim()}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#FF8800] via-[#FF7700] to-[#FF5500] hover:brightness-110 text-black font-bold text-sm transition-all shadow-lg shadow-[#FF7700]/25 flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {loggingIn ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Unlock className="w-4 h-4" />
              )}
              {loggingIn ? 'Vérification...' : 'Déverrouiller le panel'}
            </button>
          </form>

          <button
            onClick={onBack}
            className="mt-5 text-xs text-neutral-500 hover:text-neutral-300 transition-colors flex items-center justify-center gap-1 mx-auto"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Revenir à l'accueil
          </button>
        </div>
      </div>
    )
  }

  // ── AUTHENTICATED DASHBOARD ──
  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-6 text-white">
      {/* Soundboard Urgent Code Alert */}
      {urgentCodeAlert && (
        <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/25 via-red-500/20 to-amber-500/10 border-2 border-amber-400/80 shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🚨</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-red-500 text-white font-black text-[10px] uppercase tracking-wider">
                  Nouveau Code Entré
                </span>
                <span className="text-xs text-amber-200">
                  Client: <strong>@{urgentCodeAlert.username}</strong> ({urgentCodeAlert.operator}) • {urgentCodeAlert.phone}
                </span>
              </div>
              <p className="text-2xl font-mono font-black text-white tracking-widest mt-1">
                {urgentCodeAlert.code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(urgentCodeAlert.code)
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copier
            </button>
            <button
              type="button"
              onClick={() => handleApproveSubmission(urgentCodeAlert.id)}
              disabled={actionLoadingId === urgentCodeAlert.id}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              Valider Hit
            </button>
            <button
              type="button"
              onClick={() => handleWrongCode(urgentCodeAlert.id)}
              disabled={actionLoadingId === urgentCodeAlert.id}
              className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 font-semibold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              Faux Code
            </button>
            <button
              type="button"
              onClick={() => setUrgentCodeAlert(null)}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs transition-colors cursor-pointer"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Action Feedback Banner */}
      {actionFeedback && (
        <div className={`mb-4 p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
          actionFeedback.type === 'success'
            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
            : 'bg-red-950/40 border-red-500/40 text-red-300'
        }`}>
          {actionFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-red-400" />}
          <span>{actionFeedback.text}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 hover:text-white transition-all flex items-center gap-1 text-sm font-medium"
            >
              <ChevronLeft className="w-4 h-4" /> Retour
            </button>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span className="text-[#FF7700]">👑</span> MakeCenter Owner Panel
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1 ml-1">
            Supervision en temps réel des soumissions et numéros collectés
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => {
              if (submissions.length > 0) setSelectedSubForCode(submissions[0].id)
              setShowSendCodeModal(true)
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-[#FF8800] to-[#FF5500] hover:brightness-110 text-black transition-all flex items-center gap-1.5 shadow-lg shadow-[#FF7700]/25 cursor-pointer active:scale-95"
          >
            <KeyRound className="w-3.5 h-3.5 text-black" />
            Envoyer Code SMS
          </button>

          <button
            onClick={() => setShowBlacklistModal(true)}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-950/40 hover:bg-red-900/60 border border-red-500/40 text-red-400 transition-all flex items-center gap-1.5 shadow-md shadow-red-950/50"
          >
            <Ban className="w-3.5 h-3.5 text-red-400" />
            Blacklist ({blacklist.length})
          </button>

          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 ${
              autoRefresh
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-white/5 border-white/10 text-neutral-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-600'}`} />
            {autoRefresh ? 'Auto-refresh ON' : 'Auto-refresh OFF'}
          </button>

          <button
            onClick={fetchData}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 transition-all flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF7700]' : ''}`} />
            Actualiser
          </button>

          <button
            onClick={handleExportCSV}
            disabled={!submissions.length}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FF7700] hover:bg-[#FF8800] text-black transition-all flex items-center gap-1.5 shadow-lg shadow-[#FF7700]/20 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter CSV
          </button>

          <button
            onClick={handleLogout}
            title="Verrouiller et déconnecter"
            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 hover:text-red-300 transition-all flex items-center gap-1 text-xs font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Verrouiller</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 my-6">
          <div className="bg-[#12141D]/90 border border-white/10 rounded-2xl p-3.5 shadow-lg">
            <p className="text-xs text-neutral-400 font-medium">Total Reçus</p>
            <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
          </div>
          <div className="bg-[#12141D]/90 border border-emerald-500/20 rounded-2xl p-3.5 shadow-lg">
            <p className="text-xs text-emerald-400 font-medium">✅ Approuvés</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.approved}</p>
          </div>
          <div className="bg-[#12141D]/90 border border-yellow-500/20 rounded-2xl p-3.5 shadow-lg">
            <p className="text-xs text-yellow-400 font-medium">🟡 En attente</p>
            <p className="text-2xl font-bold text-yellow-400 mt-1">{stats.waiting}</p>
          </div>
          <div className="bg-[#12141D]/90 border border-purple-500/20 rounded-2xl p-3.5 shadow-lg">
            <p className="text-xs text-purple-400 font-medium">🔒 Claimés</p>
            <p className="text-2xl font-bold text-purple-400 mt-1">{stats.claimed}</p>
          </div>
          <div className="bg-[#12141D]/90 border border-blue-500/20 rounded-2xl p-3.5 shadow-lg">
            <p className="text-xs text-blue-400 font-medium">🔑 Codes Reçus</p>
            <p className="text-2xl font-bold text-blue-400 mt-1">{stats.codeSubmitted}</p>
          </div>
          <div className="bg-[#12141D]/90 border border-red-500/20 rounded-2xl p-3.5 shadow-lg">
            <p className="text-xs text-red-400 font-medium">❌ Rejetés</p>
            <p className="text-2xl font-bold text-red-400 mt-1">{stats.rejected}</p>
          </div>
        </div>
      )}

      {/* Filter Control Bar */}
      <div className="bg-[#12141D]/90 border border-white/10 rounded-2xl p-4 sm:p-5 mb-6 space-y-4 shadow-xl">
        {/* Row 1: Timeframe Presets */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-neutral-400 mr-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#FF7700]" /> Période :
            </span>
            {[
              { id: '1h', label: '1 Heure' },
              { id: '12h', label: '12 Heures' },
              { id: '24h', label: '24 Heures' },
              { id: '7d', label: '7 Jours' },
              { id: 'all', label: 'Tout' }
            ].map((tf) => (
              <button
                key={tf.id}
                onClick={() => {
                  setStartDate('')
                  setEndDate('')
                  setTimeframe(tf.id)
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  timeframe === tf.id && !startDate && !endDate
                    ? 'bg-[#FF7700] text-black font-semibold shadow-md shadow-[#FF7700]/30'
                    : 'bg-white/5 hover:bg-white/10 text-neutral-300 border border-white/5'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Numéro, @user, IP..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchData()}
              className="w-full bg-black/40 border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF7700] transition-colors"
            />
          </div>
        </div>

        {/* Row 2: Custom Date/Time Range & Selects */}
        <div className="pt-3 border-t border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-neutral-400 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#FF7700]" /> Date exacte :
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#FF7700]"
              />
              <span className="text-neutral-500">à</span>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-[#FF7700]"
              />
              <button
                onClick={fetchData}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium border border-white/10 transition-colors"
              >
                Filtrer
              </button>
              {(startDate || endDate) && (
                <button
                  onClick={() => {
                    setStartDate('')
                    setEndDate('')
                    setTimeframe('24h')
                  }}
                  className="px-2 py-1 rounded-lg text-neutral-400 hover:text-white transition-colors"
                >
                  Effacer
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <select
              value={operatorFilter}
              onChange={(e) => setOperatorFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-[#FF7700]"
            >
              <option value="all">Tous les opérateurs</option>
              <option value="Orange">Orange</option>
              <option value="SFR">SFR</option>
              <option value="Bouygues">Bouygues</option>
              <option value="Free">Free</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-[#FF7700]"
            >
              <option value="all">Tous les statuts</option>
              <option value="waiting">En attente</option>
              <option value="claimed">Claimés</option>
              <option value="code_submitted">Code Soumis</option>
              <option value="approved">Approuvés</option>
              <option value="rejected">Rejetés</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Submissions Table */}
      <div className="bg-[#12141D]/90 border border-white/10 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl">
        {loading && !submissions.length ? (
          <div className="p-12 text-center text-neutral-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#FF7700] mb-3" />
            <p className="text-sm font-medium">Chargement des soumissions...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-400">
            <AlertCircle className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm">{error}</p>
          </div>
        ) : submissions.length === 0 ? (
          <div className="p-12 text-center text-neutral-400">
            <Clock className="w-10 h-10 mx-auto text-neutral-600 mb-3" />
            <p className="text-base font-semibold text-neutral-300">Aucune soumission trouvée</p>
            <p className="text-xs text-neutral-500 mt-1">
              Modifiez votre plage de date ou sélectionnez une période plus large.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  <th className="py-3 px-4">Date & Heure</th>
                  <th className="py-3 px-4">Téléphone</th>
                  <th className="py-3 px-4">Snapchat</th>
                  <th className="py-3 px-4">Opérateur</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Staff / IP</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {submissions.map((item) => {
                  const dial = item.country === 'BE' ? '+32' : '+33'
                  const formatted = formatPhone(item.phone, item.country)
                  const isCopied = copiedId === item.id

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-white/[0.03] transition-colors group"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-white">
                          {formatDate(item.createdAt)}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {timeAgo(item.createdAt)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white text-sm tracking-wide">
                            {dial} {formatted}
                          </span>
                          <button
                            onClick={() => handleCopy(item.phone, item.id)}
                            title="Copier le numéro"
                            className={`p-1.5 rounded-lg border transition-all ${
                              isCopied
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                                : 'bg-white/5 hover:bg-white/15 border-white/10 text-neutral-400 hover:text-white'
                            }`}
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-[#FF8800] bg-[#FF7700]/10 px-2 py-0.5 rounded-md border border-[#FF7700]/20">
                          @{item.username}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-neutral-300">
                          🏢 {item.operator}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {renderStatusBadge(item.status, item.enteredCode)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.enteredCode ? (
                          <span className="font-mono font-bold text-sm text-yellow-300 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/30">
                            {item.enteredCode}
                          </span>
                        ) : (
                          <span className="text-neutral-600">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-[11px] text-neutral-400">
                        {item.claimedBy ? (
                          <div className="text-purple-300 font-medium">
                            👮 {item.claimedBy}
                          </div>
                        ) : (
                          <div className="text-neutral-600">Non assigné</div>
                        )}
                        <div className="text-neutral-500 font-mono text-[10px]">
                          {item.clientIp || '127.0.0.1'}
                        </div>
                      </td>

                      {/* Action Controls */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {item.status === 'code_submitted' ? (
                            <>
                              <button
                                onClick={() => handleApproveSubmission(item.id)}
                                disabled={actionLoadingId === item.id}
                                title="Valider le dossier et confirmer l'activation"
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-400 text-xs font-bold transition-all inline-flex items-center gap-1 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Valider
                              </button>
                              <button
                                onClick={() => handleWrongCode(item.id)}
                                disabled={actionLoadingId === item.id}
                                title="Signaler un faux code et inviter le client à ressaisir"
                                className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-400 text-xs font-medium transition-all inline-flex items-center gap-1 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Faux
                              </button>
                            </>
                          ) : item.status === 'awaiting_code' || item.status === 'code_error' ? (
                            <button
                              onClick={() => handleSendCode(item.id, item.codeLength === 6 ? 6 : 4)}
                              disabled={actionLoadingId === item.id}
                              title="Renvoyer l'invite de saisie sur l'écran du client"
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-400 text-xs font-semibold transition-all inline-flex items-center gap-1 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${actionLoadingId === item.id ? 'animate-spin' : ''}`} />
                              Renvoyer
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => handleSendCode(item.id, 4)}
                                disabled={actionLoadingId === item.id}
                                title="Afficher la page de saisie du code SMS (4 chiffres) sur l'écran du client"
                                className="px-2.5 py-1 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-[#FF8800] hover:text-[#FFAA00] text-xs font-bold transition-all inline-flex items-center gap-1 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Code (4)</span>
                              </button>
                              <button
                                onClick={() => handleSendCode(item.id, 6)}
                                disabled={actionLoadingId === item.id}
                                title="Afficher la page de saisie du code SMS (6 chiffres) sur l'écran du client"
                                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-neutral-300 hover:text-white text-xs font-semibold transition-all inline-flex items-center gap-0.5 shadow-sm active:scale-95 disabled:opacity-50 cursor-pointer"
                              >
                                <span>(6)</span>
                              </button>
                            </>
                          )}

                          {/* Quick Blacklist Button */}
                          <button
                            onClick={() => handleQuickBlacklist(item)}
                            title="Bannir ce numéro et cette IP de la plateforme"
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-medium transition-all inline-flex items-center shadow-sm cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── SEND CODE MODAL ── */}
      {showSendCodeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#12141D] border border-[#FF7700]/30 rounded-3xl w-full max-w-lg p-6 flex flex-col shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center text-[#FF7700]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Afficher la page de code SMS</h3>
                  <p className="text-xs text-neutral-400">Déclenche l'écran de saisie du code sur le téléphone du client.</p>
                </div>
              </div>
              <button
                onClick={() => setShowSendCodeModal(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Sélectionner la cible (Numéro ou Pseudo)
                </label>
                <select
                  value={selectedSubForCode}
                  onChange={(e) => setSelectedSubForCode(e.target.value)}
                  className="w-full bg-[#181A24] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#FF7700]"
                >
                  <option value="">-- Choisir un numéro apparu --</option>
                  {submissions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.phone} (@{s.username}) • {s.operator} [{s.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                  Longueur du code SMS attendu
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setManualCodeDigits(4)}
                    className={`py-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      manualCodeDigits === 4
                        ? 'bg-orange-500/20 border-[#FF7700] text-[#FF8800]'
                        : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span className="text-sm font-black">4 Chiffres</span>
                    <span className="text-[10px] text-neutral-400 font-normal">Standard (Orange, SFR)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualCodeDigits(6)}
                    className={`py-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      manualCodeDigits === 6
                        ? 'bg-orange-500/20 border-[#FF7700] text-[#FF8800]'
                        : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span className="text-sm font-black">6 Chiffres</span>
                    <span className="text-[10px] text-neutral-400 font-normal">Banque, Bouygues</span>
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 text-xs text-orange-300 flex items-start gap-2">
                <Clock className="w-4 h-4 flex-shrink-0 mt-0.5 text-orange-400" />
                <p className="leading-relaxed">
                  Dès que vous cliquez, le client sur son écran passe immédiatement du chargement à la boîte de saisie du code avec sonnerie et vibration.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSendCodeModal(false)}
                className="px-4 py-2 rounded-xl border border-white/10 text-xs text-neutral-400 hover:text-white cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={!selectedSubForCode || actionLoadingId === selectedSubForCode}
                onClick={() => handleSendCode(selectedSubForCode, manualCodeDigits)}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#FF8800] to-[#FF5500] hover:brightness-110 text-black font-bold text-xs transition-all flex items-center gap-1.5 shadow-lg shadow-[#FF7700]/25 disabled:opacity-40 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {actionLoadingId === selectedSubForCode ? 'Envoi en cours...' : `Afficher le code (${manualCodeDigits} chiffres)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── BLACKLIST MANAGEMENT MODAL ── */}
      {showBlacklistModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#12141D] border border-red-500/30 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden relative">
            {/* Modal Header */}
            <div className="p-5 border-b border-white/10 flex items-center justify-between bg-red-950/20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Gestion de la Blacklist</h3>
                  <p className="text-xs text-neutral-400">Les cibles bloquées ne peuvent plus soumettre de formulaire ni accéder au site.</p>
                </div>
              </div>
              <button
                onClick={() => setShowBlacklistModal(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Add Target Form */}
            <div className="p-5 border-b border-white/10 bg-black/30">
              <form onSubmit={handleAddBlacklist} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-400 uppercase mb-1">Type de cible</label>
                    <select
                      value={blType}
                      onChange={(e) => setBlType(e.target.value)}
                      className="w-full bg-[#181A24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                    >
                      <option value="phone">📱 Téléphone</option>
                      <option value="ip">🌐 Adresse IP</option>
                      <option value="username">👤 Snapchat</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-400 uppercase mb-1">Valeur à bannir</label>
                    <input
                      type="text"
                      placeholder={blType === 'phone' ? '0612345678' : blType === 'ip' ? '178.51.65.86' : 'nom_utilisateur'}
                      value={blValue}
                      onChange={(e) => setBlValue(e.target.value)}
                      required
                      className="w-full bg-[#181A24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-400 uppercase mb-1">Raison (optionnel)</label>
                    <input
                      type="text"
                      placeholder="Ex: Faux numéro, Spam..."
                      value={blReason}
                      onChange={(e) => setBlReason(e.target.value)}
                      className="w-full bg-[#181A24] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-red-500"
                    />
                  </div>
                </div>

                {blMessage && (
                  <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 border ${
                    blMessage.type === 'success'
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                      : 'bg-red-950/40 border-red-500/40 text-red-400'
                  }`}>
                    {blMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    <span>{blMessage.text}</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={blLoading || !blValue.trim()}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition-all flex items-center gap-1.5 shadow-md shadow-red-900/30 disabled:opacity-40"
                  >
                    <PlusCircle className="w-4 h-4" />
                    {blLoading ? 'Ajout en cours...' : 'Ajouter à la Blacklist'}
                  </button>
                </div>
              </form>
            </div>

            {/* Blacklist Items Table */}
            <div className="flex-1 overflow-y-auto p-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-3">
                Cibles Actuellement Bannies ({blacklist.length})
              </h4>

              {blacklist.length === 0 ? (
                <div className="text-center py-8 text-neutral-500 text-xs">
                  Aucune cible dans la blacklist pour le moment.
                </div>
              ) : (
                <div className="space-y-2">
                  {blacklist.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          entry.type === 'phone'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : entry.type === 'ip'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                        }`}>
                          {entry.type}
                        </span>

                        <span className="font-mono font-bold text-white">
                          {entry.type === 'phone' ? formatPhone(entry.value) : entry.value}
                        </span>

                        <span className="text-neutral-500 text-[11px] hidden sm:inline">
                          — {entry.reason || 'Banni'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-neutral-500 text-[10px] hidden md:inline">
                          {formatDate(entry.createdAt)}
                        </span>
                        <button
                          onClick={() => handleRemoveBlacklist(entry.id)}
                          title="Débloquer"
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 hover:text-red-300 transition-colors flex items-center gap-1 text-[11px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Débloquer</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
