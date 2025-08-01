'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

interface AnalyticsData {
  revenue: {
    total: number;
    thisMonth: number;
    lastMonth: number;
    growth: number;
  };
  bookings: {
    total: number;
    thisMonth: number;
    completed: number;
    cancelled: number;
  };
  customers: {
    total: number;
    new: number;
    returning: number;
    retention: number;
  };
  services: {
    mostPopular: string;
    totalServices: number;
    averagePrice: number;
  };
  chartData: {
    labels: string[];
    revenue: number[];
    bookings: number[];
  };
}

export default function AnalyticsPage() {
  const { data: session } = useSession();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const response = await fetch('/api/business/analytics');
        if (!response.ok) {
          throw new Error('Failed to fetch analytics');
        }
        const data = await response.json();
        setAnalytics(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };

    if (session) {
      fetchAnalytics();
    }
  }, [session]);

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-300 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-300 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !analytics) {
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
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Analytics</h1>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Total Revenue</h3>
          <p className="text-2xl font-bold text-gray-900">£{analytics.revenue.total}</p>
          <p className={`text-sm ${analytics.revenue.growth >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {analytics.revenue.growth >= 0 ? '+' : ''}{analytics.revenue.growth}% from last month
          </p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Total Bookings</h3>
          <p className="text-2xl font-bold text-gray-900">{analytics.bookings.total}</p>
          <p className="text-sm text-gray-600">{analytics.bookings.completed} completed</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Total Customers</h3>
          <p className="text-2xl font-bold text-gray-900">{analytics.customers.total}</p>
          <p className="text-sm text-green-600">{analytics.customers.new} new this month</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Customer Retention</h3>
          <p className="text-2xl font-bold text-gray-900">{analytics.customers.retention}%</p>
          <p className="text-sm text-gray-600">{analytics.customers.returning} returning customers</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Revenue Trend</h3>
          <div className="h-64 flex items-end justify-between space-x-2">
            {analytics.chartData.revenue.map((value, index) => (
              <div key={index} className="flex flex-col items-center">
                <div 
                  className="bg-blue-500 w-8 rounded-t"
                  style={{ height: `${(value / Math.max(...analytics.chartData.revenue)) * 200}px` }}
                ></div>
                <span className="text-xs text-gray-500 mt-2">
                  {analytics.chartData.labels[index]}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Bookings Trend</h3>
          <div className="h-64 flex items-end justify-between space-x-2">
            {analytics.chartData.bookings.map((value, index) => (
              <div key={index} className="flex flex-col items-center">
                <div 
                  className="bg-green-500 w-8 rounded-t"
                  style={{ height: `${(value / Math.max(...analytics.chartData.bookings)) * 200}px` }}
                ></div>
                <span className="text-xs text-gray-500 mt-2">
                  {analytics.chartData.labels[index]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Additional Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Service Performance</h3>
          <div className="space-y-3">
            <div>
              <span className="text-sm text-gray-500">Most Popular Service</span>
              <p className="font-medium">{analytics.services.mostPopular}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Total Services</span>
              <p className="font-medium">{analytics.services.totalServices}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Average Price</span>
              <p className="font-medium">${analytics.services.averagePrice}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Monthly Breakdown</h3>
          <div className="space-y-3">
            <div>
              <span className="text-sm text-gray-500">This Month Revenue</span>
              <p className="font-medium">£{analytics.revenue.thisMonth}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Last Month Revenue</span>
              <p className="font-medium">£{analytics.revenue.lastMonth}</p>
            </div>
            <div>
              <span className="text-sm text-gray-500">Bookings This Month</span>
              <p className="font-medium">{analytics.bookings.thisMonth}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-2">
            <button className="w-full px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">
              Export Report
            </button>
            <button className="w-full px-4 py-2 text-sm bg-gray-200 text-gray-800 rounded hover:bg-gray-300">
              View Detailed Analytics
            </button>
            <button className="w-full px-4 py-2 text-sm bg-gray-200 text-gray-800 rounded hover:bg-gray-300">
              Schedule Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
