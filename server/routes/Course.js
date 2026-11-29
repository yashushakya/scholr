// Import the required modules
const express = require("express")
const router = express.Router()
const { generateCourseDescription } = require("../controllers/Course")
const { askDoubt, retryTranscript } = require("../controllers/courseDoubt")
const { perUserLimit } = require("../utils/rateLimit")


// Import the Controllers

// Course Controllers Import
const {
  createCourse,
  getAllCourses,
  getCourseDetails,
  getFullCourseDetails,
  editCourse,
  getInstructorCourses,
  deleteCourse,
} = require("../controllers/Course")

// Tags Controllers Import

// Categories Controllers Import
const {
  showAllCategories,
  createCategory,
  categoryPageDetails,
} = require("../controllers/Category")

// Sections Controllers Import
const {
  createSection,
  updateSection,
  deleteSection,
} = require("../controllers/Section")

// Sub-Sections Controllers Import
const {
  createSubSection,
  updateSubSection,
  deleteSubSection,
} = require("../controllers/Subsection")

// Rating Controllers Import
const {
  createRating,
  getAverageRating,
  getAllRatingReview,
} = require("../controllers/RatingandReview")
const {
  updateCourseProgress,
  getProgressPercentage,
} = require("../controllers/courseProgress")
// Importing Middlewares
const {
  auth,
  isInstructor,
  isApprovedInstructor,
  isStudent,
  isAdmin,
} = require("../middleware/auth")

// ********************************************************************************************************
//                                      Course routes
// ********************************************************************************************************

// Courses can Only be Created by Instructors
router.post("/createCourse", auth, isApprovedInstructor, createCourse)
// AI-generated course description (Groq)
router.post("/generateDescription", auth, isApprovedInstructor, generateCourseDescription)// Edit Course routes
router.post("/editCourse", auth, isApprovedInstructor, editCourse)
//Add a Section to a Course
router.post("/addSection", auth, isApprovedInstructor, createSection)
// Update a Section
router.post("/updateSection", auth, isApprovedInstructor, updateSection)
// Delete a Section
router.post("/deleteSection", auth, isApprovedInstructor, deleteSection)
// Edit Sub Section
router.post("/updateSubSection", auth, isApprovedInstructor, updateSubSection)
// Delete Sub Section
router.post("/deleteSubSection", auth, isApprovedInstructor, deleteSubSection)
// Add a Sub Section to a Section
router.post("/addSubSection", auth, isApprovedInstructor, createSubSection)
// Get all Courses Under a Specific Instructor
router.get("/getInstructorCourses", auth, isInstructor, getInstructorCourses)
// Get all Registered Courses
router.get("/getAllCourses", getAllCourses)
// Get Details for a Specific Courses
router.post("/getCourseDetails", getCourseDetails)
// Get Details for a Specific Courses
router.post("/getFullCourseDetails", auth, getFullCourseDetails)
// To Update Course Progress
router.post("/updateCourseProgress", auth, isStudent, updateCourseProgress)
// To get Course Progress
// router.post("/getProgressPercentage", auth, isStudent, getProgressPercentage)
// Delete a Course
router.delete("/deleteCourse", deleteCourse)

// ********************************************************************************************************
//                                      Category routes (Only by Admin)
// ********************************************************************************************************
// Category can Only be Created by Admin
// TODO: Put IsAdmin Middleware here
router.post("/createCategory", auth, isAdmin, createCategory)
router.get("/showAllCategories", showAllCategories)
router.post("/getCategoryPageDetails", categoryPageDetails)

// ********************************************************************************************************
//                                      Rating and Review
// ********************************************************************************************************
router.post("/createRating", auth, isStudent, createRating)
router.get("/getAverageRating", getAverageRating)
router.get("/getReviews", getAllRatingReview)

// Doubt solving (RAG over lecture transcripts): enrolled students only
router.post(
  "/askDoubt",
  auth,
  perUserLimit({ max: 20, windowMs: 60 * 60 * 1000 }),
  askDoubt
)
router.post("/retryTranscript", auth, isInstructor, retryTranscript)

module.exports = router
