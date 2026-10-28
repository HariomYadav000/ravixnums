import { useState } from 'react'
import { ChevronDown, ArrowLeft } from 'lucide-react'

const FAQ_ITEMS = [
  {
    q: "Qu'est-ce que Snapchat+ ?",
    a: "Snapchat+ est un abonnement premium qui offre des badges exclusifs, la possibilité de voir qui a visionné votre story, un boost de score et bien d'autres fonctionnalités. Cette offre est limitée dans le temps.",
  },
  {
    q: "Est-ce que Snapchat+ sera facturé ?",
    a: "Non, l'abonnement Snapchat+ ne vous sera pas facturé lors de cette offre. Vous bénéficiez d'une année gratuite.",
  },
  {
    q: "Quels opérateurs sont éligibles ?",
    a: "L'offre est disponible pour les principaux opérateurs de France, Belgique et Suisse. Choisissez votre pays dans le formulaire pour voir la liste à jour des opérateurs éligibles.",
  },
  {
    q: "Comment fonctionne la vérification par SMS ?",
    a: "Après avoir soumis votre demande, vous recevrez un code SMS à 4 chiffres. Ce code confirme que vous êtes le propriétaire du numéro de téléphone.",
  },
  {
    q: "Combien de temps faut-il pour activer l'abonnement ?",
    a: "Après vérification du code, votre demande est traitée par nos équipes. Le délai peut varier selon la charge.",
  },
  {
    q: "Que faire si je ne reçois pas le SMS ?",
    a: "Vérifiez que votre numéro est correct et que vous avez une bonne réception. Vous pouvez réessayer après quelques minutes.",
  },
]

export default function FaqView({ onBack }) {
  const [openIndex, setOpenIndex] = useState(null)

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
          className="text-2xl font-bold text-white mb-6 text-center"
          style={{ fontFamily: "'Space Grotesk', sans-serif" }}
        >
          Questions fréquentes
        </h2>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, i) => {
            const isOpen = openIndex === i
            return (
              <div
                key={i}
                className="rounded-xl overflow-hidden transition-all duration-200"
                style={{
                  backgroundColor: '#1c1815',
                  border: '1px solid #2e241d',
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="w-full flex items-center justify-between px-4 py-3.5 text-left transition-colors"
                >
                  <span className="text-sm font-semibold text-white leading-snug pr-2">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#f97316] flex-shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 text-xs leading-relaxed" style={{ color: '#a89a8c' }}>
                    <p>{item.a}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <p className="text-xs text-center mt-6" style={{ color: '#5e5246' }}>
          🔒 Connexion sécurisée • Données protégées
        </p>
      </div>
    </div>
  )
}
