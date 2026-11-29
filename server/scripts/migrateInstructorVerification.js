/**
 * One-off migration for instructor identity verification.
 *
 * Instructors who signed up before verification existed have no
 * verificationStatus, so they would be blocked from editing their courses.
 * This marks them "approved", gives everyone else "not_required", and removes
 * the old, unused `approved` flag. Safe to run more than once.
 *
 *   cd server
 *   node scripts/migrateInstructorVerification.js
 */

require("dotenv").config()
const mongoose = require("mongoose")

async function main() {
  await mongoose.connect(process.env.MONGODB_URL)
  // Raw collection: the old `approved` field is no longer in the schema
  const users = mongoose.connection.collection("users")

  const instructors = await users.updateMany(
    { accountType: "Instructor", verificationStatus: { $exists: false } },
    { $set: { verificationStatus: "approved", reviewedAt: new Date() } }
  )
  const others = await users.updateMany(
    { accountType: { $ne: "Instructor" }, verificationStatus: { $exists: false } },
    { $set: { verificationStatus: "not_required" } }
  )
  const legacy = await users.updateMany(
    { approved: { $exists: true } },
    { $unset: { approved: "" } }
  )

  console.log(`Existing instructors marked approved: ${instructors.modifiedCount}`)
  console.log(`Other users marked not_required:     ${others.modifiedCount}`)
  console.log(`Old "approved" flags removed:         ${legacy.modifiedCount}`)
}

main()
  .then(() => mongoose.connection.close())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error("Migration failed:", err)
    await mongoose.connection.close().catch(() => {})
    process.exit(1)
  })
