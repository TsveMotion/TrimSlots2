'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

interface BusinessSettings {
  business: {
    name: string;
    slug: string;
    email: string;
    phone: string;
    website: string;
    address: {
      street: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
    } | string;
    description: string;
  };
  notifications: {
    emailBookings: boolean;
    emailCancellations: boolean;
    emailReminders: boolean;
    smsReminders: boolean;
  };
  booking: {
    allowOnlineBooking: boolean;
    requireDeposit: boolean;
    depositAmount: number;
    cancellationPolicy: string;
    advanceBookingDays: number;
  };
  operating: {
    timezone: string;
    currency: string;
    language: string;
  };
}

export default function SettingsPage() {
  const { data: session } = useSession();
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/business/settings');
        if (!response.ok) {
          throw new Error('Failed to fetch settings');
        }
        const data = await response.json();
        setSettings(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load settings');
      } finally {
        setLoading(false);
      }
    };

    if (session) {
      fetchSettings();
    }
  }, [session]);

  const updateSettings = (section: keyof BusinessSettings, field: string, value: any) => {
    if (!settings) return;
    
    setSettings({
      ...settings,
      [section]: {
        ...settings[section],
        [field]: value
      }
    });
  };

  const handleSave = async () => {
    if (!settings) return;
    
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch('/api/business/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      });

      if (!response.ok) {
        throw new Error('Failed to save settings');
      }

      setSuccessMessage('Settings saved successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-300 rounded w-1/4 mb-6"></div>
          <div className="space-y-6">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-300 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !settings) {
    return (
      <div className="p-6">
        <div className="text-center text-red-600">
          <p>Error: {error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded text-red-600">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded text-green-600">
          {successMessage}
        </div>
      )}

      <div className="space-y-6">
        {/* Business Information */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Business Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Business Name
              </label>
              <input
                type="text"
                value={settings?.business.name || ''}
                onChange={(e) => updateSettings('business', 'name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Booking Page URL Slug
              </label>
              <div className="flex items-center">
                <span className="text-sm text-gray-500 mr-2">/book/</span>
                <input
                  type="text"
                  value={settings?.business.slug || ''}
                  onChange={(e) => {
                    // Convert to URL-friendly slug format
                    const slug = e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, '-')
                      .replace(/-+/g, '-')
                      .replace(/^-|-$/g, '');
                    updateSettings('business', 'slug', slug);
                  }}
                  placeholder="my-business-name"
                  className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                This will be your booking page URL: {window?.location?.origin || 'https://yoursite.com'}/book/{settings?.business.slug || 'your-slug'}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                value={settings?.business.email || ''}
                onChange={(e) => updateSettings('business', 'email', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={settings?.business.phone || ''}
                onChange={(e) => updateSettings('business', 'phone', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Website
              </label>
              <input
                type="url"
                value={settings?.business.website || ''}
                onChange={(e) => updateSettings('business', 'website', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Street Address"
                  value={typeof settings?.business.address === 'object' ? settings.business.address.street : settings?.business.address || ''}
                  onChange={(e) => {
                    const currentAddress = typeof settings?.business.address === 'object' 
                      ? settings.business.address 
                      : { street: '', city: '', state: '', zipCode: '', country: '' };
                    updateSettings('business', 'address', { ...currentAddress, street: e.target.value });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
                <input
                  type="text"
                  placeholder="City"
                  value={typeof settings?.business.address === 'object' ? settings.business.address.city : ''}
                  onChange={(e) => {
                    const currentAddress = typeof settings?.business.address === 'object' 
                      ? settings.business.address 
                      : { street: '', city: '', state: '', zipCode: '', country: '' };
                    updateSettings('business', 'address', { ...currentAddress, city: e.target.value });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
                <input
                  type="text"
                  placeholder="State/Province"
                  value={typeof settings?.business.address === 'object' ? settings.business.address.state : ''}
                  onChange={(e) => {
                    const currentAddress = typeof settings?.business.address === 'object' 
                      ? settings.business.address 
                      : { street: '', city: '', state: '', zipCode: '', country: '' };
                    updateSettings('business', 'address', { ...currentAddress, state: e.target.value });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
                <input
                  type="text"
                  placeholder="ZIP/Postal Code"
                  value={typeof settings?.business.address === 'object' ? settings.business.address.zipCode : ''}
                  onChange={(e) => {
                    const currentAddress = typeof settings?.business.address === 'object' 
                      ? settings.business.address 
                      : { street: '', city: '', state: '', zipCode: '', country: '' };
                    updateSettings('business', 'address', { ...currentAddress, zipCode: e.target.value });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
                <input
                  type="text"
                  placeholder="Country"
                  value={typeof settings?.business.address === 'object' ? settings.business.address.country : ''}
                  onChange={(e) => {
                    const currentAddress = typeof settings?.business.address === 'object' 
                      ? settings.business.address 
                      : { street: '', city: '', state: '', zipCode: '', country: '' };
                    updateSettings('business', 'address', { ...currentAddress, country: e.target.value });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={settings?.business.description || ''}
                onChange={(e) => updateSettings('business', 'description', e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
          </div>
        </div>

        {/* Notification Settings */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Notification Settings</h2>
          <div className="space-y-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={settings?.notifications.emailBookings || false}
                onChange={(e) => updateSettings('notifications', 'emailBookings', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                Email notifications for new bookings
              </label>
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={settings?.notifications.emailCancellations || false}
                onChange={(e) => updateSettings('notifications', 'emailCancellations', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                Email notifications for cancellations
              </label>
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={settings?.notifications.emailReminders || false}
                onChange={(e) => updateSettings('notifications', 'emailReminders', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                Email appointment reminders
              </label>
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={settings?.notifications.smsReminders || false}
                onChange={(e) => updateSettings('notifications', 'smsReminders', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                SMS appointment reminders
              </label>
            </div>
          </div>
        </div>

        {/* Booking Settings */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Booking Settings</h2>
          <div className="space-y-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={settings?.booking.allowOnlineBooking || false}
                onChange={(e) => updateSettings('booking', 'allowOnlineBooking', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                Allow online booking
              </label>
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={settings?.booking.requireDeposit || false}
                onChange={(e) => updateSettings('booking', 'requireDeposit', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                Require deposit for bookings
              </label>
            </div>
            {settings?.booking.requireDeposit && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Deposit Amount ($)
                </label>
                <input
                  type="number"
                  value={settings.booking.depositAmount || 0}
                  onChange={(e) => updateSettings('booking', 'depositAmount', parseFloat(e.target.value))}
                  className="w-32 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Advance Booking Days
              </label>
              <input
                type="number"
                value={settings?.booking.advanceBookingDays || 30}
                onChange={(e) => updateSettings('booking', 'advanceBookingDays', parseInt(e.target.value))}
                className="w-32 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cancellation Policy
              </label>
              <textarea
                value={settings?.booking.cancellationPolicy || ''}
                onChange={(e) => updateSettings('booking', 'cancellationPolicy', e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                placeholder="Enter your cancellation policy..."
              />
            </div>
          </div>
        </div>

        {/* Operating Settings */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Operating Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timezone
              </label>
              <select
                value={settings?.operating.timezone || 'UTC'}
                onChange={(e) => updateSettings('operating', 'timezone', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              >
                <option value="UTC">UTC</option>
                <option value="America/New_York">Eastern Time</option>
                <option value="America/Chicago">Central Time</option>
                <option value="America/Denver">Mountain Time</option>
                <option value="America/Los_Angeles">Pacific Time</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Currency
              </label>
              <select
                value={settings?.operating.currency || 'GBP'}
                onChange={(e) => updateSettings('operating', 'currency', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              >
                <option value="GBP">GBP (£)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CAD">CAD ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Language
              </label>
              <select
                value={settings?.operating.language || 'en'}
                onChange={(e) => updateSettings('operating', 'language', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              >
                <option value="en">English</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
