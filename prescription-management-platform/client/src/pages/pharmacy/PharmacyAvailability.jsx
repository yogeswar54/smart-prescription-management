import { useState, useEffect, useCallback } from 'react'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

const DOSAGE_FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops', 'powder', 'other']

const EMPTY_FORM = {
  medicineName: '',
  brandName: '',
  genericName: '',
  strength: '',
  dosageForm: 'tablet',
  manufacturer: '',
  availableQuantity: 0,
  expiryDate: '',
  price: 0,
  prescriptionRequired: false,
}

export default function PharmacyAvailability() {
  const [medicines, setMedicines] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadInventory = useCallback(async () => {
    try {
      setLoading(true)
      const params = {}
      if (search.trim()) params.search = search.trim()
      if (stockFilter) params.stockStatus = stockFilter
      const res = await pharmacyOrderService.getInventory(params)
      setMedicines(res.data?.data?.medicines || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load inventory.')
    } finally {
      setLoading(false)
    }
  }, [search, stockFilter])

  useEffect(() => {
    loadInventory()
  }, [loadInventory])

  function openAdd() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(med) {
    setEditingId(med._id)
    setForm({
      medicineName: med.medicineName || '',
      brandName: med.brandName || '',
      genericName: med.genericName || '',
      strength: med.strength || '',
      dosageForm: med.dosageForm || 'tablet',
      manufacturer: med.manufacturer || '',
      availableQuantity: med.availableQuantity ?? 0,
      expiryDate: med.expiryDate ? med.expiryDate.slice(0, 10) : '',
      price: med.price ?? 0,
      prescriptionRequired: Boolean(med.prescriptionRequired),
    })
    setShowForm(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setFeedback('')
    if (Number(form.availableQuantity) < 0 || Number(form.price) < 0) {
      setError('Quantity and price cannot be negative.')
      return
    }

    try {
      setSaving(true)
      const payload = {
        ...form,
        availableQuantity: Number(form.availableQuantity),
        price: Number(form.price),
        expiryDate: form.expiryDate || null,
      }

      if (editingId) {
        await pharmacyOrderService.updateMedicine(editingId, payload)
        setFeedback('Medicine inventory updated.')
      } else {
        await pharmacyOrderService.addMedicine(payload)
        setFeedback('Medicine added to inventory.')
      }
      setShowForm(false)
      await loadInventory()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save medicine.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeactivate(id) {
    try {
      setError('')
      await pharmacyOrderService.deactivateMedicine(id)
      setFeedback('Medicine removed from active inventory.')
      await loadInventory()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to deactivate medicine.')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Medicine Inventory"
        subtitle="Manage medicine stock, pricing, and expiry dates. Expired medicines are automatically marked unavailable."
        actions={
          <button
            onClick={openAdd}
            className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
          >
            + Add Medicine
          </button>
        }
      />

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-xs font-semibold text-green-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by medicine, brand, generic, or manufacturer..."
          className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-teal-500"
        />
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="">All Stock Statuses</option>
          <option value="IN_STOCK">In Stock</option>
          <option value="LOW_STOCK">Low Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
        </select>
      </div>

      {loading ? (
        <LoadingState message="Loading medicine inventory..." />
      ) : medicines.length === 0 ? (
        <EmptyState
          icon="💊"
          title="No Medicines in Inventory"
          message="Add medicines with stock quantities and prices so you can review and quote patient orders."
          action={{ label: '+ Add Medicine', onClick: openAdd }}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-[10px] uppercase text-gray-500 font-bold">
              <tr>
                <th className="px-4 py-3">Medicine</th>
                <th className="px-4 py-3">Form & Strength</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Price (₹)</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {medicines.map((med) => (
                <tr key={med._id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-gray-900">{med.medicineName}</p>
                    <p className="text-[11px] text-gray-500">
                      {med.brandName || med.genericName || med.manufacturer || '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-gray-700 capitalize">
                    {med.dosageForm} {med.strength ? `• ${med.strength}` : ''}
                  </td>
                  <td className="px-4 py-3 font-bold text-gray-900">{med.availableQuantity}</td>
                  <td className="px-4 py-3 font-semibold text-gray-800">₹{med.price}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {med.expiryDate ? new Date(med.expiryDate).toLocaleDateString() : '—'}
                    {med.isExpired && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                        EXPIRED
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        med.stockStatus === 'IN_STOCK'
                          ? 'bg-green-50 text-green-700'
                          : med.stockStatus === 'LOW_STOCK'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {med.stockStatus.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => openEdit(med)}
                      className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 font-bold text-gray-700"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDeactivate(med._id)}
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 font-bold text-red-700"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Medicine Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">
                {editingId ? 'Edit Medicine' : 'Add Medicine to Inventory'}
              </h3>
              <button type="button" onClick={() => setShowForm(false)} className="text-gray-400 font-bold">
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-gray-700 mb-1">Medicine Name *</label>
                <input
                  type="text"
                  required
                  value={form.medicineName}
                  onChange={(e) => setForm({ ...form, medicineName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Brand Name</label>
                <input
                  type="text"
                  value={form.brandName}
                  onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Generic Name</label>
                <input
                  type="text"
                  value={form.genericName}
                  onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Strength</label>
                <input
                  type="text"
                  value={form.strength}
                  onChange={(e) => setForm({ ...form, strength: e.target.value })}
                  placeholder="e.g., 500mg"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Dosage Form *</label>
                <select
                  value={form.dosageForm}
                  onChange={(e) => setForm({ ...form, dosageForm: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500 capitalize"
                >
                  {DOSAGE_FORMS.map((df) => (
                    <option key={df} value={df}>
                      {df}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Available Quantity *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.availableQuantity}
                  onChange={(e) => setForm({ ...form, availableQuantity: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Price (₹) *</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Manufacturer</label>
                <input
                  type="text"
                  value={form.manufacturer}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={form.prescriptionRequired}
                  onChange={(e) => setForm({ ...form, prescriptionRequired: e.target.checked })}
                  id="rxReq"
                />
                <label htmlFor="rxReq" className="font-semibold text-gray-700">
                  Prescription Required
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Medicine'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
