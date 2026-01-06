const express = require("express")
const router = express.Router()
const {
  getUserNotifications,
  markAsRead,
  sendNotification,
  markAllAsRead,
} = require("../controllers/notification.controller")
const { protect, restrictTo } = require("../middleware/auth.middleware")

router.use(protect)

router.get("/", getUserNotifications)
router.patch("/:id/read", markAsRead)
router.patch("/read-all", markAllAsRead)
router.post("/send", restrictTo("ADMIN"), sendNotification)

module.exports = router
