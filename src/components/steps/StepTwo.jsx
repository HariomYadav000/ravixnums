import { FolderOpen, Globe, FileText } from 'lucide-react'
import FormField from '../FormField'

const PROJECT_TYPES = [
  { value: 'site-vitrine', label: 'Site vitrine' },
  { value: 'e-commerce', label: 'E-commerce' },
  { value: 'application-web', label: 'Application web' },
  { value: 'application-mobile', label: 'Application mobile' },
  { value: 'refonte', label: 'Refonte de site existant' },
  { value: 'autre', label: 'Autre' },
]

export default function StepTwo({ formData, updateFormData }) {
  const inputClass =
    'w-full bg-neutral-900 border border-border rounded-lg px-4 py-3 text-white text-sm placeholder:text-neutral-600 focus:border-primary focus:ring-1 focus:ring-primary/20'

  return (
    <div className="space-y-6">
      {/* Nom du projet */}
      <FormField label="Nom du projet" required>
        <div className="relative">
          <FolderOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
          <input
            type="text"
            value={formData.nomProjet}
            onChange={(e) => updateFormData({ nomProjet: e.target.value })}
            placeholder="Mon nouveau projet"
            className={`${inputClass} pl-10`}
          />
        </div>
      </FormField>

      {/* Type de projet */}
      <FormField label="Type de projet" required>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {PROJECT_TYPES.map((type) => (
            <button
              key={type.value}
              type="button"
              onClick={() => updateFormData({ typeProjet: type.value })}
              className={`selectable-card px-4 py-3 border rounded-lg text-sm text-left transition-all ${
                formData.typeProjet === type.value
                  ? 'selected border-primary bg-primary/5 text-primary'
                  : 'border-border text-neutral-400 hover:border-neutral-500'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </FormField>

      {/* Description */}
      <FormField label="Description du projet" required hint="Décrivez brièvement votre projet, ses objectifs et ses fonctionnalités principales.">
        <div className="relative">
          <FileText className="absolute left-3 top-3 w-4 h-4 text-neutral-600" />
          <textarea
            value={formData.description}
            onChange={(e) => updateFormData({ description: e.target.value })}
            placeholder="Décrivez votre projet en quelques lignes..."
            rows={4}
            className={`${inputClass} pl-10 resize-none`}
          />
        </div>
      </FormField>

      {/* Site existant */}
      <FormField label="Site web existant" hint="Si vous avez déjà un site web, indiquez l'URL.">
        <div className="relative">
          <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
          <input
            type="url"
            value={formData.siteExistant}
            onChange={(e) => updateFormData({ siteExistant: e.target.value })}
            placeholder="https://www.exemple.com"
            className={`${inputClass} pl-10`}
          />
        </div>
      </FormField>
    </div>
  )
}
