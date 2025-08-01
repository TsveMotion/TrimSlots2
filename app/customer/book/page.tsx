'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

interface Business {
  _id: string;
  name: string;
  address: {
    street: string;
    city: string;
    state: string;
  };
  phone: string;
  rating?: number;
  image?: string;
}

interface Service {
  _id: string;
  name: string;
  description?: string;
  duration: number;
  price: number;
  category: string;
}

interface Staff {
  _id: string;
  firstName: string;
  lastName: string;
  avatar?: string;
  rating?: number;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

export default function BookAppointmentPage() {
  const { data: session } = useSession();
  const router = useRouter();
  
  // Booking flow state
  const [currentStep, setCurrentStep] = useState(1);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Selected values
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [serviceCategory, setServiceCategory] = useState('all');

  useEffect(() => {
    if (currentStep === 1) {
      fetchBusinesses();
    }
  }, [currentStep]);

  const fetchBusinesses = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/customer/businesses');
      if (response.ok) {
        const data = await response.json();
        setBusinesses(data.businesses);
      }
    } catch (error) {
      console.error('Error fetching businesses:', error);
      toast.error('Failed to load businesses');
    } finally {
      setLoading(false);
    }
  };

  const fetchServices = async (businessId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/customer/businesses/${businessId}/services`);
      if (response.ok) {
        const data = await response.json();
        setServices(data.services);
      }
    } catch (error) {
      console.error('Error fetching services:', error);
      toast.error('Failed to load services');
    } finally {
      setLoading(false);
    }
  };

  const fetchStaff = async (businessId: string, serviceId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/customer/businesses/${businessId}/staff?serviceId=${serviceId}`);
      if (response.ok) {
        const data = await response.json();
        setStaff(data.staff);
      }
    } catch (error) {
      console.error('Error fetching staff:', error);
      toast.error('Failed to load staff');
    } finally {
      setLoading(false);
    }
  };

  const fetchTimeSlots = async (staffId: string, date: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/customer/availability?staffId=${staffId}&date=${date}&serviceId=${selectedService?._id}`);
      if (response.ok) {
        const data = await response.json();
        setTimeSlots(data.timeSlots);
      }
    } catch (error) {
      console.error('Error fetching time slots:', error);
      toast.error('Failed to load available times');
    } finally {
      setLoading(false);
    }
  };

  const handleBusinessSelect = (business: Business) => {
    setSelectedBusiness(business);
    setSelectedService(null);
    setSelectedStaff(null);
    setSelectedDate('');
    setSelectedTime('');
    fetchServices(business._id);
    setCurrentStep(2);
  };

  const handleServiceSelect = (service: Service) => {
    setSelectedService(service);
    setSelectedStaff(null);
    setSelectedDate('');
    setSelectedTime('');
    fetchStaff(selectedBusiness!._id, service._id);
    setCurrentStep(3);
  };

  const handleStaffSelect = (staffMember: Staff) => {
    setSelectedStaff(staffMember);
    setSelectedDate('');
    setSelectedTime('');
    setCurrentStep(4);
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    setSelectedTime('');
    fetchTimeSlots(selectedStaff!._id, date);
    setCurrentStep(5);
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
    setCurrentStep(6);
  };

  const createBooking = async () => {
    if (!selectedBusiness || !selectedService || !selectedStaff || !selectedDate || !selectedTime) {
      toast.error('Please complete all booking steps');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/customer/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          businessId: selectedBusiness._id,
          serviceId: selectedService._id,
          staffId: selectedStaff._id,
          appointmentDate: selectedDate,
          startTime: selectedTime,
          notes,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success('Booking created successfully!');
        router.push('/customer/bookings');
      } else {
        throw new Error(data.message);
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create booking');
    } finally {
      setLoading(false);
    }
  };

  const filteredBusinesses = businesses.filter(business => {
    const matchesSearch = business.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         business.address.city.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLocation = !locationFilter || business.address.city.toLowerCase().includes(locationFilter.toLowerCase());
    return matchesSearch && matchesLocation;
  });

  const filteredServices = services.filter(service => {
    return serviceCategory === 'all' || service.category === serviceCategory;
  });

  const getNextSevenDays = () => {
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      dates.push({
        date: date.toISOString().split('T')[0],
        display: date.toLocaleDateString('en-US', { 
          weekday: 'short', 
          month: 'short', 
          day: 'numeric' 
        }),
        isToday: i === 0,
      });
    }
    return dates;
  };

  const renderStepIndicator = () => (
    <div className="mb-8">
      <div className="flex items-center justify-between">
        {[
          { step: 1, title: 'Business', completed: currentStep > 1 },
          { step: 2, title: 'Service', completed: currentStep > 2 },
          { step: 3, title: 'Staff', completed: currentStep > 3 },
          { step: 4, title: 'Date', completed: currentStep > 4 },
          { step: 5, title: 'Time', completed: currentStep > 5 },
          { step: 6, title: 'Confirm', completed: false },
        ].map((item, index) => (
          <div key={item.step} className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                item.completed
                  ? 'bg-green-600 text-white'
                  : currentStep === item.step
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-200 text-gray-600'
              }`}
            >
              {item.completed ? '✓' : item.step}
            </div>
            <span className={`ml-2 text-sm ${currentStep === item.step ? 'text-primary-600 font-medium' : 'text-gray-600'}`}>
              {item.title}
            </span>
            {index < 5 && <div className="w-8 h-0.5 bg-gray-200 mx-4"></div>}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Book an Appointment</h1>
          <p className="text-gray-600">Find your perfect barber and schedule your appointment</p>
        </div>

        {renderStepIndicator()}

        {/* Step 1: Select Business */}
        {currentStep === 1 && (
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Choose a Barber Shop</h2>
            
            {/* Filters */}
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Search by name or location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="input-field"
                />
                <input
                  type="text"
                  placeholder="Filter by city..."
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            {/* Business Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBusinesses.map((business) => (
                <div
                  key={business._id}
                  onClick={() => handleBusinessSelect(business)}
                  className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:shadow-md cursor-pointer transition-shadow"
                >
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                      <span className="text-primary-600 font-medium">
                        {business.name.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{business.name}</h3>
                      <p className="text-sm text-gray-500">{business.address.city}, {business.address.state}</p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{business.address.street}</p>
                  <p className="text-sm text-gray-600 mb-3">{business.phone}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <svg className="w-4 h-4 text-yellow-400 mr-1" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      <span className="text-sm text-gray-600">{business.rating || '4.5'}</span>
                    </div>
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Select Service */}
        {currentStep === 2 && selectedBusiness && (
          <div>
            <div className="flex items-center mb-4">
              <button
                onClick={() => setCurrentStep(1)}
                className="text-gray-400 hover:text-gray-600 mr-2"
              >
                ← Back
              </button>
              <h2 className="text-xl font-semibold text-gray-900">Choose a Service at {selectedBusiness.name}</h2>
            </div>

            {/* Service Categories */}
            <div className="mb-6">
              <div className="flex space-x-4">
                <button
                  onClick={() => setServiceCategory('all')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    serviceCategory === 'all' 
                      ? 'bg-primary-600 text-white' 
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  All Services
                </button>
                {['Hair Services', 'Beard Services', 'Styling'].map(category => (
                  <button
                    key={category}
                    onClick={() => setServiceCategory(category)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium ${
                      serviceCategory === category 
                        ? 'bg-primary-600 text-white' 
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* Services Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredServices.map((service) => (
                <div
                  key={service._id}
                  onClick={() => handleServiceSelect(service)}
                  className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md cursor-pointer transition-shadow"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-gray-900">{service.name}</h3>
                    <span className="text-lg font-bold text-primary-600">£{service.price}</span>
                  </div>
                  {service.description && (
                    <p className="text-sm text-gray-600 mb-2">{service.description}</p>
                  )}
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">{service.duration} minutes</span>
                    <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">
                      {service.category}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Select Staff */}
        {currentStep === 3 && selectedService && (
          <div>
            <div className="flex items-center mb-4">
              <button
                onClick={() => setCurrentStep(2)}
                className="text-gray-400 hover:text-gray-600 mr-2"
              >
                ← Back
              </button>
              <h2 className="text-xl font-semibold text-gray-900">Choose Your Barber</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {staff.map((staffMember) => (
                <div
                  key={staffMember._id}
                  onClick={() => handleStaffSelect(staffMember)}
                  className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 hover:shadow-md cursor-pointer transition-shadow"
                >
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                      <span className="text-primary-600 font-medium">
                        {staffMember.firstName.charAt(0)}{staffMember.lastName.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">
                        {staffMember.firstName} {staffMember.lastName}
                      </h3>
                      <div className="flex items-center">
                        <svg className="w-4 h-4 text-yellow-400 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                        <span className="text-sm text-gray-600">{staffMember.rating || '4.8'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 4: Select Date */}
        {currentStep === 4 && selectedStaff && (
          <div>
            <div className="flex items-center mb-4">
              <button
                onClick={() => setCurrentStep(3)}
                className="text-gray-400 hover:text-gray-600 mr-2"
              >
                ← Back
              </button>
              <h2 className="text-xl font-semibold text-gray-900">Choose a Date</h2>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {getNextSevenDays().map((dateOption) => (
                <button
                  key={dateOption.date}
                  onClick={() => handleDateSelect(dateOption.date)}
                  className={`p-4 rounded-lg text-center border ${
                    dateOption.isToday
                      ? 'border-primary-600 bg-primary-50 text-primary-600'
                      : 'border-gray-200 hover:border-primary-300 hover:bg-primary-50'
                  }`}
                >
                  <div className="text-sm font-medium">{dateOption.display}</div>
                  {dateOption.isToday && (
                    <div className="text-xs text-primary-500 mt-1">Today</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 5: Select Time */}
        {currentStep === 5 && selectedDate && (
          <div>
            <div className="flex items-center mb-4">
              <button
                onClick={() => setCurrentStep(4)}
                className="text-gray-400 hover:text-gray-600 mr-2"
              >
                ← Back
              </button>
              <h2 className="text-xl font-semibold text-gray-900">Choose a Time</h2>
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {timeSlots.map((slot) => (
                <button
                  key={slot.time}
                  onClick={() => slot.available && handleTimeSelect(slot.time)}
                  disabled={!slot.available}
                  className={`p-3 rounded-lg text-center border ${
                    slot.available
                      ? 'border-gray-200 hover:border-primary-300 hover:bg-primary-50'
                      : 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {slot.time}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 6: Confirmation */}
        {currentStep === 6 && (
          <div>
            <div className="flex items-center mb-4">
              <button
                onClick={() => setCurrentStep(5)}
                className="text-gray-400 hover:text-gray-600 mr-2"
              >
                ← Back
              </button>
              <h2 className="text-xl font-semibold text-gray-900">Confirm Your Booking</h2>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 mb-6">
              <h3 className="font-semibold text-gray-900 mb-4">Booking Summary</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Business:</span>
                  <span className="font-medium">{selectedBusiness?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Service:</span>
                  <span className="font-medium">{selectedService?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Barber:</span>
                  <span className="font-medium">
                    {selectedStaff?.firstName} {selectedStaff?.lastName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Date & Time:</span>
                  <span className="font-medium">
                    {new Date(selectedDate).toLocaleDateString()} at {selectedTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Duration:</span>
                  <span className="font-medium">{selectedService?.duration} minutes</span>
                </div>
                <div className="flex justify-between text-lg font-semibold">
                  <span>Total:</span>
                  <span>£{selectedService?.price}</span>
                </div>
              </div>
            </div>

            <div className="mb-6">
              <label htmlFor="notes" className="label">
                Additional Notes (Optional)
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                className="input-field"
                placeholder="Any special requests or preferences..."
              />
            </div>

            <button
              onClick={createBooking}
              disabled={loading}
              className="w-full btn-primary"
            >
              {loading ? 'Creating Booking...' : 'Confirm Booking'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
