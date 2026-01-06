const express = require("express")
const router = express.Router()
const { getAdminDashboard, getUserDashboard } = require("../controllers/dashboard.controller")
const { protect, restrictTo } = require("../middleware/auth.middleware")

router.use(protect)

router.get("/admin", restrictTo("ADMIN"), getAdminDashboard)
router.get("/user", getUserDashboard)

module.exports = router
