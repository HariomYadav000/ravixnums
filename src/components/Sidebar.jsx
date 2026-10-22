import { Layers, CheckCircle2 } from 'lucide-react'

export default function Sidebar({ steps, currentStep }) {
  return (
    <aside className="hidden lg:flex flex-col w-72 xl:w-80 border-r border-border bg-card/30 min-h-screen p-6">
      {/* Logo */}
      <div className="flex items-center gap-3 mb-12">
        <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
          <Layers className="w-5 h-5 text-black" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-white tracking-tight">MakeCenter</h2>
          <p className="text-xs text-neutral-500">Créez votre projet</p>
        </div>
      </div>

      {/* Step list */}
      <nav className="flex-1">
        <ul className="space-y-1">
          {steps.map((step, index) => {
            const isActive = step.id === currentStep
            const isCompleted = step.id < currentStep

            return (
              <li key={step.id}>
                <div
                  className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${
                    isActive
                      ? 'bg-primary/10 border border-primary/20'
                      : 'hover:bg-white/5'
                  }`}
                >
                  {/* Step number / check */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium shrink-0 step-indicator ${
                      isCompleted
                        ? 'bg-primary text-black'
                        : isActive
                        ? 'bg-primary/20 text-primary border border-primary/40'
                        : 'bg-neutral-800 text-neutral-500 border border-neutral-700'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      step.id
                    )}
                  </div>

                  {/* Label & description */}
                  <div>
                    <p
                      className={`text-sm font-medium ${
                        isActive
                          ? 'text-primary'
                          : isCompleted
                          ? 'text-white'
                          : 'text-neutral-500'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-xs text-neutral-600 mt-0.5">{step.description}</p>
                  </div>
                </div>

                {/* Connector line */}
                {index < steps.length - 1 && (
                  <div className="ml-[1.9rem] h-4 border-l border-neutral-800" />
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Footer help */}
      <div className="border-t border-border pt-6 mt-6">
        <div className="bg-neutral-900 rounded-xl p-4">
          <p className="text-sm font-medium text-white mb-1">Besoin d'aide ?</p>
          <p className="text-xs text-neutral-500 mb-3">
            Notre équipe est disponible pour répondre à vos questions.
          </p>
          <a
            href="mailto:contact@makecenter.fr"
            className="text-xs text-primary hover:text-primary-hover transition-colors font-medium"
          >
            contact@makecenter.fr
          </a>
        </div>
      </div>
    </aside>
  )
}
