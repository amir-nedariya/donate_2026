const express = require("express")
const router = express.Router()
const { generateReport } = require("../controllers/report.controller")
const { protect, restrictTo } = require("../middleware/auth.middleware")

router.use(protect)
router.use(restrictTo("ADMIN"))

router.get("/generate", generateReport)

module.exports = router
