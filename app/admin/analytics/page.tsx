'use client';

import { useState, useEffect } from 'react';

interface AnalyticsData {
  overview: {
    totalUsers: number;
    totalBusinesses: number;
    totalBookings: number;
    newUsers: number;
    newBusinesses: number;
    newBookings: number;
  };
  distributions: {
    userRoles: Array<{ _id: string; count: number }>;
    businessStatus: Array<{ _id: string; count: number }>;
    bookingStatus: Array<{ _id: string; count: number }>;
  };
  charts: {
    dailyRegistrations: Array<{ _id: string; count: number }>;
    dailyBookings: Array<{ _id: string; count: number }>;
  };
  recent: {
    users: Array<any>;
    businesses: Array<any>;
    bookings: Array<any>;
  };
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('30');

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/analytics?period=${period}`);
      if (!response.ok) {
        throw new Error('Failed to fetch analytics');
      }

      const analyticsData = await response.json();
      setData(analyticsData);
    } catch (error) {
      setError('Failed to load analytics');
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [period]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'superadmin': return 'bg-red-500';
      case 'admin': return 'bg-purple-500';
      case 'business_owner': return 'bg-blue-500';
      case 'staff': return 'bg-green-500';
      case 'customer': return 'bg-gray-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'pending': return 'bg-yellow-500';
      case 'suspended': return 'bg-red-500';
      case 'confirmed': return 'bg-green-500';
      case 'cancelled': return 'bg-red-500';
      case 'completed': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h1>
            <p className="text-gray-600">System overview and statistics</p>
          </div>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last year</option>
          </select>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-blue-100 rounded-lg">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-8.196a13.5 13.5 0 00-11.74 0c-.24.102-.46.254-.62.456a13.5 13.5 0 001.24 18.05c.36.203.79.203 1.15 0a13.5 13.5 0 001.24-18.05c-.16-.202-.38-.354-.62-.456z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{data.overview.totalUsers}</p>
              <p className="text-sm text-green-600">+{data.overview.newUsers} new</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-green-100 rounded-lg">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Businesses</p>
              <p className="text-2xl font-bold text-gray-900">{data.overview.totalBusinesses}</p>
              <p className="text-sm text-green-600">+{data.overview.newBusinesses} new</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-2 bg-purple-100 rounded-lg">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Total Bookings</p>
              <p className="text-2xl font-bold text-gray-900">{data.overview.totalBookings}</p>
              <p className="text-sm text-green-600">+{data.overview.newBookings} new</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts and Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* User Role Distribution */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">User Roles Distribution</h3>
          <div className="space-y-3">
            {data.distributions.userRoles.map((item) => {
              const total = data.distributions.userRoles.reduce((sum, role) => sum + role.count, 0);
              const percentage = Math.round((item.count / total) * 100);
              return (
                <div key={item._id} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className={`w-3 h-3 rounded-full ${getRoleColor(item._id)} mr-3`}></div>
                    <span className="text-sm font-medium text-gray-700 capitalize">
                      {item._id.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center">
                    <span className="text-sm text-gray-500 mr-2">{percentage}%</span>
                    <span className="text-sm font-medium text-gray-900">{item.count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Business Status Distribution */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Business Status Distribution</h3>
          <div className="space-y-3">
            {data.distributions.businessStatus.map((item) => {
              const total = data.distributions.businessStatus.reduce((sum, status) => sum + status.count, 0);
              const percentage = Math.round((item.count / total) * 100);
              return (
                <div key={item._id} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className={`w-3 h-3 rounded-full ${getStatusColor(item._id)} mr-3`}></div>
                    <span className="text-sm font-medium text-gray-700 capitalize">{item._id}</span>
                  </div>
                  <div className="flex items-center">
                    <span className="text-sm text-gray-500 mr-2">{percentage}%</span>
                    <span className="text-sm font-medium text-gray-900">{item.count}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Users */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Users</h3>
          <div className="space-y-3">
            {data.recent.users.map((user) => (
              <div key={user._id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(user.role)} text-white`}>
                  {user.role}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Businesses */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Businesses</h3>
          <div className="space-y-3">
            {data.recent.businesses.map((business) => (
              <div key={business._id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">{business.name}</p>
                  <p className="text-xs text-gray-500">{business.email}</p>
                </div>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(business.status)} text-white`}>
                  {business.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Bookings */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Bookings</h3>
          <div className="space-y-3">
            {data.recent.bookings.map((booking) => (
              <div key={booking._id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {booking.customerId?.firstName} {booking.customerId?.lastName}
                  </p>
                  <p className="text-xs text-gray-500">{booking.businessId?.name}</p>
                </div>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(booking.status)} text-white`}>
                  {booking.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Activity Charts */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Registrations */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Daily User Registrations</h3>
          <div className="space-y-2">
            {data.charts.dailyRegistrations.map((item) => (
              <div key={item._id} className="flex items-center justify-between">
                <span className="text-sm text-gray-600">{item._id}</span>
                <div className="flex items-center">
                  <div 
                    className="bg-blue-500 h-2 rounded mr-2" 
                    style={{ width: `${Math.max(10, (item.count / Math.max(...data.charts.dailyRegistrations.map(d => d.count))) * 100)}px` }}
                  ></div>
                  <span className="text-sm font-medium text-gray-900">{item.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Bookings */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Daily Bookings</h3>
          <div className="space-y-2">
            {data.charts.dailyBookings.map((item) => (
              <div key={item._id} className="flex items-center justify-between">
                <span className="text-sm text-gray-600">{item._id}</span>
                <div className="flex items-center">
                  <div 
                    className="bg-green-500 h-2 rounded mr-2" 
                    style={{ width: `${Math.max(10, (item.count / Math.max(...data.charts.dailyBookings.map(d => d.count))) * 100)}px` }}
                  ></div>
                  <span className="text-sm font-medium text-gray-900">{item.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
