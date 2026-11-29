const express = require("express")
const router = express.Router()

const { auth, isAdmin } = require("../middleware/auth")
const {
  listInstructors,
  getInstructorDocument,
  approveInstructor,
  rejectInstructor,
} = require("../controllers/Admin")

// ********************************************************************************************************
//                                      Instructor verification (Admin only)
// ********************************************************************************************************
router.get("/instructors", auth, isAdmin, listInstructors)
router.get("/instructors/:id/document", auth, isAdmin, getInstructorDocument)
router.post("/instructors/:id/approve", auth, isAdmin, approveInstructor)
router.post("/instructors/:id/reject", auth, isAdmin, rejectInstructor)

module.exports = router
