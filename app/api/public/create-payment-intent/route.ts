import { NextRequest } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

export async function POST(request: NextRequest) {
  try {
    const { amount, currency = 'gbp', bookingData } = await request.json();

    if (!amount || amount < 50) { // Minimum $0.50
      return Response.json({ 
        error: 'Amount must be at least $0.50' 
      }, { status: 400 });
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount), // Ensure it's an integer
      currency,
      metadata: {
        businessId: bookingData.businessId,
        serviceId: bookingData.serviceId,
        staffId: bookingData.staffId,
        customerName: bookingData.customerName,
        customerEmail: bookingData.customerEmail,
        appointmentDate: bookingData.appointmentDate,
        startTime: bookingData.startTime,
      },
      receipt_email: bookingData.customerEmail,
    });

    return Response.json({
      success: true,
      client_secret: paymentIntent.client_secret,
      payment_intent_id: paymentIntent.id
    });

  } catch (error) {
    console.error('Error creating payment intent:', error);
    
    if (error instanceof Stripe.errors.StripeError) {
      return Response.json({ 
        error: error.message 
      }, { status: 400 });
    }

    return Response.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
