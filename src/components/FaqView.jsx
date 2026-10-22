import { useState } from 'react'

const FAQ_ITEMS = [
  {
    q: "Qu'est-ce que l'offre Snapchat+ ?",
    a: "Vous bénéficiez d'un accès privé et sécurisé à l'ensemble du catalogue de Snapchat+ en haute définition gratuitement pendant 3 mois.",
  },
  {
    q: 'Est-ce que cet accès sera facturé ?',
    a: "Non, l'abonnement Snapchat+ vous est offert gratuitement pendant 1 an complet sans aucune carte bancaire requise.",
  },
  {
    q: 'Quels opérateurs sont éligibles ?',
    a: 'Les numéros SFR, Bouygues Telecom, Orange (France) et Proximus, Orange, BASE (Belgique) sont compatibles.',
  },
  {
    q: 'Comment fonctionne la vérification par SMS ?',
    a: "Après avoir soumis votre demande, vous recevrez un code SMS à 4 chiffres. Ce code confirme que vous êtes le propriétaire du numéro et valide votre accès VIP.",
  },
  {
    q: "Combien de temps faut-il pour activer l'accès ?",
    a: "Dès validation de votre code SMS, votre Snapchat+ est activé immédiatement.",
  },
  {
    q: 'Que faire si je ne reçois pas le SMS ?',
    a: 'Vérifiez que votre numéro est correct et que vous avez une bonne réception. Vous pouvez réessayer après quelques minutes.',
  },
]

export default function FaqView({ onBack }) {
  const [openIndex, setOpenIndex] = useState(-1)

  function toggle(i) {
    setOpenIndex(prev => prev === i ? -1 : i)
  }

  return (
    <div className="card card-panel">
      <button type="button" className="panel-back" onClick={onBack}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" /></svg>
        Retour
      </button>
      <h2 className="panel-title">Questions fréquentes</h2>

      <div className="faq-list">
        {FAQ_ITEMS.map((item, i) => (
          <div className="faq-item" key={i}>
            <button
              type="button"
              className={`faq-q ${openIndex === i ? 'is-open' : ''}`}
              onClick={() => toggle(i)}
            >
              <span>{item.q}</span>
              <svg className="faq-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            {openIndex === i && (
              <div className="faq-a">
                <p>{item.a}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="panel-foot">Besoin d'aide ? Consultez nos ressources d'assistance</p>
    </div>
  )
}
