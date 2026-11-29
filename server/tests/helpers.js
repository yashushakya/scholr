const request = require('supertest')
const app = require('../index')
const OTP = require('../models/OTP')
const User = require('../models/User')

// Smallest valid PNG header: enough for the identity document type check
const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
])

// Sign up through the real OTP flow. Instructors attach an identity document
// (pass identityDocument: null to leave it out).
const signup = async (
  email,
  accountType = 'Student',
  { identityDocument = accountType === 'Instructor' ? PNG_BYTES : null } = {}
) => {
  await request(app).post('/api/v1/auth/sendotp').send({ email })
  const otpDoc = await OTP.findOne({ email }).sort({ createdAt: -1 })
  const fields = {
    firstName: accountType,
    lastName: 'Test',
    email,
    password: 'Test@1234',
    confirmPassword: 'Test@1234',
    accountType,
    otp: otpDoc?.otp,
  }
  if (!identityDocument) {
    return request(app).post('/api/v1/auth/signup').send(fields)
  }
  const req = request(app).post('/api/v1/auth/signup')
  Object.entries(fields).forEach(([key, value]) => req.field(key, value ?? ''))
  return req.attach('identityDocument', identityDocument, 'id.png')
}

const login = async (email) => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'Test@1234' })
  return res.body.token
}

// Instructors are approved directly in the DB unless { approve: false }
const signupAndLogin = async (email, accountType, { approve = true } = {}) => {
  await signup(email, accountType)
  if (accountType === 'Instructor' && approve) {
    await User.updateOne({ email }, { verificationStatus: 'approved' })
  }
  return login(email)
}

// Admins can't sign up; create one the way scripts/createAdmin.js does
const createAdminAndLogin = async (email = 'admin@test.com') => {
  const bcrypt = require('bcryptjs')
  const Profile = require('../models/Profile')
  const profile = await Profile.create({})
  await User.create({
    firstName: 'Admin',
    lastName: 'Test',
    email,
    password: await bcrypt.hash('Test@1234', 10),
    accountType: 'Admin',
    additionalDetails: profile._id,
  })
  return login(email)
}

module.exports = { PNG_BYTES, signup, login, signupAndLogin, createAdminAndLogin }
