export default function AmbientParticles() {
  const particles = [
    { top: '12%', left: '8%', size: 4, delay: '0s', dur: '14s' },
    { top: '22%', left: '88%', size: 5, delay: '2s', dur: '18s' },
    { top: '40%', left: '15%', size: 3, delay: '4s', dur: '16s' },
    { top: '55%', left: '92%', size: 6, delay: '1s', dur: '20s' },
    { top: '70%', left: '10%', size: 4, delay: '3s', dur: '15s' },
    { top: '82%', left: '80%', size: 5, delay: '5s', dur: '17s' },
    { top: '30%', left: '50%', size: 3, delay: '2.5s', dur: '19s' },
    { top: '68%', left: '45%', size: 4, delay: '4.5s', dur: '16s' },
  ]

  return (
    <div className="ambient-particles" aria-hidden="true">
      {particles.map((p, i) => (
        <span
          key={i}
          className="particle"
          style={{
            top: p.top,
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        />
      ))}
    </div>
  )
}
