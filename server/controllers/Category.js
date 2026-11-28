const Category = require("../models/Category")

function getRandomInt(max) {
  return Math.floor(Math.random() * max)
}
exports.createCategory = async (req, res) => {
  try {
    const { name, description } = req.body
    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" })
    }
    const CategorysDetails = await Category.create({
      name: name,
      description: description,
    })
    console.log(CategorysDetails)
    return res.status(200).json({
      success: true,
      message: "Categories Created Successfully",
    })
  } catch (error) {
    return res.status(500).json({
      success: true,
      message: error.message,
    })
  }
}

exports.showAllCategories = async (req, res) => {
  try {
    const allCategorys = await Category.find()
    res.status(200).json({
      success: true,
      data: allCategorys,
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

// Populate options shared by every course list on the catalog page:
// published only, with instructor name and ratings so cards can render fully.
const publishedCoursesPopulate = {
  path: "courses",
  match: { status: "Published" },
  populate: [
    { path: "instructor", select: "firstName lastName image" },
    { path: "ratingAndReviews", select: "rating" },
  ],
}

exports.categoryPageDetails = async (req, res) => {
  try {
    const { categoryId } = req.body

    // Get courses for the specified category
    const selectedCategory = await Category.findById(categoryId)
      .populate(publishedCoursesPopulate)
      .exec()

    if (!selectedCategory) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found" })
    }
    // An empty category is valid: the page shows an empty state instead of an error.

    // Pick a random other category that has published courses, if any
    const otherCategories = await Category.find({ _id: { $ne: categoryId } })
      .populate(publishedCoursesPopulate)
      .exec()
    const nonEmptyOthers = otherCategories.filter((c) => c.courses.length > 0)
    const differentCategory = nonEmptyOthers.length
      ? nonEmptyOthers[getRandomInt(nonEmptyOthers.length)]
      : null

    // Most enrolled courses across all categories
    const allCourses = [
      ...selectedCategory.courses,
      ...otherCategories.flatMap((category) => category.courses),
    ]
    const mostSellingCourses = allCourses
      .sort(
        (a, b) =>
          (b.studentsEnroled?.length || 0) - (a.studentsEnroled?.length || 0)
      )
      .slice(0, 10)

    res.status(200).json({
      success: true,
      data: {
        selectedCategory,
        differentCategory,
        mostSellingCourses,
      },
    })
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    })
  }
}
