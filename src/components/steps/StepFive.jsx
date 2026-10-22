import { User, FolderOpen, Wrench, Euro } from 'lucide-react'

const BUDGET_LABELS = {
  'moins-5k': 'Moins de 5 000 €',
  '5k-10k': '5 000 € — 10 000 €',
  '10k-25k': '10 000 € — 25 000 €',
  '25k-50k': '25 000 € — 50 000 €',
  'plus-50k': 'Plus de 50 000 €',
  'indefini': 'À définir',
}

const DELAI_LABELS = {
  'urgent': 'Urgent (< 1 mois)',
  '1-3-mois': '1 à 3 mois',
  '3-6-mois': '3 à 6 mois',
  'plus-6-mois': 'Plus de 6 mois',
  'flexible': 'Flexible',
}

const TYPE_LABELS = {
  'site-vitrine': 'Site vitrine',
  'e-commerce': 'E-commerce',
  'application-web': 'Application web',
  'application-mobile': 'Application mobile',
  'refonte': 'Refonte de site existant',
  'autre': 'Autre',
}

const SERVICE_LABELS = {
  'design': 'Design UI/UX',
  'developpement': 'Développement',
  'seo': 'Référencement SEO',
  'analytics': 'Analytics',
  'branding': 'Branding',
  'securite': 'Sécurité',
  'mobile': 'Responsive / Mobile',
  'marketing': 'Marketing digital',
}

function SummarySection({ icon: Icon, title, children }) {
  return (
    <div className="border border-border rounded-xl p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center">
          <Icon className="w-4 h-4 text-primary" />
        </div>
        <h3 className="text-sm font-medium text-white">{title}</h3>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex justify-between items-start text-sm">
      <span className="text-neutral-500">{label}</span>
      <span className="text-neutral-200 text-right max-w-[60%]">{value || '—'}</span>
    </div>
  )
}

export default function StepFive({ formData }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-400 mb-2">
        Vérifiez les informations ci-dessous avant d'envoyer votre demande.
      </p>

      <SummarySection icon={User} title="Informations personnelles">
        <SummaryRow label="Nom complet" value={`${formData.prenom} ${formData.nom}`.trim()} />
        <SummaryRow label="E-mail" value={formData.email} />
        <SummaryRow label="Téléphone" value={formData.telephone} />
        <SummaryRow label="Entreprise" value={formData.entreprise} />
        <SummaryRow label="Poste" value={formData.poste} />
      </SummarySection>

      <SummarySection icon={FolderOpen} title="Détails du projet">
        <SummaryRow label="Nom du projet" value={formData.nomProjet} />
        <SummaryRow label="Type" value={TYPE_LABELS[formData.typeProjet]} />
        <SummaryRow label="Description" value={formData.description} />
        <SummaryRow label="Site existant" value={formData.siteExistant} />
      </SummarySection>

      <SummarySection icon={Wrench} title="Services sélectionnés">
        {(formData.services || []).length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {formData.services.map((s) => (
              <span
                key={s}
                className="inline-block px-3 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full border border-primary/20"
              >
                {SERVICE_LABELS[s] || s}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-600">Aucun service sélectionné</p>
        )}
      </SummarySection>

      <SummarySection icon={Euro} title="Budget et délais">
        <SummaryRow label="Budget" value={BUDGET_LABELS[formData.budget]} />
        <SummaryRow label="Délai" value={DELAI_LABELS[formData.delai]} />
        {formData.commentaires && (
          <SummaryRow label="Commentaires" value={formData.commentaires} />
        )}
      </SummarySection>
    </div>
  )
}
