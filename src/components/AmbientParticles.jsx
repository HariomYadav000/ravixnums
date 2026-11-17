// Particle distribution model for winter falling snow crystals
const flakes = Array.from({ length: 36 }, (_, n) => ({
  left: `${(n * 29) % 100}%`,
  delay: `${(n * 0.45) % 11}s`,
  duration: `${8 + ((n * 5) % 9)}s`,
  drift: `${((n % 7) - 3) * 16}px`,
  size: 2 + (n % 4),
  isWhite: n % 2 === 0,
}))

export default function AmbientParticles() {
  return (
    <div className="hw-backdrop" aria-hidden="true">
      <div className="hw-backdrop__shade" />
      {flakes.map((p, i) => (
        <span
          key={i}
          className={`hw-ember ${p.isWhite ? 'hw-ember--white' : ''}`}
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
