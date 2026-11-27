export default function StatCard({
  title,
  value,
  icon,
  subtitle,
  badge,
  badgeColor = 'text-green-700 bg-green-50',
  color = 'blue',
  loading = false,
}) {
  const colorMap = {
    blue: 'border-blue-100 from-blue-50/40 to-white text-blue-600',
    teal: 'border-teal-100 from-teal-50/40 to-white text-teal-600',
    purple: 'border-purple-100 from-purple-50/40 to-white text-purple-600',
    amber: 'border-amber-100 from-amber-50/40 to-white text-amber-600',
    gray: 'border-gray-100 from-gray-50/40 to-white text-gray-600',
  }

  if (loading) {
    return (
      <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm animate-pulse space-y-3">
        <div className="flex justify-between items-center">
          <div className="h-3 bg-gray-200 rounded w-24" />
          <div className="w-8 h-8 bg-gray-200 rounded-lg" />
        </div>
        <div className="h-7 bg-gray-200 rounded w-16" />
        <div className="h-3 bg-gray-200 rounded w-32" />
      </div>
    )
  }

  return (
    <div
      className={`bg-gradient-to-br ${colorMap[color] || colorMap.blue} bg-white p-5 rounded-2xl border shadow-sm transition hover:shadow-md`}
    >
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            {title}
          </p>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1.5 tracking-tight">
            {value !== undefined && value !== null ? value : '—'}
          </h3>
        </div>
        {icon && (
          <div className="w-10 h-10 rounded-xl bg-white/90 shadow-xs flex items-center justify-center text-xl">
            {icon}
          </div>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {badge && (
            <span className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${badgeColor}`}>
              {badge}
            </span>
          )}
          {subtitle && <span className="text-gray-500">{subtitle}</span>}
        </div>
      )}
    </div>
  )
}
