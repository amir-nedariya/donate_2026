const Donation = require("../models/Donation.model")
const User = require("../models/User.model")
const YearData = require("../models/YearData.model")
const PDFDocument = require("pdfkit")
const ExcelJS = require("exceljs")

exports.generateReport = async (req, res) => {
  try {
    const { year, month, startDate, endDate, format } = req.query

    const query = {}

    if (year) {
      query.year = Number.parseInt(year)
    }

    if (month) {
      query.month = Number.parseInt(month)
    }

    if (startDate && endDate) {
      query.paymentDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate),
      }
    }

    const donations = await Donation.find(query).populate("userId", "name email").sort({ year: -1, month: -1 })

    const totalReceived = donations.filter((d) => d.status === "PAID").reduce((sum, d) => sum + d.amount, 0)

    const reportData = {
      donations,
      totalReceived,
      totalRecords: donations.length,
      filters: { year, month, startDate, endDate },
    }

    if (format === "pdf") {
      return generatePDFReport(reportData, res)
    } else if (format === "excel") {
      return generateExcelReport(reportData, res)
    } else {
      return res.status(200).json({
        success: true,
        report: reportData,
      })
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
}

const generatePDFReport = (reportData, res) => {
  const doc = new PDFDocument({ margin: 50 })

  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", "attachment; filename=donation-report.pdf")

  doc.pipe(res)

  doc.fontSize(20).text("Donation Report", { align: "center" })
  doc.moveDown()
  doc.fontSize(12).text(`Total Received: ₹${reportData.totalReceived}`)
  doc.text(`Total Records: ${reportData.totalRecords}`)
  doc.moveDown()

  doc.fontSize(10)
  reportData.donations.forEach((donation, index) => {
    doc.text(
      `${index + 1}. ${donation.userId?.name || "N/A"} - ${donation.year}/${donation.month} - ₹${donation.amount} - ${donation.status}`,
    )
  })

  doc.end()
}

const generateExcelReport = async (reportData, res) => {
  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet("Donation Report")

  worksheet.columns = [
    { header: "Name", key: "name", width: 20 },
    { header: "Email", key: "email", width: 25 },
    { header: "Year", key: "year", width: 10 },
    { header: "Month", key: "month", width: 10 },
    { header: "Amount", key: "amount", width: 15 },
    { header: "Status", key: "status", width: 15 },
    { header: "Payment Date", key: "paymentDate", width: 20 },
  ]

  reportData.donations.forEach((donation) => {
    worksheet.addRow({
      name: donation.userId?.name || "N/A",
      email: donation.userId?.email || "N/A",
      year: donation.year,
      month: donation.month,
      amount: donation.amount,
      status: donation.status,
      paymentDate: donation.paymentDate ? new Date(donation.paymentDate).toLocaleDateString() : "N/A",
    })
  })

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  res.setHeader("Content-Disposition", "attachment; filename=donation-report.xlsx")

  await workbook.xlsx.write(res)
  res.end()
}
