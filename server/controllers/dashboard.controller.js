const User = require("../models/User.model")
const Donation = require("../models/Donation.model")
const YearData = require("../models/YearData.model")

exports.getAdminDashboard = async (req, res) => {
  try {
    const year = Number.parseInt(req.query.year) || new Date().getFullYear()

    // Get or create year data
    let yearData = await YearData.findOne({ year })
    if (!yearData) {
      yearData = await YearData.create({
        year,
        fixedAmount: 0,
        isReadOnly: year < new Date().getFullYear(),
      })
    }

    // Recalculate
    const activeUsers = await User.find({
      isActive: true,
      joinYear: { $lte: year },
    })

    const activeUsersCount = activeUsers.length
    const expectedAmount = activeUsersCount * yearData.fixedAmount * 12

    const donations = await Donation.find({ year, status: "PAID" })
    const receivedAmount = donations.reduce((sum, d) => sum + d.amount, 0)
    const pendingAmount = Math.max(0, expectedAmount - receivedAmount)

    yearData.activeUsersCount = activeUsersCount
    yearData.expectedAmount = expectedAmount
    yearData.receivedAmount = receivedAmount
    yearData.pendingAmount = pendingAmount
    await yearData.save()

    // Monthly breakdown
    const monthlyData = []
    for (let month = 1; month <= 12; month++) {
      const monthDonations = await Donation.find({ year, month, status: "PAID" })
      const monthTotal = monthDonations.reduce((sum, d) => sum + d.amount, 0)
      monthlyData.push({
        month,
        amount: monthTotal,
      })
    }

    res.status(200).json({
      success: true,
      dashboard: {
        year,
        activeUsersCount,
        expectedAmount,
        receivedAmount,
        pendingAmount,
        fixedAmount: yearData.fixedAmount,
        monthlyData,
        isReadOnly: yearData.isReadOnly,
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

exports.getUserDashboard = async (req, res) => {
  try {
    const userId = req.user.id
    const year = Number.parseInt(req.query.year) || new Date().getFullYear()

    // Get user donations for the year
    let donations = await Donation.find({ userId, year }).sort({ month: 1 })

    // Initialize if not exists
    if (donations.length === 0) {
      const donationRecords = []
      for (let month = 1; month <= 12; month++) {
        donationRecords.push({
          userId,
          year,
          month,
          amount: 0,
          status: "PENDING",
          enteredBy: userId,
        })
      }
      donations = await Donation.insertMany(donationRecords)
    }

    // Calculate totals
    const yearTotal = donations.filter((d) => d.status === "PAID").reduce((sum, d) => sum + d.amount, 0)

    const allDonations = await Donation.find({ userId, status: "PAID" })
    const lifetimeTotal = allDonations.reduce((sum, d) => sum + d.amount, 0)

    const paidMonths = donations.filter((d) => d.status === "PAID").length
    const unpaidMonths = 12 - paidMonths

    res.status(200).json({
      success: true,
      dashboard: {
        year,
        donations,
        yearTotal,
        lifetimeTotal,
        paidMonths,
        unpaidMonths,
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}
