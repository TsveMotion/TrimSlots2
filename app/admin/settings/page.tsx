'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

interface SystemSettings {
  siteName: string;
  siteDescription: string;
  contactEmail: string;
  allowRegistration: boolean;
  requireEmailVerification: boolean;
  defaultUserRole: string;
  maintenanceMode: boolean;
  maxBusinessesPerOwner: number;
  maxBookingsPerDay: number;
  businessApprovalRequired: boolean;
  enableNotifications: boolean;
  timeZone: string;
  dateFormat: string;
  currency: string;
}

interface SystemStatistics {
  totalUsers: number;
  activeUsers: number;
  totalAdmins: number;
  systemUptime: number;
  nodeVersion: string;
  environment: string;
}

interface SettingsData {
  settings: SystemSettings;
  statistics: SystemStatistics;
}

export default function SettingsPage() {
  const { data: session } = useSession();
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [activeTab, setActiveTab] = useState('general');

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/settings');
      if (!response.ok) {
        throw new Error('Failed to fetch settings');
      }

      const settingsData = await response.json();
      setData(settingsData);
      setSettings(settingsData.settings);
    } catch (error) {
      setError('Failed to load settings');
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSettingsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;

    try {
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'updateSettings',
          ...settings
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update settings');
      }

      const result = await response.json();
      setSuccess(result.message);
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to update settings');
    }
  };

  const handleAction = async (action: string) => {
    try {
      setError('');
      setSuccess('');
      
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || `Failed to execute ${action}`);
      }

      const result = await response.json();
      setSuccess(result.message);
      setTimeout(() => setSuccess(''), 3000);
    } catch (error) {
      setError(error instanceof Error ? error.message : `Failed to execute ${action}`);
    }
  };

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!data || !settings) {
    return (
      <div className="p-6">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          Failed to load settings data
        </div>
      </div>
    );
  }

  const isSuperAdmin = session?.user?.role === 'superadmin';

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">System Settings</h1>
        <p className="text-gray-600">Manage system configuration and preferences</p>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
          {success}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'general', name: 'General' },
            { id: 'security', name: 'Security' },
            { id: 'notifications', name: 'Notifications' },
            { id: 'system', name: 'System' },
            { id: 'maintenance', name: 'Maintenance' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.name}
            </button>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSettingsUpdate} className="bg-white rounded-lg shadow p-6">
            {activeTab === 'general' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">General Settings</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Site Name</label>
                  <input
                    type="text"
                    value={settings.siteName}
                    onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                    disabled={!isSuperAdmin}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Site Description</label>
                  <textarea
                    value={settings.siteDescription}
                    onChange={(e) => setSettings({ ...settings, siteDescription: e.target.value })}
                    disabled={!isSuperAdmin}
                    rows={3}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Contact Email</label>
                  <input
                    type="email"
                    value={settings.contactEmail}
                    onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                    disabled={!isSuperAdmin}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Time Zone</label>
                    <select
                      value={settings.timeZone}
                      onChange={(e) => setSettings({ ...settings, timeZone: e.target.value })}
                      disabled={!isSuperAdmin}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                    >
                      <option value="UTC">UTC</option>
                      <option value="America/New_York">Eastern Time</option>
                      <option value="America/Chicago">Central Time</option>
                      <option value="America/Denver">Mountain Time</option>
                      <option value="America/Los_Angeles">Pacific Time</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700">Currency</label>
                    <select
                      value={settings.currency}
                      onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                      disabled={!isSuperAdmin}
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                    >
                      <option value="GBP">GBP - British Pound</option>
                      <option value="USD">USD - US Dollar</option>
                      <option value="EUR">EUR - Euro</option>
                      <option value="GBP">GBP - British Pound</option>
                      <option value="CAD">CAD - Canadian Dollar</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Security Settings</h3>
                
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.allowRegistration}
                    onChange={(e) => setSettings({ ...settings, allowRegistration: e.target.checked })}
                    disabled={!isSuperAdmin}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  />
                  <label className="ml-2 block text-sm text-gray-900">Allow new user registration</label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.requireEmailVerification}
                    onChange={(e) => setSettings({ ...settings, requireEmailVerification: e.target.checked })}
                    disabled={!isSuperAdmin}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  />
                  <label className="ml-2 block text-sm text-gray-900">Require email verification</label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.businessApprovalRequired}
                    onChange={(e) => setSettings({ ...settings, businessApprovalRequired: e.target.checked })}
                    disabled={!isSuperAdmin}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  />
                  <label className="ml-2 block text-sm text-gray-900">Require business approval</label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Default User Role</label>
                  <select
                    value={settings.defaultUserRole}
                    onChange={(e) => setSettings({ ...settings, defaultUserRole: e.target.value })}
                    disabled={!isSuperAdmin}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  >
                    <option value="customer">Customer</option>
                    <option value="staff">Staff</option>
                    <option value="business_owner">Business Owner</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Notification Settings</h3>
                
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.enableNotifications}
                    onChange={(e) => setSettings({ ...settings, enableNotifications: e.target.checked })}
                    disabled={!isSuperAdmin}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  />
                  <label className="ml-2 block text-sm text-gray-900">Enable notifications</label>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleAction('sendTestEmail')}
                    disabled={!isSuperAdmin}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    Send Test Email
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'system' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">System Limits</h3>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Max Businesses per Owner</label>
                  <input
                    type="number"
                    value={settings.maxBusinessesPerOwner}
                    onChange={(e) => setSettings({ ...settings, maxBusinessesPerOwner: parseInt(e.target.value) })}
                    disabled={!isSuperAdmin}
                    min="1"
                    max="100"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Max Bookings per Day</label>
                  <input
                    type="number"
                    value={settings.maxBookingsPerDay}
                    onChange={(e) => setSettings({ ...settings, maxBookingsPerDay: parseInt(e.target.value) })}
                    disabled={!isSuperAdmin}
                    min="1"
                    max="1000"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                  />
                </div>
              </div>
            )}

            {activeTab === 'maintenance' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Maintenance</h3>
                
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.maintenanceMode}
                    onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                    disabled={!isSuperAdmin}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                  />
                  <label className="ml-2 block text-sm text-gray-900">Enable maintenance mode</label>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleAction('clearCache')}
                    disabled={!isSuperAdmin}
                    className="bg-yellow-600 text-white px-4 py-2 rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 mr-2"
                  >
                    Clear Cache
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => handleAction('backupDatabase')}
                    disabled={!isSuperAdmin}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    Backup Database
                  </button>
                </div>
              </div>
            )}

            {isSuperAdmin && (
              <div className="mt-6">
                <button
                  type="submit"
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Save Settings
                </button>
              </div>
            )}

            {!isSuperAdmin && (
              <div className="mt-6 p-3 bg-yellow-100 border border-yellow-400 rounded">
                <p className="text-sm text-yellow-700">
                  Only super administrators can modify system settings.
                </p>
              </div>
            )}
          </form>
        </div>

        {/* System Statistics */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">System Statistics</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Total Users:</span>
                <span className="text-sm font-medium text-gray-900">{data.statistics.totalUsers}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Active Users:</span>
                <span className="text-sm font-medium text-gray-900">{data.statistics.activeUsers}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Total Admins:</span>
                <span className="text-sm font-medium text-gray-900">{data.statistics.totalAdmins}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">System Uptime:</span>
                <span className="text-sm font-medium text-gray-900">{formatUptime(data.statistics.systemUptime)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Node Version:</span>
                <span className="text-sm font-medium text-gray-900">{data.statistics.nodeVersion}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Environment:</span>
                <span className={`text-sm font-medium ${
                  data.statistics.environment === 'production' ? 'text-green-600' : 'text-yellow-600'
                }`}>
                  {data.statistics.environment}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
            <div className="space-y-2">
              <button
                onClick={fetchSettings}
                className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded"
              >
                🔄 Refresh Settings
              </button>
              {isSuperAdmin && (
                <>
                  <button
                    onClick={() => handleAction('clearCache')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded"
                  >
                    🗑️ Clear System Cache
                  </button>
                  <button
                    onClick={() => handleAction('backupDatabase')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded"
                  >
                    💾 Create Database Backup
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
