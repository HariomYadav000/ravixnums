export default function FormField({ label, required, children, hint }) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-neutral-300">
        {label}
        {required && <span className="text-primary ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-neutral-600">{hint}</p>}
    </div>
  )
}
