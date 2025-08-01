'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

interface BookingPageSettings {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  headerStyle: 'minimal' | 'professional' | 'modern';
  buttonStyle: 'rounded' | 'square' | 'pill';
  showBusinessLogo: boolean;
  customCSS?: string;
  welcomeMessage?: string;
  footerText?: string;
}

export default function BookingCustomization() {
  const { data: session } = useSession();
  const [settings, setSettings] = useState<BookingPageSettings>({
    primaryColor: '#3B82F6',
    secondaryColor: '#6B7280',
    accentColor: '#10B981',
    fontFamily: 'Inter',
    headerStyle: 'professional',
    buttonStyle: 'rounded',
    showBusinessLogo: true,
    welcomeMessage: 'Book your appointment with us',
    footerText: 'Thank you for choosing our services'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/business/booking-settings');
      if (response.ok) {
        const data = await response.json();
        if (data.settings) {
          setSettings(data.settings);
        }
      }
    } catch (error) {
      console.error('Error fetching booking settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/business/booking-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      });

      if (response.ok) {
        alert('Settings saved successfully!');
      } else {
        alert('Failed to save settings');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Error saving settings');
    } finally {
      setSaving(false);
    }
  };

  const handleColorChange = (field: keyof BookingPageSettings, value: string) => {
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const previewUrl = `/book/musclematrix`; // Replace with dynamic business slug when available

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Booking Page Customization</h1>
        <p className="text-gray-600">Customize the appearance of your booking page</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Settings Panel */}
        <div className="space-y-6">
          {/* Color Scheme */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Color Scheme</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Primary Color</label>
                <div className="flex gap-3 items-center">
                  <input
                    type="color"
                    value={settings.primaryColor}
                    onChange={(e) => handleColorChange('primaryColor', e.target.value)}
                    className="w-12 h-10 rounded border border-gray-300"
                  />
                  <input
                    type="text"
                    value={settings.primaryColor}
                    onChange={(e) => handleColorChange('primaryColor', e.target.value)}
                    className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                    placeholder="#3B82F6"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Secondary Color</label>
                <div className="flex gap-3 items-center">
                  <input
                    type="color"
                    value={settings.secondaryColor}
                    onChange={(e) => handleColorChange('secondaryColor', e.target.value)}
                    className="w-12 h-10 rounded border border-gray-300"
                  />
                  <input
                    type="text"
                    value={settings.secondaryColor}
                    onChange={(e) => handleColorChange('secondaryColor', e.target.value)}
                    className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                    placeholder="#6B7280"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Accent Color</label>
                <div className="flex gap-3 items-center">
                  <input
                    type="color"
                    value={settings.accentColor}
                    onChange={(e) => handleColorChange('accentColor', e.target.value)}
                    className="w-12 h-10 rounded border border-gray-300"
                  />
                  <input
                    type="text"
                    value={settings.accentColor}
                    onChange={(e) => handleColorChange('accentColor', e.target.value)}
                    className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                    placeholder="#10B981"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Typography & Style */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Typography & Style</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Font Family</label>
                <select
                  value={settings.fontFamily}
                  onChange={(e) => setSettings(prev => ({ ...prev, fontFamily: e.target.value }))}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                >
                  <option value="Inter">Inter (Modern)</option>
                  <option value="Roboto">Roboto (Clean)</option>
                  <option value="Open Sans">Open Sans (Friendly)</option>
                  <option value="Lato">Lato (Professional)</option>
                  <option value="Poppins">Poppins (Trendy)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Header Style</label>
                <select
                  value={settings.headerStyle}
                  onChange={(e) => setSettings(prev => ({ ...prev, headerStyle: e.target.value as any }))}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                >
                  <option value="minimal">Minimal</option>
                  <option value="professional">Professional</option>
                  <option value="modern">Modern</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Button Style</label>
                <select
                  value={settings.buttonStyle}
                  onChange={(e) => setSettings(prev => ({ ...prev, buttonStyle: e.target.value as any }))}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                >
                  <option value="rounded">Rounded</option>
                  <option value="square">Square</option>
                  <option value="pill">Pill</option>
                </select>
              </div>
            </div>
          </div>

          {/* Content Customization */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Content</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Welcome Message</label>
                <input
                  type="text"
                  value={settings.welcomeMessage || ''}
                  onChange={(e) => setSettings(prev => ({ ...prev, welcomeMessage: e.target.value }))}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                  placeholder="Book your appointment with us"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-900 mb-2">Footer Text</label>
                <input
                  type="text"
                  value={settings.footerText || ''}
                  onChange={(e) => setSettings(prev => ({ ...prev, footerText: e.target.value }))}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-900"
                  placeholder="Thank you for choosing our services"
                />
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="showBusinessLogo"
                  checked={settings.showBusinessLogo}
                  onChange={(e) => setSettings(prev => ({ ...prev, showBusinessLogo: e.target.checked }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="showBusinessLogo" className="ml-2 block text-sm text-gray-900">
                  Show Business Logo
                </label>
              </div>
            </div>
          </div>

          {/* Advanced Customization */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Advanced</h3>
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-2">Custom CSS</label>
              <textarea
                value={settings.customCSS || ''}
                onChange={(e) => setSettings(prev => ({ ...prev, customCSS: e.target.value }))}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm h-32 text-gray-900"
                placeholder="/* Add your custom CSS here */"
              />
              <p className="text-xs text-gray-500 mt-2">
                Advanced users can add custom CSS to further customize the booking page
              </p>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex gap-4">
            <button
              onClick={saveSettings}
              disabled={saving}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 border"
            >
              Preview Booking Page
            </a>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Preview</h3>
          <div className="border rounded-lg overflow-hidden" style={{ height: '600px' }}>
            <iframe
              src={previewUrl}
              className="w-full h-full"
              style={{
                filter: `hue-rotate(${settings.primaryColor === '#3B82F6' ? '0' : '30'}deg)`
              }}
            />
          </div>
          <p className="text-xs text-gray-500 mt-2">
            This is a live preview of your booking page. Changes may take a moment to reflect.
          </p>
        </div>
      </div>
    </div>
  );
}
