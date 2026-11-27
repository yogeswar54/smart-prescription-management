import { useState, useEffect } from 'react'
import { dashboardService } from '../../services/dashboardService'
import PageHeader from '../../components/common/PageHeader'
import EmptyState from '../../components/common/EmptyState'

export default function AdminPharmacies() {
  const [pharmacies, setPharmacies] = useState([])
  const [loading, setLoading] = useState(true)

  async function fetchPharmacies() {
    try {
      setLoading(true)
      const res = await dashboardService.getPharmacies()
      setPharmacies(res.data.data.pharmacies || [])
    } catch (err) {
      console.warn('Fallback pharmacies list:', err.message)
      setPharmacies([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPharmacies()
  }, [])

  async function handleApprove(id) {
    try {
      await dashboardService.approvePharmacy(id)
      fetchPharmacies()
    } catch (err) {
      alert(err?.response?.data?.message || 'Error approving pharmacy')
    }
  }

  async function handleSuspend(id) {
    try {
      await dashboardService.suspendPharmacy(id)
      fetchPharmacies()
    } catch (err) {
      alert(err?.response?.data?.message || 'Error suspending pharmacy')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Pharmacy Partner Management"
        subtitle="Review, approve, and audit registered pharmacy partners."
      />

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6">
        {loading ? (
          <p className="text-center py-8 text-xs text-gray-500">Loading pharmacy directory…</p>
        ) : pharmacies.length === 0 ? (
          <EmptyState
            icon="🏥"
            title="No pharmacies registered yet"
            description="When pharmacies sign up, their verification requests will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-3">Pharmacy Name</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pharmacies.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/60 transition">
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      {p.profile?.pharmacyName || p.name}
                      <span className="block text-[11px] text-gray-400 font-normal">
                        {p.profile?.address || 'No address provided'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {p.email}
                      <span className="block text-[11px] text-gray-400">{p.phone || 'No phone'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.accountStatus === 'ACTIVE'
                            ? 'bg-green-100 text-green-800'
                            : p.accountStatus === 'SUSPENDED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.accountStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {p.accountStatus !== 'ACTIVE' && (
                        <button
                          onClick={() => handleApprove(p.id)}
                          className="px-2.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-semibold transition"
                        >
                          Approve
                        </button>
                      )}
                      {p.accountStatus !== 'SUSPENDED' && (
                        <button
                          onClick={() => handleSuspend(p.id)}
                          className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold transition"
                        >
                          Suspend
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
