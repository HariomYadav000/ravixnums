import { useState } from 'react'
import {
  Star,
  Eye,
  TrendingUp,
  Clock,
  AlertTriangle,
  Phone,
  AtSign,
  ChevronRight,
} from 'lucide-react'

const COUNTRIES = [
  { code: 'FR', label: 'France', flag: '🇫🇷' },
  { code: 'BE', label: 'Belgique', flag: '🇧🇪' },
  { code: 'CH', label: 'Suisse', flag: '🇨🇭' },
]

const OPERATORS = [
  { id: 'sfr', label: 'SFR' },
  { id: 'bouygues', label: 'Bouygues' },
  { id: 'orange', label: 'Orange' },
]

export default function SnapPlusPage() {
  const [country, setCountry] = useState('FR')
  const [username, setUsername] = useState('')
  const [operator, setOperator] = useState('bouygues')
  const [phone, setPhone] = useState('')

  const handleContinue = () => {
    // no-op
  }

  return (
    <div className="halloween-bg flex flex-col items-center min-h-screen">
      <div className="w-full max-w-[540px] px-4 pt-16 pb-16">

        {/* Title */}
        <h1 className="text-center text-white text-[15px] font-medium mb-4">
          Activez Snapchat+ gratuitement pendant 1 an !
        </h1>

        {/* Progress bar */}
        <div className="w-full h-[3px] bg-neutral-800 rounded-full mb-7 overflow-hidden">
          <div className="h-full w-1/3 bg-gradient-to-r from-primary to-primary-hover rounded-full" />
        </div>

        {/* Feature badges — two rows, centered */}
        <div className="flex flex-col items-center gap-2 mb-7">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5 text-neutral-300 text-[13px]">
              <Star className="w-3.5 h-3.5 text-primary" />
              Badges exclusifs
            </span>
            <span className="flex items-center gap-1.5 text-neutral-300 text-[13px]">
              <Eye className="w-3.5 h-3.5 text-primary" />
              Qui a revu votre story
            </span>
          </div>
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5 text-neutral-300 text-[13px]">
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              Boost de score
            </span>
            <span className="flex items-center gap-1.5 text-neutral-300 text-[13px]">
              <Clock className="w-3.5 h-3.5 text-primary" />
              Offre limitée
            </span>
          </div>
        </div>

        {/* Warning box */}
        <div className="flex items-start gap-3 bg-orange-950/40 border border-orange-900/40 rounded-lg px-4 py-3 mb-7">
          <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <p className="text-[13px] text-orange-300/90 leading-relaxed">
            Disponible uniquement pour les numéros France des opérateurs listés ci-dessous — tous
            les autres ne fonctionnent pas
          </p>
        </div>

        {/* Pays */}
        <div className="mb-5">
          <label className="block text-[14px] font-medium text-white mb-2.5">Pays</label>
          <div className="flex gap-2.5">
            {COUNTRIES.map((c) => (
              <button
                key={c.code}
                onClick={() => setCountry(c.code)}
                className={`selectable-pill flex items-center gap-2 px-5 py-2.5 rounded-lg text-[13px] font-medium border ${
                  country === c.code
                    ? 'bg-primary text-black border-primary'
                    : 'bg-transparent text-neutral-400 border-border hover:border-neutral-500'
                }`}
              >
                <span className="text-base leading-none">{c.flag}</span>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nom d'utilisateur Snapchat */}
        <div className="mb-5">
          <label className="block text-[14px] font-medium text-white mb-2.5">
            Nom d'utilisateur Snapchat
          </label>
          <div className="relative">
            <AtSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="votre_snap"
              className="w-full bg-neutral-900/80 border border-border rounded-lg pl-10 pr-4 py-3 text-white text-sm placeholder:text-neutral-600 focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Opérateur mobile */}
        <div className="mb-5">
          <label className="block text-[14px] font-medium text-white mb-2.5">Opérateur mobile</label>
          <div className="flex gap-2.5">
            {OPERATORS.map((op) => (
              <button
                key={op.id}
                onClick={() => setOperator(op.id)}
                className={`selectable-pill flex-1 py-2.5 rounded-lg text-[13px] font-medium border ${
                  operator === op.id
                    ? 'bg-primary text-black border-primary'
                    : 'bg-transparent text-neutral-400 border-border hover:border-neutral-500'
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        {/* Numéro de téléphone */}
        <div className="mb-3">
          <label className="block text-[14px] font-medium text-white mb-2.5">
            Numéro de téléphone
          </label>
          <div className="relative flex items-center bg-neutral-900/80 border border-border rounded-lg overflow-hidden">
            <div className="flex items-center gap-2 pl-3.5 pr-3 py-3 border-r border-border shrink-0">
              <Phone className="w-4 h-4 text-neutral-500" />
              <span className="text-[13px] text-neutral-400 font-medium">FR</span>
              <span className="text-[13px] text-neutral-400">+33</span>
            </div>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="06 81 75 68 68"
              className="flex-1 bg-transparent px-3.5 py-3 text-white text-sm placeholder:text-neutral-600 focus:outline-none"
            />
          </div>
          <p className="text-[11px] text-neutral-600 mt-1.5">
            Numéro mobile France (10 chiffres, ex. 06 ou 07 12 34 56 78)
          </p>
        </div>

        {/* Human check text */}
        <p className="text-center text-[13px] text-neutral-500 mt-5 mb-7">
          C'est pour savoir si vous êtes un humain 😊
        </p>

        {/* Continue button */}
        <button
          onClick={handleContinue}
          className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover text-black font-semibold py-3.5 rounded-xl text-[15px] transition-colors"
        >
          Continuer
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Disclaimer */}
        <div className="mt-5 text-center">
          <p className="text-[11px] text-neutral-600 leading-relaxed">
            L'abonnement Snapchat+ ne vous sera pas facturé.
          </p>
          <p className="text-[11px] text-neutral-600 leading-relaxed">
            L'abonnement est disponible uniquement pour les
          </p>
          <p className="text-[11px] text-neutral-600 leading-relaxed">
            utilisateurs éligibles.
          </p>
        </div>
      </div>
    </div>
  )
}
