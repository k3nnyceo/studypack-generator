// Neo's face: a small violet badge with an N (the Ask Neo chat, past questions).
export default function NeoAvatar({ className = '' }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 font-extrabold text-white shadow-sm ${className}`}
      aria-hidden
    >
      N
    </span>
  )
}
