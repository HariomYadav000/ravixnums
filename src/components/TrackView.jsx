import { useState } from 'react'
import { ArrowLeft, AtSign, Phone, Search, CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react'

const STATUS_LABELS = {
  waiting: 'En attente de prise en charge par un administrateur',
  claimed: 'Dossier pris en charge • Envoi du SMS en cours',
  awaiting_code: 'Code SMS envoyé • En attente de saisie',
  code_error: 'Code SMS incorrect • Veuillez réessayer',
  approved: 'Abonnement Snapchat+ 1 an validé avec succès 🎉',
  rejected: 'Demande non validée ou numéro incompatible',
}

export default function TrackView({ onBack }) {
  const [snapchat, setSnapchat] = useState('')
  const [phone, setPhone] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setResult(null)

    const clean = phone.replace(/\D/g, '')
    if (!clean && !snapchat.trim()) {
      setError('Veuillez entrer votre nom Snapchat ou votre numéro.')
      return
    }

    setIsLoading(true)
    try {
      const url = clean ? `/api/status?phone=${encodeURIComponent(clean)}` : `/api/status?username=${encodeURIComponent(snapchat.trim())}`
      const res = await fetch(url, {
        headers: { 'Bypass-Tunnel-Reminder': 'true' }
      })
      const data = await res.json()

      if (res.ok && data.found) {
        setResult(data)
      } else {
        setError(data.error || 'Aucun dossier correspondant trouvé.')
      }
    } catch (err) {
      setError('Erreur de connexion au serveur backend.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-[420px] mx-auto py-4">
      <div
        className="rounded-[28px] px-6 py-8 shadow-2xl relative overflow-hidden"
        style={{
          background: 'linear-gradient(165deg, rgba(12, 20, 36, 0.82) 0%, rgba(8, 14, 26, 0.88) 100%)',
          backdropFilter: 'blur(28px)',
          WebkitBackdropFilter: 'blur(28px)',
          border: '1px solid rgba(186, 230, 253, 0.22)',
          borderTop: '1px solid rgba(255, 255, 255, 0.3)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.85), 0 0 32px rgba(56, 189, 248, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs mb-6 font-semibold transition-colors text-slate-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#38bdf8]" />
          <span>Retour</span>
        </button>

        <h2
          className="text-2xl font-bold text-white mb-2 text-center"
          style={{ fontFamily: "'Space Grotesk', sans-serif" }}
        >
          Suivre ma demande
        </h2>
        <p className="text-xs text-center mb-6 text-slate-300">
          Entrez vos informations pour vérifier l'état d'activation en direct
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="relative">
              <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="votre_snap (optionnel)"
                value={snapchat}
                onChange={e => { setSnapchat(e.target.value.replace(/\s/g, '')); setError(null) }}
                className="w-full rounded-xl pl-10 pr-4 py-3.5 text-white placeholder-slate-400 focus:outline-none text-base"
                style={{
                  background: 'rgba(6, 12, 24, 0.60)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.4)',
                }}
              />
            </div>
          </div>

          <div>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="tel"
                placeholder="Numéro de téléphone"
                value={phone}
                onChange={e => { setPhone(e.target.value); setError(null) }}
                className="w-full rounded-xl pl-10 pr-4 py-3.5 text-white placeholder-slate-400 focus:outline-none text-base"
                style={{
                  background: 'rgba(6, 12, 24, 0.60)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.4)',
                }}
              />
            </div>
          </div>

          {error && (
            <div
              className="rounded-xl p-3 flex gap-2 items-center"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#ef4444',
              }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-xs font-medium">{error}</p>
            </div>
          )}

          {result && (
            <div
              className="rounded-xl p-4 text-center space-y-2"
              style={{
                backgroundColor: result.status === 'approved' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(56, 189, 248, 0.12)',
                border: result.status === 'approved' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(56, 189, 248, 0.3)',
              }}
            >
              <div className="flex justify-center mb-1">
                {result.status === 'approved' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                ) : result.status === 'rejected' ? (
                  <XCircle className="w-6 h-6 text-red-400" />
                ) : (
                  <Clock className="w-6 h-6 text-[#38bdf8] animate-pulse" />
                )}
              </div>
              <p className="text-xs font-medium text-slate-300">
                Statut actuel pour <strong className="text-white">@{result.username}</strong> ({result.operator}) :
              </p>
              <p className="text-sm font-bold" style={{ color: result.status === 'approved' ? '#34d399' : '#38bdf8' }}>
                {STATUS_LABELS[result.status] || result.status}
              </p>
              {result.createdAt && (
                <p className="text-[11px] text-slate-400">
                  Demande créée le : {new Date(result.createdAt).toLocaleString('fr-FR')}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full font-bold py-3.5 rounded-xl text-sm tracking-wide transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.35) 0%, rgba(14, 165, 233, 0.45) 50%, rgba(2, 132, 199, 0.35) 100%)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(186, 230, 253, 0.55)',
              borderTop: '1px solid rgba(255, 255, 255, 0.85)',
              color: '#ffffff',
              boxShadow: '0 12px 32px -4px rgba(14, 165, 233, 0.45), 0 0 24px rgba(56, 189, 248, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.45)',
              textShadow: '0 1px 3px rgba(0, 0, 0, 0.5)',
            }}
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Recherche...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4 text-white" />
                <span>Vérifier le statut</span>
              </>
            )}
          </button>
        </form>

        <p className="text-xs text-center mt-6 text-slate-400">
          🔒 Connexion sécurisée • Données protégées
        </p>
      </div>
    </div>
  )
}
