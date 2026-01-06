const User = require("../models/User.model")
const Donation = require("../models/Donation.model")

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 })

    res.status(200).json({
      success: true,
      count: users.length,
      users,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password")

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      })
    }

    // Calculate lifetime total
    const donations = await Donation.find({ userId: user._id, status: "PAID" })
    const lifetimeTotal = donations.reduce((sum, d) => sum + d.amount, 0)

    // Current year total
    const currentYear = new Date().getFullYear()
    const currentYearTotal = donations.filter((d) => d.year === currentYear).reduce((sum, d) => sum + d.amount, 0)

    res.status(200).json({
      success: true,
      user: {
        ...user.toObject(),
        lifetimeTotal,
        currentYearTotal,
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body

    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists with this email",
      })
    }

    const user = await User.create({
      name,
      email,
      password,
      role: role || "USER",
      joinYear: new Date().getFullYear(),
    })

    res.status(201).json({
      success: true,
      message: "User created successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        joinYear: user.joinYear,
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.deactivateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      })
    }

    user.isActive = false
    user.deactivatedAt = new Date()
    await user.save()

    res.status(200).json({
      success: true,
      message: "User deactivated successfully",
      user,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.reactivateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      })
    }

    user.isActive = true
    user.deactivatedAt = null
    await user.save()

    res.status(200).json({
      success: true,
      message: "User reactivated successfully",
      user,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
