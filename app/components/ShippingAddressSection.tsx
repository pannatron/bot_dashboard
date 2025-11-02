'use client';

import { useState, useEffect } from 'react';

interface ShippingAddress {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  province: string;
  district: string;
  subDistrict: string;
  postalCode: string;
  notes?: string;
  updatedAt?: Date;
}

interface ShippingAddressSectionProps {
  isActive: boolean;
}

export default function ShippingAddressSection({ isActive }: ShippingAddressSectionProps) {
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  
  const [formData, setFormData] = useState<ShippingAddress>({
    recipientName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    province: '',
    district: '',
    subDistrict: '',
    postalCode: '',
    notes: ''
  });

  // โหลดข้อมูลเมื่อเปิด tab
  useEffect(() => {
    if (isActive) {
      fetchShippingAddress();
    }
  }, [isActive]);

  const fetchShippingAddress = async () => {
    try {
      const response = await fetch('/api/user/shipping-address');
      const data = await response.json();
      
      if (data.shippingAddress) {
        setShippingAddress(data.shippingAddress);
        setFormData(data.shippingAddress);
        setIsEditing(false);
      } else {
        setShippingAddress(null);
        setIsEditing(true);
      }
    } catch (error) {
      console.error('Error fetching shipping address:', error);
      setMessage({ type: 'error', text: 'Failed to load shipping address' });
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await fetch('/api/user/shipping-address', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save shipping address');
      }

      setMessage({ type: 'success', text: 'Shipping address saved successfully' });
      setShippingAddress(data.shippingAddress);
      setIsEditing(false);
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    if (shippingAddress) {
      setFormData(shippingAddress);
    }
    setIsEditing(true);
    setMessage({ type: '', text: '' });
  };

  const handleCancel = () => {
    if (shippingAddress) {
      setFormData(shippingAddress);
      setIsEditing(false);
    }
    setMessage({ type: '', text: '' });
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete your shipping address?')) {
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await fetch('/api/user/shipping-address', {
        method: 'DELETE'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete shipping address');
      }

      setMessage({ type: 'success', text: 'Shipping address deleted successfully' });
      setShippingAddress(null);
      setIsEditing(true);
      setFormData({
        recipientName: '',
        phone: '',
        addressLine1: '',
        addressLine2: '',
        province: '',
        district: '',
        subDistrict: '',
        postalCode: '',
        notes: ''
      });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-800/50 p-6 rounded-xl shadow-lg border border-gray-700">
      <h3 className="text-lg font-semibold mb-4 text-blue-300 flex items-center">
        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        Shipping Address
      </h3>

      {message.text && (
        <div 
          className={`mb-4 p-4 rounded-lg ${
            message.type === 'error' 
              ? 'bg-red-900/20 text-red-300 border border-red-800' 
              : 'bg-green-900/20 text-green-300 border border-green-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {!isEditing && shippingAddress ? (
        // View Mode - แสดงข้อมูล
        <div className="space-y-4">
          <div className="bg-gray-700/30 rounded-lg p-4 border border-gray-600">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-400 mb-1">Recipient Name</p>
                <p className="text-white font-medium">{shippingAddress.recipientName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-400 mb-1">Phone Number</p>
                <p className="text-white font-medium">{shippingAddress.phone}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-sm text-gray-400 mb-1">Address</p>
                <p className="text-white">
                  {shippingAddress.addressLine1}
                  {shippingAddress.addressLine2 && <><br />{shippingAddress.addressLine2}</>}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-400 mb-1">Sub-district / Tambol</p>
                <p className="text-white">{shippingAddress.subDistrict}</p>
              </div>
              <div>
                <p className="text-sm text-gray-400 mb-1">District / Amphoe</p>
                <p className="text-white">{shippingAddress.district}</p>
              </div>
              <div>
                <p className="text-sm text-gray-400 mb-1">Province</p>
                <p className="text-white">{shippingAddress.province}</p>
              </div>
              <div>
                <p className="text-sm text-gray-400 mb-1">Postal Code</p>
                <p className="text-white">{shippingAddress.postalCode}</p>
              </div>
              {shippingAddress.notes && (
                <div className="md:col-span-2">
                  <p className="text-sm text-gray-400 mb-1">Notes</p>
                  <p className="text-white">{shippingAddress.notes}</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleEdit}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-500 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Edit Address
            </button>
            <button
              onClick={handleDelete}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-red-600 text-white font-medium hover:bg-red-500 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Deleting...' : 'Delete Address'}
            </button>
          </div>
        </div>
      ) : (
        // Edit/Create Mode - แสดงฟอร์ม
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="recipientName" className="block text-sm font-medium text-gray-300 mb-1">
                Recipient Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="recipientName"
                name="recipientName"
                value={formData.recipientName}
                onChange={handleInputChange}
                className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-300 mb-1">
                Phone Number <span className="text-red-400">*</span>
              </label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="addressLine1" className="block text-sm font-medium text-gray-300 mb-1">
              Address Line 1 <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              id="addressLine1"
              name="addressLine1"
              value={formData.addressLine1}
              onChange={handleInputChange}
              placeholder="House/Building number, Street name"
              className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          <div>
            <label htmlFor="addressLine2" className="block text-sm font-medium text-gray-300 mb-1">
              Address Line 2 <span className="text-gray-500">(Optional)</span>
            </label>
            <input
              type="text"
              id="addressLine2"
              name="addressLine2"
              value={formData.addressLine2}
              onChange={handleInputChange}
              placeholder="Additional address information"
              className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="subDistrict" className="block text-sm font-medium text-gray-300 mb-1">
                Sub-district / Tambol <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="subDistrict"
                name="subDistrict"
                value={formData.subDistrict}
                onChange={handleInputChange}
                className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label htmlFor="district" className="block text-sm font-medium text-gray-300 mb-1">
                District / Amphoe <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="district"
                name="district"
                value={formData.district}
                onChange={handleInputChange}
                className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label htmlFor="province" className="block text-sm font-medium text-gray-300 mb-1">
                Province <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="province"
                name="province"
                value={formData.province}
                onChange={handleInputChange}
                className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label htmlFor="postalCode" className="block text-sm font-medium text-gray-300 mb-1">
                Postal Code <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                id="postalCode"
                name="postalCode"
                value={formData.postalCode}
                onChange={handleInputChange}
                maxLength={5}
                className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-300 mb-1">
              Notes <span className="text-gray-500">(Optional)</span>
            </label>
            <textarea
              id="notes"
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows={3}
              placeholder="Delivery instructions, landmarks, etc."
              className="w-full px-4 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-500 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Save Address'}
            </button>
            
            {shippingAddress && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-gray-600 text-white font-medium hover:bg-gray-500 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}