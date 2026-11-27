import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

const initialIncomingOrders = [
  {
    id: 'ORD-101',
    patientName: 'Sunita Patel',
    doctor: 'Dr. R. Sharma, MD',
    prescribedDate: '2026-11-21',
    medications: [
      { name: 'Metformin 500mg', qty: '60 tablets', inStock: true },
      { name: 'Atorvastatin 10mg', qty: '30 tablets', inStock: true },
    ],
    status: 'READY_FOR_DISPENSE',
    urgency: 'Standard',
  },
  {
    id: 'ORD-102',
    patientName: 'Rajesh Kumar',
    doctor: 'Dr. V. Nair, MBBS',
    prescribedDate: '2026-11-22',
    medications: [
      { name: 'Amoxicillin 500mg', qty: '21 capsules', inStock: true },
      { name: 'Paracetamol 650mg', qty: '15 tablets', inStock: true },
    ],
    status: 'VERIFICATION_REQUIRED',
    urgency: 'High',
  },
  {
    id: 'ORD-103',
    patientName: 'Ananya Roy',
    doctor: 'Dr. M. Banerjee, Pulmonologist',
    prescribedDate: '2026-11-22',
    medications: [
      { name: 'Budesonide Inhaler 200mcg', qty: '1 canister', inStock: false },
    ],
    status: 'AWAITING_STOCK',
    urgency: 'Standard',
  },
]

export default function PharmacyDashboard() {
  const { user } = useAuth()
  const [orders, setOrders] = useState(initialIncomingOrders)
  const [activeTab, setActiveTab] = useState('ALL')

  function updateOrderStatus(id, newStatus) {
    setOrders((prev) =>
      prev.map((ord) => (ord.id === id ? { ...ord, status: newStatus } : ord))
    )
  }

  const filteredOrders =
    activeTab === 'ALL' ? orders : orders.filter((o) => o.status === activeTab)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Pharmacy Header */}
      <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-600 rounded-2xl text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-white/20 text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Pharmacy Partner Console
              </span>
              <span className="bg-teal-300/30 text-teal-100 text-xs font-medium px-2 py-0.5 rounded-full">
                Verified Pharmacist
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {user?.name || 'Authorized Pharmacy'}
            </h1>
            <p className="text-teal-100 text-sm mt-1">
              Verify incoming digital prescriptions and fulfill safe medication orders.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Incoming Queue
          </p>
          <h3 className="text-2xl font-bold text-gray-900 mt-1">{orders.length}</h3>
          <p className="text-xs text-amber-600 mt-2 font-medium">Pending pharmacy check</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Ready to Dispense
          </p>
          <h3 className="text-2xl font-bold text-teal-600 mt-1">
            {orders.filter((o) => o.status === 'READY_FOR_DISPENSE').length}
          </h3>
          <p className="text-xs text-green-600 mt-2 font-medium">Stock verified</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Interaction Checks
          </p>
          <h3 className="text-2xl font-bold text-blue-600 mt-1">100% Passed</h3>
          <p className="text-xs text-gray-500 mt-2">Zero contraindications</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Fulfilled Today
          </p>
          <h3 className="text-2xl font-bold text-gray-900 mt-1">28</h3>
          <p className="text-xs text-teal-600 mt-2">Completed deliveries</p>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Prescription Verification Queue</h2>
            <p className="text-xs text-gray-500">Cross-examine digital prescriptions with stock</p>
          </div>
          <div className="flex gap-2">
            {['ALL', 'VERIFICATION_REQUIRED', 'READY_FOR_DISPENSE'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition ${
                  activeTab === tab
                    ? 'bg-teal-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {tab.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-500 uppercase font-semibold">
              <tr>
                <th className="px-6 py-3.5">Order ID</th>
                <th className="px-6 py-3.5">Patient & Doctor</th>
                <th className="px-6 py-3.5">Prescribed Medicines</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-gray-50/60 transition">
                  <td className="px-6 py-4 font-bold text-gray-900">{ord.id}</td>
                  <td className="px-6 py-4">
                    <p className="font-semibold text-gray-800">{ord.patientName}</p>
                    <p className="text-gray-400 text-[11px]">{ord.doctor}</p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      {ord.medications.map((m, idx) => (
                        <p key={idx} className="text-gray-700">
                          • {m.name} ({m.qty}){' '}
                          {!m.inStock && (
                            <span className="text-red-500 font-semibold text-[10px]">
                              [Out of Stock]
                            </span>
                          )}
                        </p>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2.5 py-1 rounded-full font-medium ${
                        ord.status === 'READY_FOR_DISPENSE'
                          ? 'bg-green-100 text-green-800'
                          : ord.status === 'VERIFICATION_REQUIRED'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {ord.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    {ord.status === 'VERIFICATION_REQUIRED' && (
                      <button
                        onClick={() => updateOrderStatus(ord.id, 'READY_FOR_DISPENSE')}
                        className="bg-teal-600 hover:bg-teal-700 text-white px-3 py-1.5 rounded-lg font-medium transition"
                      >
                        Verify & Approve
                      </button>
                    )}
                    {ord.status === 'READY_FOR_DISPENSE' && (
                      <button
                        onClick={() => updateOrderStatus(ord.id, 'DISPATCHED')}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg font-medium transition"
                      >
                        Mark Dispatched
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
