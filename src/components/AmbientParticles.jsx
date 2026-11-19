// Exact particle mathematical distribution and animation model from snaplus.ca
const embers = Array.from({ length: 24 }, (_, n) => ({
  left: `${(n * 61) % 100}%`,
  delay: `${(n * 1.7) % 14}s`,
  duration: `${11 + ((n * 7) % 9)}s`,
  drift: `${((n % 5) - 2) * 22}px`,
  size: 2 + (n % 3),
  violet: n % 4 === 0,
}))

export default function AmbientParticles() {
  return (
    <div className="hw-backdrop" aria-hidden="true">
      <div className="hw-backdrop__shade" />
      {embers.map((p, i) => (
        <span
          key={i}
          className={`hw-ember ${p.violet ? 'hw-ember--violet' : ''}`}
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.duration,
            '--hw-drift': p.drift,
          }}
        />
      ))}
    </div>
  )
}
