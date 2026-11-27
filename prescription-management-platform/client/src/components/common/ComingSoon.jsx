import { Link } from 'react-router-dom'

export default function ComingSoon({
  title,
  subtitle = 'This module is scheduled for implementation in a future project phase.',
  phase = 'Phase 4 / 5',
  backUrl = -1,
}) {
  return (
    <div className="max-w-2xl mx-auto py-12 px-4 text-center">
      <div className="p-8 sm:p-12 rounded-3xl bg-white border border-gray-100 shadow-sm space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-3xl">
          🚀
        </div>
        <span className="inline-block px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold rounded-full uppercase tracking-wider">
          Roadmap Item • {phase}
        </span>
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        <p className="text-xs sm:text-sm text-gray-500 leading-relaxed max-w-md mx-auto">
          {subtitle}
        </p>

        <div className="pt-4 flex justify-center gap-3">
          {typeof backUrl === 'number' ? (
            <button
              onClick={() => window.history.back()}
              className="text-xs font-semibold px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition"
            >
              ← Back to Overview
            </button>
          ) : (
            <Link
              to={backUrl}
              className="text-xs font-semibold px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition"
            >
              ← Back to Overview
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
