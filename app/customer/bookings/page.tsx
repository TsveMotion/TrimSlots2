'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface Booking {
  _id: string;
  business: {
    _id: string;
    name: string;
    address: {
      street: string;
      city: string;
      state: string;
    };
    phone: string;
  };
  service: {
    _id: string;
    name: string;
    duration: number;
    price: number;
    category: string;
  };
  staff: {
    _id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'in_progress';
  totalAmount: number;
  bookingReference: string;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  notes?: string;
  createdAt: string;
}

export default function BookingsPage() {
  const { data: session } = useSession();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [statusSummary, setStatusSummary] = useState<any>({});

  useEffect(() => {
    fetchBookings();
  }, [selectedStatus]);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/customer/bookings?status=${selectedStatus}&limit=20`);
      if (response.ok) {
        const data = await response.json();
        setBookings(data.bookings);
        setStatusSummary(data.statusSummary);
      } else {
        throw new Error('Failed to fetch bookings');
      }
    } catch (error) {
      console.error('Error fetching bookings:', error);
      toast.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  const cancelBooking = async (bookingId: string) => {
    if (!confirm('Are you sure you want to cancel this booking?')) {
      return;
    }

    try {
      const response = await fetch(`/api/customer/bookings/${bookingId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'cancelled' }),
      });

      if (response.ok) {
        toast.success('Booking cancelled successfully');
        fetchBookings(); // Refresh the list
      } else {
        throw new Error('Failed to cancel booking');
      }
    } catch (error) {
      console.error('Error cancelling booking:', error);
      toast.error('Failed to cancel booking');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'no_show':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPaymentStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'refunded':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const isUpcoming = (appointmentDate: string, startTime: string) => {
    const appointmentDateTime = new Date(`${appointmentDate}T${startTime}`);
    return appointmentDateTime > new Date();
  };

  const canCancelBooking = (booking: Booking) => {
    const appointmentDateTime = new Date(`${booking.appointmentDate}T${booking.startTime}`);
    const now = new Date();
    const hoursUntilBooking = (appointmentDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    return (
      booking.status === 'confirmed' &&
      hoursUntilBooking > 2 // Can only cancel if more than 2 hours in advance
    );
  };

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Bookings</h1>
            <p className="text-gray-600">View and manage your appointments</p>
          </div>
          <Link
            href="/customer/book"
            className="btn-primary"
          >
            Book New Appointment
          </Link>
        </div>

        {/* Status Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <div
            onClick={() => setSelectedStatus('all')}
            className={`p-4 rounded-lg border cursor-pointer transition-colors ${
              selectedStatus === 'all' 
                ? 'border-primary-300 bg-primary-50' 
                : 'border-gray-200 hover:bg-gray-50'
            }`}
          >
            <div className="text-2xl font-bold text-gray-900">
              {(Object.values(statusSummary) as number[]).reduce((a: number, b: number) => a + b, 0) || 0}
            </div>
            <div className="text-sm text-gray-600">All Bookings</div>
          </div>
          
          {[
            { key: 'confirmed', label: 'Upcoming', color: 'text-blue-600' },
            { key: 'completed', label: 'Completed', color: 'text-green-600' },
            { key: 'cancelled', label: 'Cancelled', color: 'text-red-600' },
            { key: 'in_progress', label: 'In Progress', color: 'text-yellow-600' },
          ].map((status) => (
            <div
              key={status.key}
              onClick={() => setSelectedStatus(status.key)}
              className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                selectedStatus === status.key 
                  ? 'border-primary-300 bg-primary-50' 
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <div className={`text-2xl font-bold ${status.color}`}>
                {statusSummary[status.key] || 0}
              </div>
              <div className="text-sm text-gray-600">{status.label}</div>
            </div>
          ))}
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading bookings...</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3a1 1 0 011-1h6a1 1 0 011 1v4h3a2 2 0 012 2v1a3 3 0 01-3 3h-.5v6a3 3 0 01-3 3H9a3 3 0 01-3-3v-6H5.5a3 3 0 01-3-3V9a2 2 0 012-2h3z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No bookings found</h3>
            <p className="text-gray-600 mb-4">
              {selectedStatus === 'all' 
                ? "You haven't made any bookings yet."
                : `No ${selectedStatus} bookings found.`
              }
            </p>
            <Link href="/customer/book" className="btn-primary">
              Book Your First Appointment
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <div
                key={booking._id}
                className="bg-white rounded-lg shadow-sm border border-gray-200 p-6"
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex-1">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {booking.service.name}
                        </h3>
                        <p className="text-gray-600">
                          at {booking.business.name}
                        </p>
                        <p className="text-sm text-gray-500">
                          {booking.business.address.street}, {booking.business.address.city}
                        </p>
                      </div>
                      <div className="flex flex-col items-end space-y-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}>
                          {booking.status.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getPaymentStatusColor(booking.paymentStatus)}`}>
                          {booking.paymentStatus.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                      <div>
                        <p className="text-sm text-gray-500">Date & Time</p>
                        <p className="font-medium">
                          {formatDate(booking.appointmentDate)}
                        </p>
                        <p className="text-sm text-gray-600">
                          {booking.startTime} - {booking.endTime}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Barber</p>
                        <p className="font-medium">
                          {booking.staff.firstName} {booking.staff.lastName}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Price</p>
                        <p className="font-medium text-lg">£{booking.totalAmount}</p>
                        <p className="text-xs text-gray-500">
                          {booking.service.duration} minutes
                        </p>
                      </div>
                    </div>

                    {booking.notes && (
                      <div className="mb-4">
                        <p className="text-sm text-gray-500">Notes</p>
                        <p className="text-sm text-gray-700">{booking.notes}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-500">
                        Booking Reference: <span className="font-medium">{booking.bookingReference}</span>
                      </div>
                      <div className="flex space-x-2">
                        {isUpcoming(booking.appointmentDate, booking.startTime) && (
                          <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-full">
                            Upcoming
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-4 lg:mt-0 lg:ml-6 flex flex-col space-y-2">
                    {canCancelBooking(booking) && (
                      <button
                        onClick={() => cancelBooking(booking._id)}
                        className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
                      >
                        Cancel Booking
                      </button>
                    )}
                    
                    {booking.status === 'completed' && (
                      <button className="px-4 py-2 text-sm font-medium text-primary-600 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100 transition-colors">
                        Leave Review
                      </button>
                    )}
                    
                    <Link
                      href={`tel:${booking.business.phone}`}
                      className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors text-center"
                    >
                      Call Business
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
