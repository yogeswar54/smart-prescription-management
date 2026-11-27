export default function LoadingState({ message = 'Loading details…' }) {
  return (
    <div className="py-16 flex flex-col items-center justify-center text-center">
      <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-xs font-medium text-gray-500">{message}</p>
    </div>
  )
}
