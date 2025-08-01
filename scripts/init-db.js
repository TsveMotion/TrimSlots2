const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const MONGODB_URI = 'mongodb://localhost:27017/';
const DB_NAME = 'trimslots_barber';

async function initializeDatabase() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db(DB_NAME);
    
    // Hash passwords
    const adminPassword = await bcrypt.hash('admin', 12);
    const superadminPassword = await bcrypt.hash('Krisi2201', 12);
    const testCustomerPassword = await bcrypt.hash('customer123', 12);
    
    // Create users collection if it doesn't exist
    const usersCollection = db.collection('users');
    
    // Clear existing users (for testing)
    await usersCollection.deleteMany({});
    
    // Insert test users
    const testUsers = [
      {
        email: 'kristiyan@tsvweb.com',
        password: superadminPassword,
        firstName: 'Kristiyan',
        lastName: 'Super Admin',
        role: 'superadmin',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        email: 'admin@admin.com',
        password: adminPassword,
        firstName: 'System',
        lastName: 'Admin',
        role: 'admin',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        email: 'customer@test.com',
        password: testCustomerPassword,
        firstName: 'Test',
        lastName: 'Customer',
        role: 'customer',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];
    
    const result = await usersCollection.insertMany(testUsers);
    console.log(`Inserted ${result.insertedCount} test users`);
    
    // Create a test business
    const businessesCollection = db.collection('businesses');
    await businessesCollection.deleteMany({});
    
    const testBusiness = {
      name: 'Test Barber Shop',
      description: 'A test barber shop for development',
      address: {
        street: '123 Test Street',
        city: 'Test City',
        state: 'Test State',
        postalCode: '12345',
        country: 'Test Country'
      },
      phone: '+1234567890',
      email: 'test@barbershop.com',
      website: 'https://testbarbershop.com',
      businessHours: [
        { day: 'monday', isOpen: true, openTime: '09:00', closeTime: '18:00' },
        { day: 'tuesday', isOpen: true, openTime: '09:00', closeTime: '18:00' },
        { day: 'wednesday', isOpen: true, openTime: '09:00', closeTime: '18:00' },
        { day: 'thursday', isOpen: true, openTime: '09:00', closeTime: '18:00' },
        { day: 'friday', isOpen: true, openTime: '09:00', closeTime: '20:00' },
        { day: 'saturday', isOpen: true, openTime: '10:00', closeTime: '16:00' },
        { day: 'sunday', isOpen: false, openTime: null, closeTime: null }
      ],
      isActive: true,
      subscriptionStatus: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    const businessResult = await businessesCollection.insertOne(testBusiness);
    console.log(`Inserted test business with ID: ${businessResult.insertedId}`);
    
    console.log('Database initialized successfully!');
    console.log('\nTest Credentials:');
    console.log('Superadmin: kristiyan@tsvweb.com / Krisi2201');
    console.log('Admin: admin@admin.com / admin');
    console.log('Customer: customer@test.com / customer123');
    
  } catch (error) {
    console.error('Error initializing database:', error);
  } finally {
    await client.close();
  }
}

initializeDatabase();
