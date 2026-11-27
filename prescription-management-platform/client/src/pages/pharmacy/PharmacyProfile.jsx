import { useAuth } from '../../context/AuthContext'
import PageHeader from '../../components/common/PageHeader'

export default function PharmacyProfile() {
  const { user } = useAuth()

  return (
    <div className="max-w-3xl space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Pharmacy Profile"
        subtitle="Manage pharmacy registration details, location, and operating status."
      />

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-gray-100">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-teal-600 to-cyan-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-xs">
            🏥
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">{user?.name}</h3>
            <p className="text-xs text-gray-500">{user?.email}</p>
            <span
              className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                user?.accountStatus === 'ACTIVE'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              Account Status: {user?.accountStatus || 'PENDING_APPROVAL'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Pharmacy Name</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">{user?.name || '—'}</span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Official Email</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">{user?.email || '—'}</span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Contact Phone</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">{user?.phone || 'Not provided'}</span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Role Designation</span>
            <span className="text-teal-700 font-bold text-sm mt-0.5 block">{user?.role || 'PHARMACY'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
