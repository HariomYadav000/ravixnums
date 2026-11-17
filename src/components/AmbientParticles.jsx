// Particle distribution model for winter snow crystals & light blue/white embers
const embers = Array.from({ length: 28 }, (_, n) => ({
  left: `${(n * 61) % 100}%`,
  delay: `${(n * 1.6) % 13}s`,
  duration: `${10 + ((n * 6) % 9)}s`,
  drift: `${((n % 5) - 2) * 22}px`,
  size: 2 + (n % 3),
  isWhite: n % 3 === 0,
}))

export default function AmbientParticles() {
  return (
    <div className="hw-backdrop" aria-hidden="true">
      <div className="hw-backdrop__shade" />
      {embers.map((p, i) => (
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
