export default function ErrorState({
  title = 'Unable to load data',
  message = 'A connection or server error occurred while retrieving information.',
  onRetry,
}) {
  return (
    <div className="p-6 rounded-2xl border border-red-200 bg-red-50/60 text-center">
      <div className="w-12 h-12 mx-auto mb-2 text-2xl flex items-center justify-center rounded-full bg-red-100 text-red-600">
        ⚠️
      </div>
      <h3 className="text-sm font-bold text-red-800">{title}</h3>
      <p className="text-xs text-red-600 mt-1 max-w-md mx-auto">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 text-xs font-semibold px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition"
        >
          Try Again
        </button>
      )}
    </div>
  )
}
