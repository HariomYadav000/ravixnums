import { User, Mail, Phone, Building2 } from 'lucide-react'
import FormField from '../FormField'

export default function StepOne({ formData, updateFormData }) {
  const inputClass =
    'w-full bg-neutral-900 border border-border rounded-lg px-4 py-3 text-white text-sm placeholder:text-neutral-600 focus:border-primary focus:ring-1 focus:ring-primary/20'

  return (
    <div className="space-y-6">
      {/* Prénom + Nom */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Prénom" required>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              value={formData.prenom}
              onChange={(e) => updateFormData({ prenom: e.target.value })}
              placeholder="Votre prénom"
              className={`${inputClass} pl-10`}
            />
          </div>
        </FormField>

        <FormField label="Nom" required>
          <input
            type="text"
            value={formData.nom}
            onChange={(e) => updateFormData({ nom: e.target.value })}
            placeholder="Votre nom"
            className={inputClass}
          />
        </FormField>
      </div>

      {/* Email */}
      <FormField label="Adresse e-mail" required>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
          <input
            type="email"
            value={formData.email}
            onChange={(e) => updateFormData({ email: e.target.value })}
            placeholder="vous@exemple.com"
            className={`${inputClass} pl-10`}
          />
        </div>
      </FormField>

      {/* Téléphone */}
      <FormField label="Téléphone" hint="Format : +33 6 12 34 56 78">
        <div className="relative">
          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
          <input
            type="tel"
            value={formData.telephone}
            onChange={(e) => updateFormData({ telephone: e.target.value })}
            placeholder="+33 6 12 34 56 78"
            className={`${inputClass} pl-10`}
          />
        </div>
      </FormField>

      {/* Entreprise + Poste */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Entreprise">
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              value={formData.entreprise}
              onChange={(e) => updateFormData({ entreprise: e.target.value })}
              placeholder="Nom de l'entreprise"
              className={`${inputClass} pl-10`}
            />
          </div>
        </FormField>

        <FormField label="Poste / Fonction">
          <input
            type="text"
            value={formData.poste}
            onChange={(e) => updateFormData({ poste: e.target.value })}
            placeholder="Votre rôle"
            className={inputClass}
          />
        </FormField>
      </div>
    </div>
  )
}
