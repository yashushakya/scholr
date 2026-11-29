const dotenv = require('dotenv')
dotenv.config()
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')

let mongoServer

// ✅ Mock mailSender
jest.mock('../utils/mailSender', () => 
  jest.fn().mockResolvedValue({ success: true })
)

// ✅ Mock Cloudinary
jest.mock('../config/cloudinary', () => ({
  cloudinaryConnect: jest.fn()
}))

// ✅ Mock the private identity-document storage (validation stays real)
jest.mock('../utils/identityDocument', () => {
  const actual = jest.requireActual('../utils/identityDocument')
  return {
    ...actual,
    uploadIdentityDocument: jest.fn(async (file, format) => {
      actual.removeTempFile(file)
      return {
        publicId: `test/identity-${Date.now()}-${Math.random()}`,
        resourceType: 'image',
        format,
        uploadedAt: new Date(),
      }
    }),
    deleteIdentityDocument: jest.fn().mockResolvedValue(undefined),
    getIdentityDocumentUrl: jest.fn(() => ({
      url: 'https://example.test/signed-document',
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    })),
  }
})

// ✅ Mock puppeteer
jest.mock('puppeteer', () => ({
  launch: jest.fn().mockResolvedValue({
    newPage: jest.fn().mockResolvedValue({
      setContent: jest.fn(),
      pdf: jest.fn().mockResolvedValue(Buffer.from('fake-pdf')),
      close: jest.fn()
    }),
    close: jest.fn()
  })
}))

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create()
  const uri = mongoServer.getUri()
  process.env.NODE_ENV = 'test'
  await mongoose.connect(uri)
})

afterAll(async () => {
  await mongoose.disconnect()
  await mongoServer.stop()
})

afterEach(async () => {
  const collections = mongoose.connection.collections
  for (const key in collections) {
    await collections[key].deleteMany({})
  }
})