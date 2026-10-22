import { useState } from 'react'

export default function TrackView({ onBack }) {
  const [trackPhone, setTrackPhone] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setResult(null)

    const clean = trackPhone.replace(/\D/g, '')
    if (!clean) {
      setError('Veuillez entrer un numéro de téléphone valide.')
      return
    }

    setIsLoading(true)
    try {
      const res = await fetch(`/api/status?phone=${encodeURIComponent(clean)}`)
      const data = await res.json()

      if (res.ok) {
        setResult(data)
      } else {
        setError(data.error || 'Dossier introuvable.')
      }
    } catch (err) {
      setError('Erreur de connexion au serveur backend.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="card card-panel">
      <button type="button" className="panel-back" onClick={onBack}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" /></svg>
        Retour
      </button>
      <h2 className="panel-title">Suivre ma demande</h2>
      <p className="panel-sub">Entrez votre numéro de téléphone pour vérifier son statut</p>

      <form className="track-form" noValidate onSubmit={handleSubmit}>
        <input
          type="tel"
          value={trackPhone}
          onChange={e => setTrackPhone(e.target.value)}
          placeholder="06 12 34 56 78"
          inputMode="numeric"
          autoComplete="tel"
        />
        {error && <p className="field-error" style={{ color: '#ef4444', textAlign: 'center' }}>{error}</p>}
        {result && (
          <div className="track-result" style={{
            background: 'rgba(255, 252, 0, 0.08)',
            border: '1px solid rgba(255, 252, 0, 0.25)',
            borderRadius: '12px',
            padding: '1rem',
            textAlign: 'center',
            color: '#fff'
          }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#a1a1aa' }}>Statut de la demande :</p>
            <p style={{ margin: '0.25rem 0 0', fontWeight: 'bold', color: '#FFFC00' }}>
              {result.status === 'received' ? 'Dossier reçu et enregistré ✓' : result.status}
            </p>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.75rem', color: '#71717a' }}>
              Enregistré le : {new Date(result.createdAt).toLocaleString('fr-FR')}
            </p>
          </div>
        )}
        <button type="submit" className="cta" disabled={isLoading}>
          {isLoading ? 'Recherche...' : 'Vérifier le statut'}
        </button>
      </form>
    </div>
  )
}
