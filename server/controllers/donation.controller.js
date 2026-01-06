const Donation = require("../models/Donation.model")
const User = require("../models/User.model")
const YearData = require("../models/YearData.model")
const Notification = require("../models/Notification.model")

// Initialize year data if not exists
const initializeYearData = async (year, fixedAmount = 0) => {
  let yearData = await YearData.findOne({ year })

  if (!yearData) {
    const currentYear = new Date().getFullYear()
    yearData = await YearData.create({
      year,
      fixedAmount,
      isReadOnly: year < currentYear,
    })
  }

  return yearData
}

// Initialize donations for a user for a specific year
const initializeUserDonations = async (userId, year) => {
  const existingDonations = await Donation.find({ userId, year })

  if (existingDonations.length === 0) {
    const donations = []
    for (let month = 1; month <= 12; month++) {
      donations.push({
        userId,
        year,
        month,
        amount: 0,
        status: "PENDING",
        enteredBy: userId,
      })
    }
    await Donation.insertMany(donations)
  }
}

// Recalculate year totals
const recalculateYearData = async (year) => {
  const yearData = await YearData.findOne({ year })
  if (!yearData) return

  const activeUsers = await User.find({
    isActive: true,
    joinYear: { $lte: year },
  })

  const activeUsersCount = activeUsers.length
  const expectedAmount = activeUsersCount * yearData.fixedAmount * 12

  const donations = await Donation.find({ year, status: "PAID" })
  const receivedAmount = donations.reduce((sum, d) => sum + d.amount, 0)
  const pendingAmount = expectedAmount - receivedAmount

  yearData.activeUsersCount = activeUsersCount
  yearData.expectedAmount = expectedAmount
  yearData.receivedAmount = receivedAmount
  yearData.pendingAmount = Math.max(0, pendingAmount)

  await yearData.save()
}

exports.getDonationsByYear = async (req, res) => {
  try {
    const { year, userId } = req.query
    const targetYear = Number.parseInt(year) || new Date().getFullYear()
    const targetUserId = userId || req.user.id

    // Initialize year data if not exists
    await initializeYearData(targetYear)

    // Initialize user donations if not exists
    await initializeUserDonations(targetUserId, targetYear)

    const donations = await Donation.find({
      userId: targetUserId,
      year: targetYear,
    }).sort({ month: 1 })

    res.status(200).json({
      success: true,
      year: targetYear,
      donations,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.updateDonation = async (req, res) => {
  try {
    const { userId, year, month, amount } = req.body

    const targetYear = Number.parseInt(year)
    const currentYear = new Date().getFullYear()

    // Check if year is read-only
    if (targetYear < currentYear) {
      return res.status(403).json({
        success: false,
        message: "Cannot modify past year data. Past years are read-only.",
      })
    }

    // Find or create donation entry
    let donation = await Donation.findOne({ userId, year: targetYear, month })

    if (!donation) {
      donation = await Donation.create({
        userId,
        year: targetYear,
        month,
        amount: Number.parseFloat(amount),
        status: Number.parseFloat(amount) > 0 ? "PAID" : "PENDING",
        paymentDate: Number.parseFloat(amount) > 0 ? new Date() : null,
        enteredBy: req.user.id,
      })
    } else {
      donation.amount = Number.parseFloat(amount)
      donation.status = Number.parseFloat(amount) > 0 ? "PAID" : "PENDING"
      donation.paymentDate = Number.parseFloat(amount) > 0 ? new Date() : null
      donation.enteredBy = req.user.id
      await donation.save()
    }

    // Recalculate year totals
    await recalculateYearData(targetYear)

    // Create notification
    const user = await User.findById(userId)
    if (user && Number.parseFloat(amount) > 0) {
      await Notification.create({
        recipientId: userId,
        type: "PAYMENT_RECEIVED",
        title: "Payment Received",
        message: `Your donation of ₹${amount} for ${getMonthName(month)} ${targetYear} has been recorded.`,
        relatedYear: targetYear,
        relatedMonth: month,
      })
    }

    res.status(200).json({
      success: true,
      message: "Donation updated successfully",
      donation,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.getYearSummary = async (req, res) => {
  try {
    const year = Number.parseInt(req.query.year) || new Date().getFullYear()

    await initializeYearData(year)
    await recalculateYearData(year)

    const yearData = await YearData.findOne({ year })

    res.status(200).json({
      success: true,
      yearData,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.setFixedAmount = async (req, res) => {
  try {
    const { year, fixedAmount } = req.body
    const targetYear = Number.parseInt(year)

    let yearData = await YearData.findOne({ year: targetYear })

    if (!yearData) {
      yearData = await initializeYearData(targetYear, Number.parseFloat(fixedAmount))
    } else {
      yearData.fixedAmount = Number.parseFloat(fixedAmount)
      await yearData.save()
    }

    await recalculateYearData(targetYear)

    res.status(200).json({
      success: true,
      message: "Fixed amount updated successfully",
      yearData,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

const getMonthName = (month) => {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  return months[month - 1]
}




exports.getAllDonations = async (req, res) => {
  try {
    const now = new Date()

    const year = req.query.year
      ? Number.parseInt(req.query.year)
      : now.getFullYear()

    const month = req.query.month
      ? Number.parseInt(req.query.month)
      : now.getMonth() + 1 // current month default

    const search = req.query.search || ""

    const query = {
      year,
      month,
    }

    const donations = await Donation.find(query)
      .populate({
        path: "userId",
        match: search
          ? { name: { $regex: search, $options: "i" } }
          : {},
        select: "name email",
      })
      .sort({ "userId.name": 1 })

    // remove null users (due to search filter)
    const filtered = donations.filter((d) => d.userId)

    // separate PAID & PENDING
    const paid = filtered.filter((d) => d.status === "PAID")
    const pending = filtered.filter((d) => d.status === "PENDING")

    res.status(200).json({
      success: true,
      filters: {
        year,
        month,
        search,
      },
      summary: {
        total: filtered.length,
        paidCount: paid.length,
        pendingCount: pending.length,
      },
      paid,
      pending,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
