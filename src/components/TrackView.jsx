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
    <div className="w-full max-w-[400px] mx-auto py-4">
      <div
        className="rounded-[28px] px-6 py-8 shadow-2xl"
        style={{
          backgroundColor: '#14110e',
          border: '1px solid rgba(255, 146, 51, 0.22)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs mb-6 font-semibold transition-colors hover:text-white"
          style={{ color: '#a89a8c' }}
        >
          <ArrowLeft className="w-4 h-4 text-[#f97316]" />
          <span>Retour</span>
        </button>

        <h2
          className="text-2xl font-bold text-white mb-2 text-center"
          style={{ fontFamily: "'Space Grotesk', sans-serif" }}
        >
          Suivre ma demande
        </h2>
        <p className="text-xs text-center mb-6" style={{ color: '#a89a8c' }}>
          Entrez vos informations pour vérifier l'état d'activation en direct
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="relative">
              <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#8c7d6f' }} />
              <input
                type="text"
                placeholder="votre_snap (optionnel)"
                value={snapchat}
                onChange={e => { setSnapchat(e.target.value.replace(/\s/g, '')); setError(null) }}
                className="w-full rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#8c7d6f] focus:outline-none text-sm"
                style={{
                  backgroundColor: '#1c1815',
                  border: '1px solid #2e241d',
                }}
              />
            </div>
          </div>

          <div>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#8c7d6f' }} />
              <input
                type="tel"
                placeholder="Numéro de téléphone"
                value={phone}
                onChange={e => { setPhone(e.target.value); setError(null) }}
                className="w-full rounded-xl pl-10 pr-4 py-3 text-white placeholder-[#8c7d6f] focus:outline-none text-sm"
                style={{
                  backgroundColor: '#1c1815',
                  border: '1px solid #2e241d',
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
                backgroundColor: result.status === 'approved' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(249, 115, 22, 0.12)',
                border: result.status === 'approved' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(249, 115, 22, 0.3)',
              }}
            >
              <div className="flex justify-center mb-1">
                {result.status === 'approved' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                ) : result.status === 'rejected' ? (
                  <XCircle className="w-6 h-6 text-red-400" />
                ) : (
                  <Clock className="w-6 h-6 text-[#f97316] animate-pulse" />
                )}
              </div>
              <p className="text-xs font-medium" style={{ color: '#a89a8c' }}>
                Statut actuel pour <strong className="text-white">@{result.username}</strong> ({result.operator}) :
              </p>
              <p className="text-sm font-bold" style={{ color: result.status === 'approved' ? '#34d399' : '#f97316' }}>
                {STATUS_LABELS[result.status] || result.status}
              </p>
              {result.createdAt && (
                <p className="text-[11px]" style={{ color: '#8c7d6f' }}>
                  Demande créée le : {new Date(result.createdAt).toLocaleString('fr-FR')}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full font-bold py-3.5 rounded-xl text-sm tracking-wide transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.99]"
            style={{
              backgroundColor: '#f97316',
              color: '#000000',
              boxShadow: '0 8px 24px rgba(249, 115, 22, 0.35)',
            }}
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                <span>Recherche...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4 text-black" />
                <span>Vérifier le statut</span>
              </>
            )}
          </button>
        </form>

        <p className="text-xs text-center mt-6" style={{ color: '#5e5246' }}>
          🔒 Connexion sécurisée • Données protégées
        </p>
      </div>
    </div>
  )
}
