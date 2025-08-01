/**
 * Commission utility functions for calculating earnings distribution
 * between superadmin (platform), business owner, and staff
 */

interface CommissionResult {
  platformAmount: number;  // Amount for superadmin (5% of total)
  businessAmount: number;  // Amount for business owner (95% minus staff share)
  staffAmount: number;     // Amount for staff based on commission settings
}

/**
 * Calculate commission distribution for a booking
 * 
 * @param totalAmount - Total booking amount
 * @param platformFeePercentage - Platform fee percentage (default 5%)
 * @param staffCommissionType - Staff commission type ('percentage', 'fixed', 'full')
 * @param staffCommissionPercentage - Staff commission percentage if type is 'percentage'
 * @param staffFixedCommission - Staff fixed commission amount if type is 'fixed'
 * @returns CommissionResult object with amounts for platform, business, and staff
 */
export function calculateCommission(
  totalAmount: number,
  platformFeePercentage: number = 5,
  staffCommissionType: 'percentage' | 'fixed' | 'full' = 'percentage',
  staffCommissionPercentage: number = 50,
  staffFixedCommission: number = 0
): CommissionResult {
  // Ensure valid inputs
  if (totalAmount <= 0) {
    return { platformAmount: 0, businessAmount: 0, staffAmount: 0 };
  }
  
  // Calculate platform amount (superadmin)
  const platformAmount = (totalAmount * platformFeePercentage) / 100;
  
  // Calculate staff amount based on commission type
  let staffAmount = 0;
  
  switch (staffCommissionType) {
    case 'percentage':
      // Staff gets percentage of the remaining amount after platform fee
      staffAmount = ((totalAmount - platformAmount) * staffCommissionPercentage) / 100;
      break;
    case 'fixed':
      // Staff gets fixed amount regardless of booking price
      staffAmount = staffFixedCommission;
      break;
    case 'full':
      // Staff gets full amount after platform fee
      staffAmount = totalAmount - platformAmount;
      break;
    default:
      // Default to percentage
      staffAmount = ((totalAmount - platformAmount) * staffCommissionPercentage) / 100;
  }
  
  // Business owner gets the remainder
  const businessAmount = totalAmount - platformAmount - staffAmount;
  
  return {
    platformAmount: parseFloat(platformAmount.toFixed(2)),
    businessAmount: parseFloat(businessAmount.toFixed(2)),
    staffAmount: parseFloat(staffAmount.toFixed(2))
  };
}

/**
 * Update user balances after a booking is completed
 * This should be called when a booking status changes to 'completed'
 * 
 * @param bookingId - ID of the completed booking
 * @returns Promise that resolves when all balances are updated
 */
export async function updateBalancesForCompletedBooking(
  bookingId: string
): Promise<boolean> {
  try {
    const { default: mongoose } = await import('mongoose');
    const { default: Booking } = await import('@/models/Booking');
    const { default: User } = await import('@/models/User');
    const { default: Service } = await import('@/models/Service');
    const { Commission, Payout } = await import('@/models/Commission');
    
    // Get booking details
    const booking = await Booking.findById(bookingId).populate('serviceId');
    if (!booking || booking.status !== 'completed') {
      return false;
    }
    
    // Get total amount from booking
    const totalAmount = booking.totalAmount || 0;
    if (totalAmount <= 0) {
      return false;
    }
    
    // Get business commission settings
    const businessCommission = await Commission.findOne({ businessId: booking.businessId });
    const platformFeePercentage = businessCommission?.platformFeePercentage || 5;
    
    // Get staff member
    const staffMember = await User.findById(booking.staffId);
    if (!staffMember) {
      return false;
    }
    
    // Get business owner
    const businessOwner = await User.findOne({ businessId: booking.businessId, role: 'business_owner' });
    if (!businessOwner) {
      return false;
    }
    
    // Get superadmin
    const superadmin = await User.findOne({ role: 'superadmin' });
    
    // Calculate commission distribution
    const commissionResult = calculateCommission(
      totalAmount,
      platformFeePercentage,
      staffMember.commissionType || 'percentage',
      staffMember.commissionPercentage || 50,
      staffMember.fixedCommission || 0
    );
    
    // Update staff balance
    await User.findByIdAndUpdate(
      booking.staffId,
      { $inc: { balance: commissionResult.staffAmount } }
    );
    
    // Create staff payout record
    if (commissionResult.staffAmount > 0) {
      await Payout.create({
        userId: booking.staffId,
        businessId: booking.businessId,
        amount: commissionResult.staffAmount,
        status: 'completed',
        paymentMethod: 'direct',
        reference: `Booking #${booking._id}`,
        notes: `Payment for ${booking.serviceId?.name || 'service'} completed on ${new Date(booking.appointmentDate).toLocaleDateString()}`,
        processedAt: new Date()
      });
    }
    
    // Update business owner balance
    await User.findByIdAndUpdate(
      businessOwner._id,
      { $inc: { balance: commissionResult.businessAmount } }
    );
    
    // Create business owner payout record
    if (commissionResult.businessAmount > 0) {
      await Payout.create({
        userId: businessOwner._id,
        businessId: booking.businessId,
        amount: commissionResult.businessAmount,
        status: 'completed',
        paymentMethod: 'direct',
        reference: `Booking #${booking._id}`,
        notes: `Business share for ${booking.serviceId?.name || 'service'} completed on ${new Date(booking.appointmentDate).toLocaleDateString()}`,
        processedAt: new Date()
      });
    }
    
    // Update superadmin balance (if needed)
    if (superadmin && commissionResult.platformAmount > 0) {
      await User.findByIdAndUpdate(
        superadmin._id,
        { $inc: { balance: commissionResult.platformAmount } }
      );
      
      // Create superadmin payout record
      await Payout.create({
        userId: superadmin._id,
        businessId: booking.businessId,
        amount: commissionResult.platformAmount,
        status: 'completed',
        paymentMethod: 'direct',
        reference: `Booking #${booking._id}`,
        notes: `Platform fee for ${booking.serviceId?.name || 'service'} completed on ${new Date(booking.appointmentDate).toLocaleDateString()}`,
        processedAt: new Date()
      });
    }
    
    // Mark booking as commission processed
    await Booking.findByIdAndUpdate(
      bookingId,
      { $set: { commissionProcessed: true } }
    );
    
    return true;
  } catch (error) {
    console.error('Error updating balances for completed booking:', error);
    return false;
  }
}
