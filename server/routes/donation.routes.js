const express = require("express")
const router = express.Router()

const {
  getDonationsByYear,
  updateDonation,
  getYearSummary,
  setFixedAmount,
  getAllDonations
} = require("../controllers/donation.controller")

const { protect, restrictTo } = require("../middleware/auth.middleware")

// 🔐 All routes protected
router.use(protect)

// 👤 User + Admin (both)
router.get("/year", getDonationsByYear)
router.get("/summary", getYearSummary)
router.get("/all", getAllDonations)


// 👑 Admin only
router.post("/update", restrictTo("ADMIN"), updateDonation)
router.post("/fixed-amount", restrictTo("ADMIN"), setFixedAmount)

module.exports = router
