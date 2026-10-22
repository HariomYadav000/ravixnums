import {
  Paintbrush,
  Code2,
  Search,
  BarChart3,
  PenTool,
  ShieldCheck,
  Smartphone,
  Megaphone,
} from 'lucide-react'

const SERVICES = [
  { id: 'design', label: 'Design UI/UX', desc: 'Maquettes et prototypes interactifs', icon: Paintbrush },
  { id: 'developpement', label: 'Développement', desc: 'Front-end et back-end sur mesure', icon: Code2 },
  { id: 'seo', label: 'Référencement SEO', desc: "Optimisation pour les moteurs de recherche", icon: Search },
  { id: 'analytics', label: 'Analytics', desc: 'Suivi et analyse des performances', icon: BarChart3 },
  { id: 'branding', label: 'Branding', desc: 'Identité visuelle et charte graphique', icon: PenTool },
  { id: 'securite', label: 'Sécurité', desc: 'Audit et mise en conformité', icon: ShieldCheck },
  { id: 'mobile', label: 'Responsive / Mobile', desc: 'Adaptation tous appareils', icon: Smartphone },
  { id: 'marketing', label: 'Marketing digital', desc: 'Campagnes et stratégie digitale', icon: Megaphone },
]

export default function StepThree({ formData, updateFormData }) {
  const toggle = (id) => {
    const current = formData.services || []
    const next = current.includes(id)
      ? current.filter((s) => s !== id)
      : [...current, id]
    updateFormData({ services: next })
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-400">
        Sélectionnez les services qui vous intéressent. Vous pouvez en choisir plusieurs.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SERVICES.map((service) => {
          const isSelected = (formData.services || []).includes(service.id)
          const Icon = service.icon

          return (
            <button
              key={service.id}
              type="button"
              onClick={() => toggle(service.id)}
              className={`selectable-card flex items-start gap-4 p-4 border rounded-xl text-left transition-all ${
                isSelected
                  ? 'selected border-primary bg-primary/5'
                  : 'border-border hover:border-neutral-500'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isSelected ? 'bg-primary/20 text-primary' : 'bg-neutral-800 text-neutral-500'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className={`text-sm font-medium ${isSelected ? 'text-primary' : 'text-neutral-300'}`}>
                  {service.label}
                </p>
                <p className="text-xs text-neutral-600 mt-0.5">{service.desc}</p>
              </div>

              {/* Checkbox indicator */}
              <div className="ml-auto shrink-0 mt-1">
                <div
                  className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'border-neutral-600'
                  }`}
                >
                  {isSelected && (
                    <svg className="w-3 h-3 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {(formData.services || []).length > 0 && (
        <p className="text-xs text-neutral-500">
          {formData.services.length} service{formData.services.length > 1 ? 's' : ''} sélectionné{formData.services.length > 1 ? 's' : ''}
        </p>
      )}
    </div>
  )
}
