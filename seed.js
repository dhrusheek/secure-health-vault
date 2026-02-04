/**
 * Database Seeding Script
 * Creates initial users and sample data
 */

const database = require('./database');
const accessControl = require('./access_control');

async function seed() {
  try {
    console.log('Initializing database...');
    await database.initialize();

    console.log('Creating default users...');

    // Create Admin
    const adminId = await database.createUser(
      'admin',
      'Admin@123',
      accessControl.ROLES.ADMIN,
      'System Administrator',
      'admin@healthvault.com'
    );
    console.log(`✓ Admin created (ID: ${adminId})`);

    // Create Doctor
    const doctorId = await database.createUser(
      'doctor',
      'Doctor@123',
      accessControl.ROLES.DOCTOR,
      'Dr. Sarah Johnson',
      'doctor@healthvault.com'
    );
    console.log(`✓ Doctor created (ID: ${doctorId})`);

    // Create Patient 1
    const patient1Id = await database.createUser(
      'patient',
      'Patient@123',
      accessControl.ROLES.PATIENT,
      'John Smith',
      'patient@healthvault.com'
    );
    console.log(`✓ Patient 1 created (ID: ${patient1Id})`);

    // Create Patient 2
    const patient2Id = await database.createUser(
      'patient2',
      'Patient@123',
      accessControl.ROLES.PATIENT,
      'Emily Davis',
      'patient2@healthvault.com'
    );
    console.log(`✓ Patient 2 created (ID: ${patient2Id})`);

    console.log('\nCreating sample medical records...');

    // Create sample records
    const record1 = await database.createMedicalRecord(
      patient1Id,
      doctorId,
      'Hypertension (Stage 1)',
      'Lifestyle modifications: Low-sodium diet, regular exercise. Prescribed: Lisinopril 10mg daily.',
      'Patient reports occasional headaches. Blood pressure: 145/92 mmHg. Follow-up in 4 weeks.'
    );
    console.log(`✓ Medical record created (ID: ${record1})`);

    const record2 = await database.createMedicalRecord(
      patient2Id,
      doctorId,
      'Type 2 Diabetes Mellitus',
      'Metformin 500mg twice daily. Blood glucose monitoring. Dietary counseling scheduled.',
      'HbA1c: 7.2%. Patient compliant with medication. Recommend endocrinology consultation.'
    );
    console.log(`✓ Medical record created (ID: ${record2})`);

    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║            DATABASE SEEDING COMPLETED                      ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');
    console.log('Default Login Credentials:');
    console.log('  Admin:    username: admin     password: Admin@123');
    console.log('  Doctor:   username: doctor    password: Doctor@123');
    console.log('  Patient:  username: patient   password: Patient@123');
    console.log('  Patient2: username: patient2  password: Patient@123\n');

    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

seed();