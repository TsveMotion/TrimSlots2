'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';

interface Payout {
  id: string;
  date: string;
  amount: number;
  status: string;
  method: string;
}

interface CompletedBooking {
  _id: string;
  serviceName: string;
  appointmentDate: string;
  appointmentEndTime: string;
  amount: number;
  customerName: string;
  status: 'pending' | 'available';
}

interface BankDetails {
  bankName: string;
  accountNumber: string;
  sortCode: string;
}

interface PayoutData {
  totalEarnings: number;
  pendingEarnings: number;
  availableEarnings: number;
  pendingPayout: number;
  monthlyEarnings: number[];
  recentPayouts: Payout[];
  completedBookings: CompletedBooking[];
  bankDetails?: BankDetails;
  payoutSchedule?: string;
}

export default function StaffPayouts() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  // Bank account validation functions
  const validateSortCode = (sortCode: string): boolean => {
    // UK sort code format: XX-XX-XX or XXXXXX
    const cleaned = sortCode.replace(/[-\s]/g, '');
    return /^\d{6}$/.test(cleaned);
  };

  const validateAccountNumber = (accountNumber: string): boolean => {
    // UK account number: 8 digits
    const cleaned = accountNumber.replace(/[^\d]/g, '');
    return /^\d{8}$/.test(cleaned);
  };

  const validateBankName = (bankName: string): boolean => {
    return bankName.trim().length >= 2;
  };

  const validateBankDetails = () => {
    const errors: {[key: string]: string} = {};

    if (!validateBankName(bankDetails.bankName)) {
      errors.bankName = 'Bank name must be at least 2 characters long';
    }

    if (!validateSortCode(bankDetails.sortCode)) {
      errors.sortCode = 'Sort code must be 6 digits (format: XX-XX-XX)';
    }

    if (!validateAccountNumber(bankDetails.accountNumber)) {
      errors.accountNumber = 'Account number must be 8 digits';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };
  const [editingBank, setEditingBank] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [bankDetails, setBankDetails] = useState({
    bankName: '',
    accountNumber: '',
    sortCode: ''
  });
  const [payoutSchedule, setPayoutSchedule] = useState('Monthly (28th of each month)');
  const [payoutData, setPayoutData] = useState<PayoutData>({
    totalEarnings: 0,
    pendingEarnings: 0,
    availableEarnings: 0,
    pendingPayout: 0,
    monthlyEarnings: Array(12).fill(0),
    recentPayouts: [],
    completedBookings: []
  });
  const [activeTab, setActiveTab] = useState('earnings');

  useEffect(() => {
    const fetchPayoutData = async () => {
      try {
        const response = await fetch('/api/staff/payouts');
        if (!response.ok) {
          throw new Error('Failed to fetch payout data');
        }
        const data = await response.json();
        setPayoutData(data);
        
        // Set bank details if available
        if (data.bankDetails) {
          setBankDetails({
            bankName: data.bankDetails.bankName || '',
            accountNumber: data.bankDetails.accountNumber || '',
            sortCode: data.bankDetails.sortCode || ''
          });
        }
        
        // Set payout schedule if available
        if (data.payoutSchedule) {
          setPayoutSchedule(data.payoutSchedule);
        }
      } catch (error) {
        console.error('Error fetching payout data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (session) {
      fetchPayoutData();
    }
  }, [session]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP'
    }).format(amount);
  };
  
  const handleUpdateBankDetails = async () => {
    try {
      // Validate bank details before saving
      if (!validateBankDetails()) {
        setSaving(false);
        return;
      }

      setSaving(true);
    console.log('Sending bank details:', {
      bankName: bankDetails.bankName,
      accountNumber: bankDetails.accountNumber,
      sortCode: bankDetails.sortCode
    });

    const response = await fetch('/api/staff/payouts', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        bankName: bankDetails.bankName.trim(),
        accountNumber: bankDetails.accountNumber.trim(),
        sortCode: bankDetails.sortCode.trim()
      }),
    });

    const data = await response.json();
    
    if (response.ok) {
      setEditingBank(false);
      setValidationErrors({}); // Clear any validation errors
      // Refresh the page to reload data
      window.location.reload();
      alert('Bank details updated successfully!');
    } else {
      console.error('Failed to update bank details - Response:', data);
      
      // Handle validation errors from backend
      if (data.details) {
        if (Array.isArray(data.details)) {
          // If details is an array of error messages
          alert(`Validation failed:\n${data.details.join('\n')}`);
        } else if (typeof data.details === 'object') {
          // If details is an object with field-specific errors
          const newErrors: {[key: string]: string} = {};
          if (data.details.bankName) newErrors.bankName = data.details.bankName;
          if (data.details.accountNumber) newErrors.accountNumber = data.details.accountNumber;
          if (data.details.sortCode) newErrors.sortCode = data.details.sortCode;
          setValidationErrors(newErrors);
        }
      } else {
        alert(`Error: ${data.error || 'Failed to update bank details'}`);
      }
    }
  } catch (error) {
    console.error('Error updating bank details:', error);
    alert('Network error: Failed to update bank details');
  } finally {
    setSaving(false);
  }
};
  
  const handleWithdraw = async () => {
    try {
      setWithdrawing(true);
      const response = await fetch('/api/staff/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: payoutData.availableEarnings }),
      });
      
      if (response.ok) {
        const data = await response.json();
        // Update the local state with the new payout data
        setPayoutData(prev => ({
          ...prev,
          pendingPayout: 0,
          recentPayouts: [data.payout, ...prev.recentPayouts]
        }));
      } else {
        console.error('Failed to process withdrawal');
      }
    } catch (error) {
      console.error('Error processing withdrawal:', error);
    } finally {
      setWithdrawing(false);
    }
  };

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white p-6 rounded-lg shadow">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-8 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
          <div className="bg-white p-6 rounded-lg shadow mb-8">
            <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
            <div className="h-32 bg-gray-200 rounded w-full"></div>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex justify-between">
                  <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/6"></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Payouts</h1>
        <p className="text-gray-600 mt-1">Manage your earnings and payment history</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center">
            <div className="p-3 bg-blue-100 rounded-full">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-black">Total Earnings</p>
              <p className="text-2xl font-bold text-black">{formatCurrency(payoutData.totalEarnings)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-black">Available Balance</h2>
          </div>
          <div className="text-3xl font-bold text-green-600 mb-2">
            {formatCurrency(payoutData.pendingPayout)}
          </div>
          <p className="text-sm text-black">Ready for withdrawal</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-black">Pending Earnings</h2>
          </div>
          <div className="text-3xl font-bold text-orange-600 mb-2">
            {formatCurrency(payoutData.pendingEarnings || 0)}
          </div>
          <p className="text-sm text-black">Waiting for appointment completion</p>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center">
            <div className="p-3 bg-purple-100 rounded-full">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Completed Services</p>
              <p className="text-2xl font-bold text-gray-900">{payoutData.completedBookings.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="border-b">
          <nav className="flex -mb-px">
            <button
              onClick={() => setActiveTab('earnings')}
              className={`py-4 px-6 font-medium text-sm ${
                activeTab === 'earnings'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Earnings
            </button>
            <button
              onClick={() => setActiveTab('payouts')}
              className={`py-4 px-6 font-medium text-sm ${
                activeTab === 'payouts'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Payout History
            </button>
            <button
              onClick={() => setActiveTab('services')}
              className={`py-4 px-6 font-medium text-sm ${
                activeTab === 'services'
                  ? 'border-b-2 border-blue-500 text-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Completed Services
            </button>
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'earnings' && (
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Monthly Earnings</h3>
              <div className="h-64">
                <div className="flex h-full items-end">
                  {payoutData.monthlyEarnings.map((amount, index) => {
                    const maxEarning = Math.max(...payoutData.monthlyEarnings);
                    const percentage = maxEarning > 0 ? (amount / maxEarning) * 100 : 0;
                    
                    return (
                      <div key={index} className="flex-1 flex flex-col items-center">
                        <div 
                          className="w-full mx-1 bg-blue-500 rounded-t"
                          style={{ height: `${percentage}%`, minHeight: amount > 0 ? '10%' : '0%' }}
                        ></div>
                        <div className="text-xs text-black mt-2">{monthNames[index]}</div>
                        <div className="text-xs font-medium text-black">{formatCurrency(amount)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="mt-8">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-medium text-black">Payment Settings</h3>
                  <button 
                    onClick={handleWithdraw}
                    disabled={withdrawing || !bankDetails.accountNumber || payoutData.pendingPayout <= 0}
                    className={`px-4 py-2 rounded-lg font-medium ${
                      withdrawing || !bankDetails.accountNumber || payoutData.pendingPayout <= 0
                        ? 'bg-gray-300 cursor-not-allowed text-gray-500' 
                        : 'bg-green-600 hover:bg-green-700 text-white'
                    }`}
                  >
                    {withdrawing ? 'Processing...' : payoutData.pendingPayout <= 0 ? 'No Funds Available' : 'Withdraw Funds'}
                  </button>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  {!editingBank ? (
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <p className="font-medium text-black">Bank Details</p>
                        <p className="text-sm text-black">
                          {bankDetails.bankName || 'Not set'}
                          {bankDetails.sortCode && bankDetails.accountNumber && (
                            <> (Sort Code: {bankDetails.sortCode}, Account: ****{bankDetails.accountNumber.slice(-4)})</>  
                          )}
                        </p>
                      </div>
                      <button 
                        onClick={() => setEditingBank(true)} 
                        className="text-blue-600 text-sm font-medium hover:text-blue-800"
                      >
                        {bankDetails.bankName ? 'Change' : 'Add'}
                      </button>
                    </div>
                  ) : (
                    <div className="mb-4 p-4 border border-blue-200 bg-blue-50 rounded-lg">
                      <h4 className="font-medium mb-3 text-black">Update Bank Details</h4>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-sm font-medium text-black mb-1">Bank Name</label>
                          <input
                            type="text"
                            value={bankDetails.bankName}
                            maxLength={50}
                            onChange={(e) => {
                              const value = e.target.value.slice(0, 50);
                              setBankDetails({...bankDetails, bankName: value});
                              if (validationErrors.bankName) {
                                setValidationErrors({...validationErrors, bankName: ''});
                              }
                            }}
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black bg-white ${
                              validationErrors.bankName ? 'border-red-500' : 'border-gray-300'
                            }`}
                            placeholder="Enter bank name (max 50 chars)"
                          />
                          {validationErrors.bankName && (
                            <p className="text-red-500 text-sm mt-1">{validationErrors.bankName}</p>
                          )}
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-black mb-1">Sort Code</label>
                          <input
                            type="text"
                            value={bankDetails.sortCode}
                            maxLength={8}
                            onChange={(e) => {
                              let value = e.target.value.replace(/[^0-9-]/g, ''); // Only allow digits and hyphens
                              
                              // Auto-format sort code as XX-XX-XX
                              if (value.length >= 3 && value[2] !== '-') {
                                value = value.slice(0, 2) + '-' + value.slice(2);
                              }
                              if (value.length >= 6 && value[5] !== '-') {
                                value = value.slice(0, 5) + '-' + value.slice(5);
                              }
                              
                              // Limit to 8 characters (XX-XX-XX)
                              value = value.slice(0, 8);
                              
                              setBankDetails({...bankDetails, sortCode: value});
                              if (validationErrors.sortCode) {
                                setValidationErrors({...validationErrors, sortCode: ''});
                              }
                            }}
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black bg-white ${
                              validationErrors.sortCode ? 'border-red-500' : 'border-gray-300'
                            }`}
                            placeholder="XX-XX-XX (6 digits)"
                          />
                          {validationErrors.sortCode && (
                            <p className="text-red-500 text-sm mt-1">{validationErrors.sortCode}</p>
                          )}
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-black mb-1">Account Number</label>
                          <input
                            type="text"
                            value={bankDetails.accountNumber}
                            maxLength={8}
                            onChange={(e) => {
                              let value = e.target.value.replace(/[^0-9]/g, ''); // Only allow digits
                              value = value.slice(0, 8); // Limit to 8 digits
                              
                              setBankDetails({...bankDetails, accountNumber: value});
                              if (validationErrors.accountNumber) {
                                setValidationErrors({...validationErrors, accountNumber: ''});
                              }
                            }}
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black bg-white ${
                              validationErrors.accountNumber ? 'border-red-500' : 'border-gray-300'
                            }`}
                            placeholder="12345678 (exactly 8 digits)"
                          />
                          {validationErrors.accountNumber && (
                            <p className="text-red-500 text-sm mt-1">{validationErrors.accountNumber}</p>
                          )}
                        </div>
                        <div className="flex justify-end space-x-2 pt-2">
                          <button 
                            onClick={() => setEditingBank(false)}
                            className="px-3 py-1 border border-gray-300 rounded-md text-black hover:bg-gray-100"
                          >
                            Cancel
                          </button>
                          <button 
                            onClick={handleUpdateBankDetails}
                            disabled={saving}
                            className={`px-3 py-1 rounded-md text-white ${saving ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'}`}
                          >
                            {saving ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium">Payout Schedule</p>
                      <p className="text-sm text-gray-600">{payoutSchedule}</p>
                    </div>
                    <button className="text-blue-600 text-sm font-medium">Change</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payouts' && (
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Payouts</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Amount
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Method
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {payoutData.recentPayouts.map((payout) => (
                      <tr key={payout.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatDate(payout.date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {formatCurrency(payout.amount)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {payout.method}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                            {payout.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {payoutData.recentPayouts.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-4 text-center text-sm text-gray-500">
                          No payout history found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'services' && (
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Completed Services</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">Service</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">Customer</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">Amount</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-black uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {payoutData.completedBookings.slice(0, 10).map((booking) => (
                      <tr key={booking._id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-black">{booking.serviceName}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-black">
                          {new Date(booking.appointmentDate).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-black">{booking.customerName}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-black">
                          {formatCurrency(booking.amount)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            booking.status === 'available' 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-orange-100 text-orange-800'
                          }`}>
                            {booking.status === 'available' ? 'Available' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
