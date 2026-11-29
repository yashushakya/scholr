const request = require('supertest')
const app = require('../index')
const User = require('../models/User')
const mailSender = require('../utils/mailSender')
const {
  PNG_BYTES,
  signup,

  signupAndLogin,
  createAdminAndLogin,
} = require('./helpers')

const createCourse = (token) =>
  request(app)
    .post('/api/v1/course/createCourse')
    .set('Authorization', `Bearer ${token}`)
    .send({
      courseName: 'Verified Course',
      courseDescription: 'Desc',
      price: 100,
      whatYouWillLearn: 'Things',
      tag: JSON.stringify(['x']),
      status: 'Draft',
    })

const asAdmin = (method, url, token) =>
  request(app)[method](`/api/v1/admin${url}`).set('Authorization', `Bearer ${token}`)

describe('🪪 Instructor identity verification', () => {
  describe('signup', () => {
    it('refuses to create an Admin through signup', async () => {
      const res = await signup('sneaky@test.com', 'Admin')
      expect(res.statusCode).toBe(400)
      expect(await User.findOne({ email: 'sneaky@test.com' })).toBeNull()
    })

    it('refuses an unknown account type', async () => {
      const res = await signup('weird@test.com', 'Superuser')
      expect(res.statusCode).toBe(400)
    })

    it('requires an identity document for instructors', async () => {
      const res = await signup('nodoc@test.com', 'Instructor', { identityDocument: null })
      expect(res.statusCode).toBe(400)
      expect(await User.findOne({ email: 'nodoc@test.com' })).toBeNull()
    })

    it('rejects a document that is not a JPG, PNG or PDF', async () => {
      const res = await signup('exe@test.com', 'Instructor', {
        identityDocument: Buffer.from('MZ this is not an image'),
      })
      expect(res.statusCode).toBe(400)
      expect(res.body.message).toMatch(/JPG, PNG or PDF/)
    })

    it('creates a pending instructor with a document', async () => {
      const res = await signup('pending@test.com', 'Instructor')
      expect(res.statusCode).toBe(200)
      expect(res.body.user.password).toBeUndefined()
      const user = await User.findOne({ email: 'pending@test.com' })
      expect(user.verificationStatus).toBe('pending')
      expect(user.identityDocument.publicId).toBeTruthy()
      expect(user.identityDocument.format).toBe('png')
    })

    it('students do not need verification', async () => {
      await signup('learner@test.com', 'Student')
      const user = await User.findOne({ email: 'learner@test.com' })
      expect(user.verificationStatus).toBe('not_required')
    })
  })

  describe('content access', () => {
    it('blocks a pending instructor from creating a course', async () => {
      const token = await signupAndLogin('wait@test.com', 'Instructor', { approve: false })
      const res = await createCourse(token)
      expect(res.statusCode).toBe(403)
      expect(res.body.code).toBe('NOT_VERIFIED')
    })

    it('still lets a pending instructor open their dashboard data', async () => {
      const token = await signupAndLogin('wait2@test.com', 'Instructor', { approve: false })
      const res = await request(app)
        .get('/api/v1/course/getInstructorCourses')
        .set('Authorization', `Bearer ${token}`)
      expect(res.statusCode).toBe(200)
    })
  })

  describe('admin review', () => {
    let adminToken
    let instructorToken
    let instructor

    beforeEach(async () => {
      adminToken = await createAdminAndLogin()
      instructorToken = await signupAndLogin('review@test.com', 'Instructor', { approve: false })
      instructor = await User.findOne({ email: 'review@test.com' })
      mailSender.mockClear()
    })

    it('is admin-only', async () => {
      const res = await asAdmin('get', '/instructors', instructorToken)
      expect(res.statusCode).toBe(401)
    })

    it('lists pending instructors without private fields', async () => {
      const res = await asAdmin('get', '/instructors?status=pending', adminToken)
      expect(res.statusCode).toBe(200)
      expect(res.body.data).toHaveLength(1)
      const row = res.body.data[0]
      expect(row.email).toBe('review@test.com')
      expect(row.password).toBeUndefined()
      expect(row.identityDocument.publicId).toBeUndefined()
    })

    it('gives the admin a signed link to the document', async () => {
      const res = await asAdmin('get', `/instructors/${instructor._id}/document`, adminToken)
      expect(res.statusCode).toBe(200)
      expect(res.body.data.url).toMatch(/^https:\/\//)
      expect(res.body.data.format).toBe('png')
    })

    it('approving unlocks course creation and emails the instructor', async () => {
      expect((await createCourse(instructorToken)).statusCode).toBe(403)

      const res = await asAdmin('post', `/instructors/${instructor._id}/approve`, adminToken)
      expect(res.statusCode).toBe(200)
      expect(res.body.data.verificationStatus).toBe('approved')
      expect(mailSender).toHaveBeenCalledWith(
        'review@test.com',
        expect.stringMatching(/approved/i),
        expect.any(String)
      )

      expect((await createCourse(instructorToken)).statusCode).toBe(200)
    })

    it('cannot approve the same instructor twice', async () => {
      await asAdmin('post', `/instructors/${instructor._id}/approve`, adminToken)
      const res = await asAdmin('post', `/instructors/${instructor._id}/approve`, adminToken)
      expect(res.statusCode).toBe(409)
    })

    it('rejecting requires a reason', async () => {
      const res = await asAdmin('post', `/instructors/${instructor._id}/reject`, adminToken).send({
        reason: '   ',
      })
      expect(res.statusCode).toBe(400)
    })

    it('a rejected instructor can upload a new document and goes back to pending', async () => {
      const reject = await asAdmin('post', `/instructors/${instructor._id}/reject`, adminToken).send({
        reason: 'Blurry photo',
      })
      expect(reject.statusCode).toBe(200)
      expect(reject.body.data.rejectionReason).toBe('Blurry photo')
      expect((await createCourse(instructorToken)).statusCode).toBe(403)

      const upload = await request(app)
        .post('/api/v1/profile/identityDocument')
        .set('Authorization', `Bearer ${instructorToken}`)
        .attach('identityDocument', PNG_BYTES, 'new-id.png')
      expect(upload.statusCode).toBe(200)
      expect(upload.body.data.verificationStatus).toBe('pending')
      expect(upload.body.data.rejectionReason).toBeUndefined()
      expect(upload.body.data.password).toBeUndefined()
    })

    it('an approved instructor cannot replace their document', async () => {
      await asAdmin('post', `/instructors/${instructor._id}/approve`, adminToken)
      const res = await request(app)
        .post('/api/v1/profile/identityDocument')
        .set('Authorization', `Bearer ${instructorToken}`)
        .attach('identityDocument', PNG_BYTES, 'new-id.png')
      expect(res.statusCode).toBe(409)
    })

    it('returns 404 for an unknown or malformed instructor id', async () => {
      const bad = await asAdmin('post', '/instructors/not-an-id/approve', adminToken)
      expect(bad.statusCode).toBe(404)
      const missing = await asAdmin(
        'post',
        '/instructors/507f1f77bcf86cd799439011/approve',
        adminToken
      )
      expect(missing.statusCode).toBe(404)
    })
  })
})
