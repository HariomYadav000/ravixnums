import { useState, useEffect } from 'react'
import { Lock, Shield } from 'lucide-react'
import HomeView from './components/HomeView'
import FaqView from './components/FaqView'
import TrackView from './components/TrackView'
import WaitingView from './components/WaitingView'
import OwnerView from './components/OwnerView'
import AmbientParticles from './components/AmbientParticles'

function App() {
  const getInitialView = () => {
    if (typeof window !== 'undefined') {
      if (
        window.location.hash === '#owner' ||
        window.location.pathname === '/owner' ||
        new URLSearchParams(window.location.search).has('owner')
      ) {
        return 'owner'
      }
    }
    return 'home'
  }

  const [view, setView] = useState(getInitialView)
  const [dossier, setDossier] = useState(null)

  useEffect(() => {
        const handleHash = () => {
      if (window.location.hash === '#owner' || window.location.pathname === '/owner') {
        setView('owner')
      }
    }
    window.addEventListener('hashchange', handleHash)
    return () => window.removeEventListener('hashchange', handleHash)
  }, [])

  const handleSubmitted = (newDossier) => {
    setDossier(newDossier)
    setView('waiting')
  }

  const handleBackToHome = () => {
    if (window.location.hash === '#owner') {
      window.history.pushState(null, '', window.location.pathname)
    }
    setView('home')
  }

  return (
    <div className="page-shell">
      <AmbientParticles />
      <div className="fog-overlay" aria-hidden="true" />
      <div className="glow glow-top" aria-hidden="true" />
      <div className="glow glow-bottom" aria-hidden="true" />

      {view === 'owner' ? (
        <div className="relative z-10 w-full view-enter" key={view}>
          <OwnerView onBack={handleBackToHome} />
        </div>
      ) : (
        <div className="page-wrap view-enter" key={view}>
          {view === 'home' && (
            <HomeView
              onShowFaq={() => setView('faq')}
              onShowTrack={() => setView('track')}
              onSubmitSuccess={handleSubmitted}
            />
          )}
          {view === 'waiting' && (
            <WaitingView
              dossier={dossier}
              onBack={() => setView('home')}
            />
          )}
          {view === 'faq' && <FaqView onBack={() => setView('home')} />}
          {view === 'track' && <TrackView onBack={() => setView('home')} />}
          <div className="flex items-center justify-center gap-1.5 mt-3">
            <p className="secure-outside m-0 inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-neutral-500" />
              <span>Connexion sécurisée • Données protégées</span>
            </p>
            <button
              onClick={() => {
                window.location.hash = 'owner'
                setView('owner')
              }}
              title="Owner Panel"
              className="text-neutral-600 hover:text-[#f97316] transition-colors p-1"
            >
              <Shield className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
