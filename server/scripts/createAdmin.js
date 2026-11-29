/**
 * Create an admin account, or turn an existing account into one.
 *
 * Admins cannot sign up through the app; this script is the only way to
 * create one. Credentials come from the environment (server/.env) or from
 * command-line flags, which take precedence:
 *
 *   ADMIN_EMAIL=...  ADMIN_PASSWORD=...  [ADMIN_FIRST_NAME=...] [ADMIN_LAST_NAME=...]
 *
 *   cd server
 *   node scripts/createAdmin.js
 *   node scripts/createAdmin.js --email admin@example.com --password 'S0me-long-password'
 *
 * If the email already belongs to a user, that user becomes an Admin and the
 * password is left unchanged unless --reset-password is passed.
 */

require("dotenv").config()
const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const User = require("../models/User")
const Profile = require("../models/Profile")

const MIN_PASSWORD_LENGTH = 10

const parseArgs = (argv) => {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--reset-password") args.resetPassword = true
    else if (arg.startsWith("--")) args[arg.slice(2)] = argv[++i]
  }
  return args
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const email = (args.email || process.env.ADMIN_EMAIL || "").trim()
  const password = args.password || process.env.ADMIN_PASSWORD || ""
  const firstName = args["first-name"] || process.env.ADMIN_FIRST_NAME || "Admin"
  const lastName = args["last-name"] || process.env.ADMIN_LAST_NAME || "User"

  if (!email) {
    throw new Error("Set ADMIN_EMAIL in server/.env or pass --email.")
  }
  if (!process.env.MONGODB_URL) {
    throw new Error("MONGODB_URL is not set in server/.env.")
  }

  await mongoose.connect(process.env.MONGODB_URL)
  const existing = await User.findOne({ email })

  if (existing) {
    const update = { accountType: "Admin", verificationStatus: "not_required" }
    if (args.resetPassword) {
      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      }
      update.password = await bcrypt.hash(password, 10)
    }
    await User.updateOne({ _id: existing._id }, update)
    console.log(
      `${email} was a ${existing.accountType}; it is now an Admin` +
        (args.resetPassword ? " with the new password." : " (password unchanged).")
    )
    return
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `Set ADMIN_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) in server/.env or pass --password.`
    )
  }
  const profile = await Profile.create({
    gender: null,
    dateOfBirth: null,
    about: null,
    contactNumber: null,
  })
  await User.create({
    firstName,
    lastName,
    email,
    password: await bcrypt.hash(password, 10),
    accountType: "Admin",
    verificationStatus: "not_required",
    additionalDetails: profile._id,
    image: `https://api.dicebear.com/5.x/initials/svg?seed=${firstName} ${lastName}`,
  })
  console.log(`Created admin ${email}.`)
}

main()
  .then(() => mongoose.connection.close())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error("createAdmin failed:", err.message)
    await mongoose.connection.close().catch(() => {})
    process.exit(1)
  })
