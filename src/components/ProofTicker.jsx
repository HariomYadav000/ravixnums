import { useState, useEffect } from 'react'

const PROOFS_FR = [
  { user: '@ilyas.prv', city: 'Paris', op: 'Orange 5G', time: 'il y a 5s' },
  { user: '@nessa_bby', city: 'Lyon', op: 'SFR 5G', time: 'il y a 12s' },
  { user: '@khalil_93i', city: 'Marseille', op: 'Bouygues', time: 'il y a 19s' },
  { user: '@lina.vvs', city: 'Toulouse', op: 'Orange 5G', time: 'il y a 26s' },
  { user: '@yanis_qtf', city: 'Nice', op: 'SFR', time: 'il y a 33s' },
  { user: '@melina.off', city: 'Bordeaux', op: 'Bouygues 5G', time: 'il y a 41s' },
  { user: '@rayane_750', city: 'Lille', op: 'Orange 5G', time: 'il y a 48s' },
  { user: '@ines.bbyy', city: 'Strasbourg', op: 'SFR 5G', time: 'il y a 54s' },
  { user: '@mehdi_dz', city: 'Nantes', op: 'Bouygues', time: 'il y a 1m' },
  { user: '@chloe_vvs', city: 'Montpellier', op: 'Orange 5G', time: 'il y a 1m' },
  { user: '@samir_69k', city: 'Paris', op: 'SFR 5G', time: 'il y a 1m' },
  { user: '@kayla.prv', city: 'Rennes', op: 'Orange', time: 'il y a 1m' },
  { user: '@nabil_skr', city: 'Toulon', op: 'Bouygues 5G', time: 'il y a 2m' },
  { user: '@safia.off', city: 'Grenoble', op: 'Orange 5G', time: 'il y a 2m' },
]

const PROOFS_BE = [
  { user: '@arthur.bxl', city: 'Bruxelles', op: 'Proximus 5G', time: 'il y a 8s' },
  { user: '@ines_1000', city: 'Liège', op: 'BASE', time: 'il y a 16s' },
  { user: '@noah_bxl', city: 'Charleroi', op: 'Orange BE', time: 'il y a 24s' },
  { user: '@lina_lg', city: 'Namur', op: 'Telenet', time: 'il y a 31s' },
  { user: '@louis.prv', city: 'Mons', op: 'Proximus 5G', time: 'il y a 39s' },
  { user: '@maya_bxl', city: 'Gand', op: 'BASE', time: 'il y a 47s' },
  { user: '@jules_6000', city: 'Anvers', op: 'Orange BE', time: 'il y a 55s' },
  { user: '@zoe.vvs', city: 'Bruges', op: 'Telenet', time: 'il y a 1m' },
]

export default function ProofTicker({ country, onTick }) {
  const [index, setIndex] = useState(0)
  const [isOut, setIsOut] = useState(false)

  const items = country === 'BE' ? PROOFS_BE : PROOFS_FR

  useEffect(() => {
    let timeoutId
    const scheduleNext = () => {
      const randomDelay = Math.floor(Math.random() * 4000) + 4000
      timeoutId = setTimeout(() => {
        setIsOut(true)
        setTimeout(() => {
          setIndex(prev => prev + 1)
          setIsOut(false)
          const increment = Math.random() < 0.35 ? 2 : 1
          if (onTick) onTick(increment)
          scheduleNext()
        }, 320)
      }, randomDelay)
    }

    scheduleNext()
    return () => clearTimeout(timeoutId)
  }, [country, onTick])

  const cur = items[index % items.length]

  return (
    <div className="proof-track my-2.5 overflow-hidden">
      <div className={`proof-slide flex items-center justify-center gap-2 text-xs transition-all duration-300 ${isOut ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'}`}>
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>
        <span className="font-bold text-amber-300 font-mono tracking-tight shrink-0">{cur.user}</span>
        <span className="text-neutral-400 text-[11px] shrink-0">({cur.city})</span>
        <span className="text-neutral-300 font-medium truncate">a activé son pass 1 an</span>
        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-white/10 text-amber-300 border border-white/10 shrink-0">
          {cur.op}
        </span>
        <span className="text-[10px] text-neutral-500 hidden sm:inline shrink-0">• {cur.time}</span>
      </div>
    </div>
  )
}
