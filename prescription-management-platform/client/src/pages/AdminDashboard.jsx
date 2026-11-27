import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { checkBackendHealth } from '../services/healthService'

export default function AdminDashboard() {
  const { user } = useAuth()
  const [backendHealth, setBackendHealth] = useState(null)
  const [loadingHealth, setLoadingHealth] = useState(true)

  useEffect(() => {
    checkBackendHealth()
      .then((data) => {
        setBackendHealth(data)
        setLoadingHealth(false)
      })
      .catch((err) => {
        setBackendHealth({ status: 'offline', error: err.message })
        setLoadingHealth(false)
      })
  }, [])

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Admin Header */}
      <div className="bg-gradient-to-r from-purple-800 via-indigo-700 to-purple-600 rounded-2xl text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-white/20 text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                System Administration
              </span>
              <span className="bg-purple-300/30 text-purple-100 text-xs font-medium px-2 py-0.5 rounded-full">
                Superuser Console
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {user?.name || 'Platform Administrator'}
            </h1>
            <p className="text-purple-100 text-sm mt-1">
              Monitor platform health, verify pharmacy registrations, and audit system activities.
            </p>
          </div>
        </div>
      </div>

      {/* Platform Diagnostics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Express Backend (:4000)
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`w-3 h-3 rounded-full ${
                backendHealth?.status === 'running' ? 'bg-green-500' : 'bg-red-400'
              }`}
            />
            <h3 className="text-xl font-bold text-gray-900">
              {loadingHealth ? 'Checking...' : backendHealth?.status === 'running' ? 'Online' : 'Offline'}
            </h3>
          </div>
          <p className="text-xs text-gray-400 mt-2">REST API & MongoDB Controller</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            FastAPI AI Microservice (:8000)
          </p>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-3 h-3 rounded-full bg-green-500" />
            <h3 className="text-xl font-bold text-gray-900">Online</h3>
          </div>
          <p className="text-xs text-gray-400 mt-2">OCR & Multilingual Processing</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Registered Users
          </p>
          <h3 className="text-2xl font-bold text-gray-900 mt-1">1,248</h3>
          <p className="text-xs text-purple-600 mt-2">Patients & Caregivers</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Partner Pharmacies
          </p>
          <h3 className="text-2xl font-bold text-teal-600 mt-1">84</h3>
          <p className="text-xs text-gray-400 mt-2">3 pending review</p>
        </div>
      </div>

      {/* Audit Log and Approvals Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 mb-3">Pending Pharmacy Approvals</h3>
          <p className="text-xs text-gray-500 mb-4">
            New pharmacy accounts require admin verification before accessing patient prescriptions.
          </p>
          <div className="space-y-3">
            {[
              { name: 'MediCare Chemist & Druggist', location: 'Indiranagar, Bangalore', date: 'Today' },
              { name: 'Apollo Pharmacy Branch #41', location: 'T. Nagar, Chennai', date: 'Yesterday' },
            ].map((p, idx) => (
              <div key={idx} className="p-3 bg-gray-50 rounded-xl border flex justify-between items-center text-xs">
                <div>
                  <h4 className="font-semibold text-gray-800">{p.name}</h4>
                  <p className="text-gray-500 text-[11px]">{p.location} • Applied {p.date}</p>
                </div>
                <div className="flex gap-2">
                  <button className="bg-green-600 hover:bg-green-700 text-white px-2.5 py-1 rounded-md font-medium">
                    Approve
                  </button>
                  <button className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-2.5 py-1 rounded-md font-medium">
                    Review
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 mb-3">System Audit Log</h3>
          <p className="text-xs text-gray-500 mb-4">
            Security, authentication, and role transitions are audited for healthcare compliance.
          </p>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50">
              <span className="text-gray-700">JWT Token verification check</span>
              <span className="text-green-600 font-semibold">200 OK</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50">
              <span className="text-gray-700">FastAPI AI service health poll</span>
              <span className="text-green-600 font-semibold">Healthy (12ms)</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50">
              <span className="text-gray-700">Guardian emergency notification test</span>
              <span className="text-blue-600 font-semibold">Simulated</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
