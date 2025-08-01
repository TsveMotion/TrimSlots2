'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';

interface StaffMember {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  totalBookings?: number;
  completedBookings?: number;
  totalRevenue?: number;
  averageRating?: number;
  commissionType?: 'percentage' | 'fixed' | 'full';
  commissionPercentage?: number;
  fixedCommission?: number;
  balance?: number;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    sortCode: string;
  };
}

interface StaffStats {
  totalStaff: number;
  activeStaff: number;
  totalRevenue: number;
  averageRating: number;
  topPerformer: StaffMember | null;
}

export default function BusinessStaff() {
  const { data: session } = useSession();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffStats, setStaffStats] = useState<StaffStats>({
    totalStaff: 0,
    activeStaff: 0,
    totalRevenue: 0,
    averageRating: 0,
    topPerformer: null
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCommissionModal, setShowCommissionModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [staffClients, setStaffClients] = useState<any[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [businessCommission, setBusinessCommission] = useState({
    platformFeePercentage: 5, // 5% for superadmin
    defaultStaffCommissionType: 'percentage',
    defaultStaffCommissionPercentage: 50,
    defaultStaffFixedCommission: 0
  });
  const [newStaff, setNewStaff] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    role: 'staff',
    commissionType: 'percentage',
    commissionPercentage: 50,
    fixedCommission: 0
  });

  useEffect(() => {
    fetchStaff();
    fetchStaffStats();
  }, []);

  const fetchStaff = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/business/staff');
      if (response.ok) {
        const data = await response.json();
        setStaff(data.staff || []);
      }
    } catch (error) {
      console.error('Error fetching staff:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStaffStats = async () => {
    try {
      const response = await fetch('/api/business/staff/stats');
      if (response.ok) {
        const data = await response.json();
        setStaffStats(data);
      }
    } catch (error) {
      console.error('Error fetching staff stats:', error);
    }
  };

  const addStaffMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/business/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStaff),
      });
      
      if (response.ok) {
        setShowAddModal(false);
        setNewStaff({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          password: '',
          role: 'staff',
          commissionType: 'percentage',
          commissionPercentage: 50,
          fixedCommission: 0
        });
        fetchStaff();
      }
    } catch (error) {
      console.error('Error adding staff member:', error);
    }
  };

  const toggleStaffStatus = async (staffId: string, isActive: boolean) => {
    try {
      const response = await fetch(`/api/business/staff/${staffId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !isActive }),
      });
      
      if (response.ok) {
        fetchStaff();
      }
    } catch (error) {
      console.error('Error updating staff status:', error);
    }
  };

  const deleteStaff = async (staffId: string) => {
    try {
      const response = await fetch(`/api/business/staff/${staffId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        setShowDeleteModal(false);
        setSelectedStaff(null);
        fetchStaff();
      }
    } catch (error) {
      console.error('Error deleting staff member:', error);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      alert('Passwords do not match');
      return;
    }
    if (!selectedStaff) return;

    try {
      const response = await fetch(`/api/business/staff/${selectedStaff._id}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword }),
      });
      
      if (response.ok) {
        setShowPasswordModal(false);
        setNewPassword('');
        setConfirmPassword('');
        setSelectedStaff(null);
        alert('Password updated successfully');
      }
    } catch (error) {
      console.error('Error changing password:', error);
    }
  };

  const viewStaffDetails = async (staff: StaffMember) => {
    setSelectedStaff(staff);
    setShowDetailModal(true);
    
    // Fetch staff's clients/bookings
    try {
      const response = await fetch(`/api/business/staff/${staff._id}/clients`);
      if (response.ok) {
        const data = await response.json();
        setStaffClients(data.clients || []);
      }
    } catch (error) {
      console.error('Error fetching staff clients:', error);
      setStaffClients([]);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
          <p className="text-gray-600">Manage your team members</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
        >
          Add Staff Member
        </button>
      </div>

      {/* Staff Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {staff.map((member) => (
          <div key={member._id} className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 font-semibold text-lg">
                    {member.firstName[0]}{member.lastName[0]}
                  </span>
                </div>
                <div className="ml-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    {member.firstName} {member.lastName}
                  </h3>
                  <p className="text-sm text-gray-500 capitalize">{member.role}</p>
                </div>
              </div>
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                member.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}>
                {member.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center text-sm text-gray-600">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                {member.email}
              </div>
              <div className="flex items-center text-sm text-gray-600">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                {member.phone}
              </div>
              <div className="flex items-center text-sm text-gray-600">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Joined {new Date(member.createdAt).toLocaleDateString()}
              </div>
            </div>

            <div className="mt-4 flex gap-2 flex-wrap">
              <button
                onClick={() => viewStaffDetails(member)}
                className="px-3 py-1 text-xs bg-blue-100 text-blue-800 rounded-md hover:bg-blue-200"
              >
                View Details
              </button>
              <button
                onClick={() => {
                  setSelectedStaff(member);
                  setShowPasswordModal(true);
                }}
                className="px-3 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-md hover:bg-yellow-200"
              >
                Change Password
              </button>
              <button
                onClick={() => toggleStaffStatus(member._id, member.isActive)}
                className={`px-3 py-1 text-xs rounded-md ${
                  member.isActive 
                    ? 'bg-red-100 text-red-800 hover:bg-red-200' 
                    : 'bg-green-100 text-green-800 hover:bg-green-200'
                }`}
              >
                {member.isActive ? 'Deactivate' : 'Activate'}
              </button>
              <button
                onClick={() => {
                  setSelectedStaff(member);
                  setShowDeleteModal(true);
                }}
                className="px-3 py-1 text-xs bg-red-100 text-red-800 rounded-md hover:bg-red-200"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {staff.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-1">No staff members</h3>
          <p className="text-gray-600">Add your first staff member to get started.</p>
        </div>
      )}

      {/* Staff Details Modal */}
      {showDetailModal && selectedStaff && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-4xl w-full p-6 max-h-screen overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-medium text-gray-900">Staff Details</h3>
              <button
                onClick={() => {
                  setShowDetailModal(false);
                  setSelectedStaff(null);
                  setStaffClients([]);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Staff Information */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Personal Information</h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-500">Name:</span>
                    <p className="text-gray-900">{selectedStaff.firstName} {selectedStaff.lastName}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Email:</span>
                    <p className="text-gray-900">{selectedStaff.email}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Phone:</span>
                    <p className="text-gray-900">{selectedStaff.phone}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Role:</span>
                    <p className="text-gray-900 capitalize">{selectedStaff.role}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Status:</span>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      selectedStaff.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {selectedStaff.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Joined:</span>
                    <p className="text-gray-900">{new Date(selectedStaff.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                
                {/* Commission Information */}
                <h4 className="text-lg font-medium text-gray-900 mt-6 mb-4">Commission Settings</h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-500">Commission Type:</span>
                    <p className="text-gray-900 capitalize">{selectedStaff.commissionType || 'percentage'}</p>
                  </div>
                  {selectedStaff.commissionType === 'percentage' && (
                    <div>
                      <span className="text-sm font-medium text-gray-500">Commission Percentage:</span>
                      <p className="text-gray-900">{selectedStaff.commissionPercentage || 50}%</p>
                    </div>
                  )}
                  {selectedStaff.commissionType === 'fixed' && (
                    <div>
                      <span className="text-sm font-medium text-gray-500">Fixed Commission:</span>
                      <p className="text-gray-900">£{selectedStaff.fixedCommission || 0}</p>
                    </div>
                  )}
                  {selectedStaff.commissionType === 'full' && (
                    <div>
                      <span className="text-sm font-medium text-gray-500">Commission:</span>
                      <p className="text-gray-900">100% of service price</p>
                    </div>
                  )}
                  <div>
                    <span className="text-sm font-medium text-gray-500">Current Balance:</span>
                    <p className="text-gray-900">£{selectedStaff.balance || 0}</p>
                  </div>
                  <div className="pt-2">
                    <button
                      onClick={() => {
                        setShowCommissionModal(true);
                      }}
                      className="px-3 py-1 text-xs bg-blue-100 text-blue-800 rounded-md hover:bg-blue-200"
                    >
                      Edit Commission Settings
                    </button>
                    <button
                      onClick={() => {
                        setShowWithdrawModal(true);
                      }}
                      className="ml-2 px-3 py-1 text-xs bg-green-100 text-green-800 rounded-md hover:bg-green-200"
                    >
                      Process Withdrawal
                    </button>
                  </div>
                </div>
              </div>
              
              {/* Staff Clients/Bookings */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Recent Clients & Bookings</h4>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {staffClients.length > 0 ? (
                    staffClients.map((client, index) => (
                      <div key={index} className="bg-white p-3 rounded border">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-gray-900">{client.customerName}</p>
                            <p className="text-sm text-gray-600">{client.customerEmail}</p>
                            <p className="text-sm text-gray-500">{client.serviceName}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-gray-900">£{client.amount}</p>
                            <p className="text-xs text-gray-500">
                              {new Date(client.appointmentDate).toLocaleDateString()}
                            </p>
                            <span className={`inline-flex px-2 py-1 text-xs rounded-full ${
                              client.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                              client.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                              client.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {client.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 text-center py-4">No bookings found for this staff member.</p>
                  )}
                </div>
                
                {/* Revenue Breakdown */}
                <h4 className="text-lg font-medium text-gray-900 mt-6 mb-4">Revenue Breakdown</h4>
                <div className="bg-white p-4 rounded-lg border">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">Total Revenue</p>
                      <p className="text-lg font-medium">£{selectedStaff.totalRevenue || 0}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Completed Bookings</p>
                      <p className="text-lg font-medium">{selectedStaff.completedBookings || 0}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Staff Earnings</p>
                      <p className="text-lg font-medium">£{selectedStaff.balance || 0}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Business Share</p>
                      <p className="text-lg font-medium">£{(selectedStaff.totalRevenue || 0) - (selectedStaff.balance || 0)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showPasswordModal && selectedStaff && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Change Password for {selectedStaff.firstName} {selectedStaff.lastName}
            </h3>
            <form onSubmit={changePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                  minLength={6}
                  placeholder="Enter new password"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Confirm Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                  minLength={6}
                  placeholder="Confirm new password"
                />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(false);
                    setNewPassword('');
                    setConfirmPassword('');
                    setSelectedStaff(null);
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedStaff && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center mr-3">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-medium text-gray-900">Delete Staff Member</h3>
                <p className="text-sm text-gray-500">This action cannot be undone.</p>
              </div>
            </div>
            
            <p className="text-gray-700 mb-6">
              Are you sure you want to delete <strong>{selectedStaff.firstName} {selectedStaff.lastName}</strong>? 
              This will permanently remove their access and all associated data.
            </p>
            
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setSelectedStaff(null);
                }}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteStaff(selectedStaff._id)}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Delete Staff Member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Add Staff Member</h3>
            <form onSubmit={addStaffMember} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">First Name</label>
                <input
                  type="text"
                  value={newStaff.firstName}
                  onChange={(e) => setNewStaff({ ...newStaff, firstName: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Last Name</label>
                <input
                  type="text"
                  value={newStaff.lastName}
                  onChange={(e) => setNewStaff({ ...newStaff, lastName: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <input
                  type="email"
                  value={newStaff.email}
                  onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Phone</label>
                <input
                  type="tel"
                  value={newStaff.phone}
                  onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Password</label>
                <input
                  type="password"
                  value={newStaff.password}
                  onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                  minLength={6}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Commission Type</label>
                <select
                  value={newStaff.commissionType}
                  onChange={(e) => setNewStaff({ ...newStaff, commissionType: e.target.value as 'percentage' | 'fixed' | 'full' })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                >
                  <option value="percentage">Percentage of Service</option>
                  <option value="fixed">Fixed Amount per Service</option>
                  <option value="full">Full Service Amount</option>
                </select>
              </div>
              {newStaff.commissionType === 'percentage' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Commission Percentage (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={newStaff.commissionPercentage}
                    onChange={(e) => setNewStaff({ ...newStaff, commissionPercentage: parseInt(e.target.value) || 0 })}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  />
                </div>
              )}
              {newStaff.commissionType === 'fixed' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Fixed Commission Amount (£)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newStaff.fixedCommission}
                    onChange={(e) => setNewStaff({ ...newStaff, fixedCommission: parseFloat(e.target.value) || 0 })}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  />
                </div>
              )}
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Add Staff Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Commission Settings Modal */}
      {showCommissionModal && selectedStaff && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Edit Commission Settings for {selectedStaff.firstName} {selectedStaff.lastName}
            </h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              // Update staff commission settings
              const updateCommission = async () => {
                try {
                  const response = await fetch(`/api/business/staff/${selectedStaff._id}/commission`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      commissionType: selectedStaff.commissionType,
                      commissionPercentage: selectedStaff.commissionPercentage,
                      fixedCommission: selectedStaff.fixedCommission
                    }),
                  });
                  
                  if (response.ok) {
                    setShowCommissionModal(false);
                    fetchStaff();
                  }
                } catch (error) {
                  console.error('Error updating commission settings:', error);
                }
              };
              updateCommission();
            }} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Commission Type</label>
                <select
                  value={selectedStaff.commissionType || 'percentage'}
                  onChange={(e) => setSelectedStaff({ 
                    ...selectedStaff, 
                    commissionType: e.target.value as 'percentage' | 'fixed' | 'full' 
                  })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                >
                  <option value="percentage">Percentage of Service</option>
                  <option value="fixed">Fixed Amount per Service</option>
                  <option value="full">Full Service Amount</option>
                </select>
              </div>
              {selectedStaff.commissionType === 'percentage' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Commission Percentage (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={selectedStaff.commissionPercentage || 50}
                    onChange={(e) => setSelectedStaff({ 
                      ...selectedStaff, 
                      commissionPercentage: parseInt(e.target.value) || 0 
                    })}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  />
                </div>
              )}
              {selectedStaff.commissionType === 'fixed' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Fixed Commission Amount (£)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={selectedStaff.fixedCommission || 0}
                    onChange={(e) => setSelectedStaff({ 
                      ...selectedStaff, 
                      fixedCommission: parseFloat(e.target.value) || 0 
                    })}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  />
                </div>
              )}
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowCommissionModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Update Commission
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Withdrawal Modal */}
      {showWithdrawModal && selectedStaff && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Process Withdrawal for {selectedStaff.firstName} {selectedStaff.lastName}
            </h3>
            <div className="mb-4 bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-blue-800">Current Balance: <span className="font-medium">£{selectedStaff.balance || 0}</span></p>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              // Process withdrawal
              const processWithdrawal = async () => {
                try {
                  const amount = parseFloat(withdrawAmount);
                  if (isNaN(amount) || amount <= 0 || amount > (selectedStaff.balance || 0)) {
                    alert('Please enter a valid withdrawal amount');
                    return;
                  }
                  
                  const response = await fetch(`/api/business/staff/${selectedStaff._id}/withdraw`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ amount }),
                  });
                  
                  if (response.ok) {
                    setShowWithdrawModal(false);
                    setWithdrawAmount('');
                    fetchStaff();
                    alert(`Successfully processed withdrawal of £${amount} for ${selectedStaff.firstName} ${selectedStaff.lastName}`);
                  }
                } catch (error) {
                  console.error('Error processing withdrawal:', error);
                }
              };
              processWithdrawal();
            }} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Withdrawal Amount (£)</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  max={selectedStaff.balance || 0}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                <select
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-black"
                >
                  <option value="bacs">BACS Transfer</option>
                  <option value="faster_payments">Faster Payments</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowWithdrawModal(false);
                    setWithdrawAmount('');
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
                >
                  Process Withdrawal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Business Commission Settings Modal */}
      <div className="fixed bottom-4 right-4">
        <button
          onClick={() => {
            // Show business commission settings modal
            alert('Business commission settings will be implemented here');
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors flex items-center"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          Business Commission Settings
        </button>
      </div>
    </div>
  );
}
