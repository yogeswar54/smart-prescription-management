export default function EmptyState({
  icon = '📭',
  title = 'No items found',
  description = 'There is currently no data available in this section.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/50">
      <div className="w-16 h-16 mx-auto mb-3.5 rounded-2xl bg-white shadow-xs flex items-center justify-center text-3xl border border-gray-100">
        {icon}
      </div>
      <h3 className="text-base font-bold text-gray-800">{title}</h3>
      <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto mt-1 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <button
            onClick={onAction}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-xs transition"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  )
}
