const Notification = require("../models/Notification.model")
const User = require("../models/User.model")

exports.getUserNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({
      recipientId: req.user.id,
    }).sort({ createdAt: -1 })

    const unreadCount = notifications.filter((n) => !n.isRead).length

    res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id)

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      })
    }

    if (notification.recipientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized",
      })
    }

    notification.isRead = true
    await notification.save()

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
      notification,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.sendNotification = async (req, res) => {
  try {
    const { recipientIds, type, title, message } = req.body

    if (!recipientIds || recipientIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one recipient",
      })
    }

    const notifications = recipientIds.map((recipientId) => ({
      recipientId,
      type: type || "ANNOUNCEMENT",
      title,
      message,
    }))

    await Notification.insertMany(notifications)

    res.status(201).json({
      success: true,
      message: `Notification sent to ${recipientIds.length} user(s)`,
      count: recipientIds.length,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany({ recipientId: req.user.id, isRead: false }, { isRead: true })

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
