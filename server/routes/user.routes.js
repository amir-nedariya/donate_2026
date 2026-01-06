const express = require("express")
const router = express.Router()
const { getAllUsers, getUser, createUser, deactivateUser, reactivateUser } = require("../controllers/user.controller")
const { protect, restrictTo } = require("../middleware/auth.middleware")

router.use(protect)

router.get("/", restrictTo("ADMIN"), getAllUsers)
router.post("/", restrictTo("ADMIN"), createUser)
router.get("/:id", getUser)
router.patch("/:id/deactivate", restrictTo("ADMIN"), deactivateUser)
router.patch("/:id/reactivate", restrictTo("ADMIN"), reactivateUser)

module.exports = router
