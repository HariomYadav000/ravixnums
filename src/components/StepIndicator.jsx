export default function StepIndicator({ steps, currentStep }) {
  return (
    <div className="flex items-center justify-center gap-2 p-4">
      {steps.map((step) => (
        <div key={step.id} className="flex items-center gap-2">
          <div
            className={`w-2.5 h-2.5 rounded-full step-indicator ${
              step.id === currentStep
                ? 'bg-primary'
                : step.id < currentStep
                ? 'bg-primary/60'
                : 'bg-neutral-700'
            }`}
          />
          {step.id < steps.length && (
            <div
              className={`w-8 h-px ${
                step.id < currentStep ? 'bg-primary/40' : 'bg-neutral-700'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  )
}
