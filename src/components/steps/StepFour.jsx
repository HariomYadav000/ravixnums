import { Euro, Clock, MessageSquare } from 'lucide-react'
import FormField from '../FormField'

const BUDGETS = [
  { value: 'moins-5k', label: 'Moins de 5 000 €' },
  { value: '5k-10k', label: '5 000 € — 10 000 €' },
  { value: '10k-25k', label: '10 000 € — 25 000 €' },
  { value: '25k-50k', label: '25 000 € — 50 000 €' },
  { value: 'plus-50k', label: 'Plus de 50 000 €' },
  { value: 'indefini', label: 'À définir' },
]

const DELAIS = [
  { value: 'urgent', label: 'Urgent (< 1 mois)' },
  { value: '1-3-mois', label: '1 à 3 mois' },
  { value: '3-6-mois', label: '3 à 6 mois' },
  { value: 'plus-6-mois', label: 'Plus de 6 mois' },
  { value: 'flexible', label: 'Flexible' },
]

export default function StepFour({ formData, updateFormData }) {
  const inputClass =
    'w-full bg-neutral-900 border border-border rounded-lg px-4 py-3 text-white text-sm placeholder:text-neutral-600 focus:border-primary focus:ring-1 focus:ring-primary/20'

  return (
    <div className="space-y-6">
      {/* Budget */}
      <FormField label="Budget estimé" required>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {BUDGETS.map((b) => (
            <button
              key={b.value}
              type="button"
              onClick={() => updateFormData({ budget: b.value })}
              className={`selectable-card px-4 py-3 border rounded-lg text-sm transition-all ${
                formData.budget === b.value
                  ? 'selected border-primary bg-primary/5 text-primary'
                  : 'border-border text-neutral-400 hover:border-neutral-500'
              }`}
            >
              <div className="flex items-center gap-2">
                <Euro className="w-3.5 h-3.5 shrink-0" />
                <span>{b.label}</span>
              </div>
            </button>
          ))}
        </div>
      </FormField>

      {/* Délai */}
      <FormField label="Délai souhaité" required>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {DELAIS.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => updateFormData({ delai: d.value })}
              className={`selectable-card px-4 py-3 border rounded-lg text-sm transition-all ${
                formData.delai === d.value
                  ? 'selected border-primary bg-primary/5 text-primary'
                  : 'border-border text-neutral-400 hover:border-neutral-500'
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{d.label}</span>
              </div>
            </button>
          ))}
        </div>
      </FormField>

      {/* Commentaires */}
      <FormField label="Commentaires supplémentaires" hint="Informations complémentaires, contraintes techniques, inspirations...">
        <div className="relative">
          <MessageSquare className="absolute left-3 top-3 w-4 h-4 text-neutral-600" />
          <textarea
            value={formData.commentaires}
            onChange={(e) => updateFormData({ commentaires: e.target.value })}
            placeholder="Ajoutez des détails supplémentaires..."
            rows={4}
            className={`${inputClass} pl-10 resize-none`}
          />
        </div>
      </FormField>
    </div>
  )
}
