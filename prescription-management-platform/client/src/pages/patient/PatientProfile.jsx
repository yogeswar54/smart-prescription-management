import { useAuth } from '../../context/AuthContext'
import PageHeader from '../../components/common/PageHeader'

export default function PatientProfile() {
  const { user } = useAuth()

  return (
    <div className="max-w-3xl space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal information, language preferences, and account settings."
      />

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-gray-100">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-xs">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'P'}
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">{user?.name}</h3>
            <p className="text-xs text-gray-500">{user?.email}</p>
            <span className="inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 uppercase tracking-wider">
              {user?.role} Account
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Full Name</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">{user?.name || '—'}</span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Email Address</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">{user?.email || '—'}</span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Phone Number</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">{user?.phone || 'Not provided'}</span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Preferred Language</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">
              {user?.preferredLanguage ? user.preferredLanguage.toUpperCase() : 'EN'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Account Status</span>
            <span className="text-green-700 font-bold text-sm mt-0.5 block">
              {user?.accountStatus || 'ACTIVE'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-gray-400 font-semibold block uppercase text-[10px]">Member Since</span>
            <span className="text-gray-900 font-bold text-sm mt-0.5 block">
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Active session'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
