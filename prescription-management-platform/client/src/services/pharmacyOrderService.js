import apiClient from './api'

export const pharmacyOrderService = {
  // --- Patient: Pharmacy Discovery ---
  findPharmacies: (params) => apiClient.get('/patient/pharmacies', { params }),
  getPharmacyDetails: (id) => apiClient.get(`/patient/pharmacies/${id}`),

  // --- Patient: Orders ---
  createOrder: (data) => apiClient.post('/patient/orders', data),
  getMyOrders: (params) => apiClient.get('/patient/orders', { params }),
  getOrderById: (id) => apiClient.get(`/patient/orders/${id}`),
  acceptQuotation: (id) => apiClient.post(`/patient/orders/${id}/accept-quotation`),
  rejectQuotation: (id, data) => apiClient.post(`/patient/orders/${id}/reject-quotation`, data),
  cancelOrder: (id, data) => apiClient.post(`/patient/orders/${id}/cancel`, data),

  // --- Pharmacy: Profile & Notifications ---
  getPharmacyProfile: () => apiClient.get('/pharmacy/profile'),
  updatePharmacyProfile: (data) => apiClient.patch('/pharmacy/profile', data),
  getPharmacyNotifications: () => apiClient.get('/pharmacy/notifications'),
  markPharmacyNotificationRead: (id) => apiClient.patch(`/pharmacy/notifications/${id}/read`),

  // --- Pharmacy: Inventory ---
  getInventory: (params) => apiClient.get('/pharmacy/inventory', { params }),
  getMedicineById: (id) => apiClient.get(`/pharmacy/inventory/${id}`),
  addMedicine: (data) => apiClient.post('/pharmacy/inventory', data),
  updateMedicine: (id, data) => apiClient.patch(`/pharmacy/inventory/${id}`, data),
  deactivateMedicine: (id) => apiClient.delete(`/pharmacy/inventory/${id}`),

  // --- Pharmacy: Orders & Delivery ---
  getPharmacyOrders: (params) => apiClient.get('/pharmacy/orders', { params }),
  getPharmacyOrderById: (id) => apiClient.get(`/pharmacy/orders/${id}`),
  getOrderPrescriptionFile: (id) =>
    apiClient.get(`/pharmacy/orders/${id}/prescription-file`, { responseType: 'blob' }),
  reviewOrder: (id, data) => apiClient.patch(`/pharmacy/orders/${id}/review`, data),
  sendQuotation: (id, data) => apiClient.post(`/pharmacy/orders/${id}/quotation`, data),
  updateOrderStatus: (id, data) => apiClient.patch(`/pharmacy/orders/${id}/status`, data),
  updateDelivery: (id, data) => apiClient.patch(`/pharmacy/orders/${id}/delivery`, data),

  // --- Admin: Order Monitoring ---
  adminListOrders: (params) => apiClient.get('/admin/orders', { params }),
  adminGetOrder: (id) => apiClient.get(`/admin/orders/${id}`),
}
