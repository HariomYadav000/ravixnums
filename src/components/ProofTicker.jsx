import { useState, useEffect, useRef } from 'react'

const PROOF_NAMES = ['Elo***', 'Luc***', 'Mar***', 'Cam***', 'Noa***', 'Zoe***', 'Tom***', 'Léa***', 'Axe***', 'Jul***', 'Eli***', 'Man***', 'Mat***', 'Ant***', 'Sar***', 'Nic***']

const PROOF_PATTERNS_FR = [
  '🎉 {name} a débloqué son Snapchat+ 3 mois !',
  '🎉 {name} vient de recevoir son Snap+ !',
  '🎉 {name} vient de recevoir son Snap+ !',
  '🎉 {name} vient de recevoir son Snap+ !',
  '⚡ {name} a activé son offre 3 mois gratuits !',
]

const PROOF_PATTERNS_BE = [
  '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
  '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
  '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
  '🎉 {name} heeft zijn Snapchat+ geactiveerd!',
  '⚡ {name} heeft 3 maanden gratis toegang geactiveerd!',
]

export default function ProofTicker({ country, onTick }) {
  const [index, setIndex] = useState(0)
  const [isOut, setIsOut] = useState(false)
  const intervalRef = useRef(null)

  const patterns = country === 'BE' ? PROOF_PATTERNS_BE : PROOF_PATTERNS_FR

  useEffect(() => {
    let timeoutId;

    const scheduleNext = () => {
      // Randomized interval between 4.5 and 9.5 seconds
      const randomDelay = Math.floor(Math.random() * 5000) + 4500;
      timeoutId = setTimeout(() => {
        setIsOut(true);
        setTimeout(() => {
          setIndex(prev => prev + 1);
          setIsOut(false);
          // 30% chance to increment by 2, otherwise 1
          const increment = Math.random() < 0.3 ? 2 : 1;
          if (onTick) onTick(increment);
          scheduleNext();
        }, 350);
      }, randomDelay);
    };

    scheduleNext();

    return () => clearTimeout(timeoutId);
  }, [country, onTick]);

  const name = PROOF_NAMES[index % PROOF_NAMES.length]
  const pattern = patterns[index % patterns.length]
  const parts = pattern.split('{name}')

  return (
    <div className="proof-track">
      <div className={`proof-slide ${isOut ? 'is-out' : ''}`}>
        {parts[0]}
        <span className="proof-name">{name}</span>
        {parts[1]}
      </div>
    </div>
  )
}
