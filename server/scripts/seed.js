/**
 * Seeds a demo account with sample applications so the UI has data to show.
 * Usage: npm run seed   (wipes and recreates the demo user's data only)
 */
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Application = require('../src/models/Application');

const DEMO_USER = { name: 'Demo User', email: 'demo@trackr.dev', password: 'demo12345' };

const SAMPLES = [
  { company: 'Northwind', role: 'Frontend Intern', status: 'applied', location: 'Bengaluru', salary: '₹30k / month', appliedDate: '2026-12-18', followUpDate: '2027-01-02' },
  { company: 'Globex', role: 'Backend Developer Intern', status: 'rejected', location: 'Pune', appliedDate: '2026-12-02', notes: 'Rejected after the first round. Ask for feedback.' },
  { company: 'Initech', role: 'Full Stack Intern', status: 'offer', location: 'Hybrid · Gurugram', salary: '₹40k / month', appliedDate: '2026-11-25' },
  { company: 'Umbrella Analytics', role: 'Data Engineering Intern', status: 'wishlist', location: 'Remote', notes: 'Referral from a senior. Apply after updating my resume.' },
  { company: 'Hooli', role: 'SDE Intern', status: 'applied', location: 'Hyderabad', appliedDate: '2026-12-22' },
  { company: 'Acme Cloud', role: 'Software Developer Intern', status: 'interview', location: 'Remote', jobUrl: 'https://example.com/jobs/1', appliedDate: '2026-12-20', followUpDate: '2026-12-29', notes: 'Take-home assessment: build a MERN app in 72h.' },
];

async function seed() {
  await connectDB(env.mongoUri);
  const existing = await User.findOne({ email: DEMO_USER.email });
  if (existing) {
    await Application.deleteMany({ user: existing._id });
    await existing.deleteOne();
  }
  const user = await User.create(DEMO_USER);
  await Application.insertMany(SAMPLES.map((s) => ({ ...s, user: user._id })));
  console.log(`Seeded ${SAMPLES.length} applications. Log in with ${DEMO_USER.email} / ${DEMO_USER.password}`);
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
