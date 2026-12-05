import { ArrowRight, Trophy, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { myClasses } from '../lib/classes.js'

// On the Today screen: the student's place in their class this week, or an
// invitation to start a class leaderboard. Signed-in students only.
export default function ClassCard({ onOpen }) {
  const [classes, setClasses] = useState(null)
  useEffect(() => {
    let live = true
    myClasses()
      .then((list) => live && setClasses(list))
      .catch(() => live && setClasses([]))
    return () => {
      live = false
    }
  }, [])
  if (!classes) return null

  const top = [...classes].sort((a, b) => (a.place ?? 999) - (b.place ?? 999))[0]
  return (
    <button type="button" onClick={onOpen} className="card flex w-full items-center gap-4 p-5 text-left transition hover:shadow-card-hover">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${top ? 'bg-amber-50 text-amber-600' : 'bg-brand-50 text-brand-700'}`}>
        {top ? <Trophy className="size-5" aria-hidden /> : <Users className="size-5" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        {top ? (
          <>
            <span className="block font-bold text-stone-900">
              {top.place ? `#${top.place} of ${top.members}` : 'On the board'} in {top.name}
            </span>
            <span className="block text-sm text-stone-500">
              {top.points} point{top.points === 1 ? '' : 's'} this week{classes.length > 1 ? ` · ${classes.length} classes` : ''}
            </span>
          </>
        ) : (
          <>
            <span className="block font-bold text-stone-900">Study with your class</span>
            <span className="block text-sm text-stone-500">Start a weekly leaderboard and share it in your class group.</span>
          </>
        )}
      </span>
      <ArrowRight className="size-5 shrink-0 text-stone-400" aria-hidden />
    </button>
  )
}
