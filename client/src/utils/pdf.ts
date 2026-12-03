/**
 * PDF documents made in the browser with jsPDF:
 * prescriptions (with a verification QR code), invoices and lab reports.
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import QRCode from 'qrcode'
import type { ClinicSettings, Invoice, LabOrder, Patient, Prescription } from '@/types'
import { ageFromDob, formatDate, formatDateTime, genderLabel } from './format'

type RGB = [number, number, number]
const BRAND: RGB = [11, 62, 56]
const BRAND_MID: RGB = [15, 117, 102]
const MINT: RGB = [111, 201, 182]
const INK: RGB = [16, 42, 51]
const MUTED: RGB = [100, 116, 139]
const RED: RGB = [204, 52, 57]

// jsPDF's built-in fonts cannot draw the rupee sign, so PDFs use "Rs."
const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-IN')}`

function lastY(doc: jsPDF): number {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60
}

function drawHeader(doc: jsPDF, s: ClinicSettings, title: string, code: string) {
  doc.setFillColor(...BRAND)
  doc.rect(0, 0, 210, 30, 'F')
  // ECG trace logo
  doc.setDrawColor(...MINT)
  doc.setLineWidth(0.9)
  const pts: [number, number][] = [[12, 16], [16, 16], [17.6, 11], [20, 21], [22, 13], [23.5, 16], [27, 16]]
  for (let i = 0; i < pts.length - 1; i++) doc.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(s.clinicName, 32, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(s.address, 32, 19)
  doc.text(`${s.phone}   ${s.email}`, 32, 24)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(title, 198, 13, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(code, 198, 19, { align: 'right' })
  doc.setTextColor(...INK)
}

function drawFooter(doc: jsPDF, note: string) {
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.3)
    doc.line(12, 284, 198, 284)
    doc.setFontSize(7.5)
    doc.setTextColor(...MUTED)
    doc.text(note, 12, 289)
    doc.text(`Page ${i} of ${pages}`, 198, 289, { align: 'right' })
  }
}

function labelValue(doc: jsPDF, label: string, value: string, x: number, y: number, width = 85) {
  doc.setFontSize(7.5)
  doc.setTextColor(...MUTED)
  doc.text(label, x, y)
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  const lines = doc.splitTextToSize(value || '-', width)
  doc.text(lines, x, y + 5)
  return y + 5 + lines.length * 4.6
}

function patientLine(p?: Patient): string {
  if (!p) return '-'
  const age = ageFromDob(p.dob)
  return [age !== null ? `${age} yrs` : '', genderLabel(p.gender), p.bloodGroup ? `Blood group ${p.bloodGroup}` : ''].filter(Boolean).join(', ')
}

export async function downloadPrescriptionPdf(rx: Prescription, settings: ClinicSettings): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  drawHeader(doc, settings, 'Prescription', rx.code)

  const doctorName = rx.doctor?.user?.name ?? 'Doctor'
  let y = 42
  const left = labelValue(doc, 'Doctor', `${doctorName}\n${rx.doctor?.qualification ?? ''}\nReg. no. ${rx.doctor?.registrationNo ?? '-'}`, 12, y)
  const right = labelValue(doc, 'Patient', `${rx.patient?.user?.name ?? 'Patient'} (${rx.patient?.code ?? ''})\n${patientLine(rx.patient)}\nDate: ${formatDate(rx.createdAt)}`, 110, y)
  y = Math.max(left, right) + 4

  doc.setDrawColor(226, 232, 240)
  doc.line(12, y, 198, y)
  y += 8
  y = labelValue(doc, 'Diagnosis', rx.diagnosis, 12, y, 180) + 3

  doc.setFont('times', 'bolditalic')
  doc.setFontSize(20)
  doc.setTextColor(...BRAND_MID)
  doc.text('Rx', 12, y + 5)
  doc.setFont('helvetica', 'normal')

  autoTable(doc, {
    startY: y + 9,
    head: [['#', 'Medicine', 'Dose', 'When', 'For', 'Instructions']],
    body: rx.medicines.map((m, i) => [String(i + 1), m.name, m.dosage, m.frequency, m.duration, m.instructions]),
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2.5, textColor: INK, lineColor: [226, 232, 240] },
    headStyles: { fillColor: BRAND_MID, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 48, fontStyle: 'bold' } },
    margin: { left: 12, right: 12 },
  })
  y = lastY(doc) + 8

  if (rx.advice) y = labelValue(doc, 'Advice', rx.advice, 12, y, 130) + 3
  if (rx.followUpDate) y = labelValue(doc, 'Follow-up', formatDate(rx.followUpDate), 12, y, 130) + 3
  if (rx.source === 'ocr') {
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(`Digitised from a paper prescription with AI OCR${rx.ocrConfidence ? ` (confidence ${Math.round(rx.ocrConfidence * 100)}%)` : ''}.`, 12, y + 2)
    y += 6
  }

  // Verification QR code: anyone (e.g. a pharmacist) can scan it to confirm the prescription is genuine
  const verifyUrl = `${window.location.origin}/verify/${rx.code}`
  const qr = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 260, color: { dark: '#0b3e38', light: '#ffffff' } })
  const qrY = Math.max(y + 4, 230)
  doc.addImage(qr, 'PNG', 166, qrY, 32, 32)
  doc.setFontSize(7)
  doc.setTextColor(...MUTED)
  doc.text('Scan to verify', 182, qrY + 35, { align: 'center' })

  doc.setDrawColor(...INK)
  doc.line(12, qrY + 24, 80, qrY + 24)
  doc.setFontSize(9)
  doc.setTextColor(...INK)
  doc.text(doctorName, 12, qrY + 29)
  doc.setFontSize(7.5)
  doc.setTextColor(...MUTED)
  doc.text('Digitally signed through MediConnect', 12, qrY + 33)

  drawFooter(doc, `Generated ${formatDateTime(new Date())}. Verify at ${verifyUrl}`)
  doc.save(`${rx.code}.pdf`)
}

export function downloadInvoicePdf(inv: Invoice, settings: ClinicSettings): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  drawHeader(doc, settings, 'Invoice', inv.code)
  let y = 42
  const left = labelValue(doc, 'Billed to', `${inv.patient?.user?.name ?? 'Patient'} (${inv.patient?.code ?? ''})\n${inv.patient?.user?.phone ?? ''}\n${inv.patient?.address ?? ''}`, 12, y)
  const right = labelValue(doc, 'Invoice details', `Date: ${formatDate(inv.createdAt)}\nStatus: ${inv.status.toUpperCase()}${inv.paidAt ? `\nPaid on: ${formatDateTime(inv.paidAt)}` : ''}`, 120, y, 78)
  y = Math.max(left, right) + 4

  autoTable(doc, {
    startY: y,
    head: [['Description', 'Type', 'Qty', 'Rate', 'Amount']],
    body: inv.items.map((i) => [i.description, i.category, String(i.quantity), rs(i.unitPrice), rs(i.unitPrice * i.quantity)]),
    theme: 'striped',
    styles: { fontSize: 9.5, cellPadding: 3, textColor: INK },
    headStyles: { fillColor: BRAND_MID, textColor: 255 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    margin: { left: 12, right: 12 },
  })
  y = lastY(doc) + 6
  const rows: [string, string][] = [['Subtotal', rs(inv.subtotal)]]
  if (inv.discount) rows.push(['Discount', `- ${rs(inv.discount)}`])
  rows.push([`Tax (${inv.taxPercent}%)`, rs(inv.tax)])
  doc.setFontSize(10)
  for (const [label, value] of rows) {
    doc.setTextColor(...MUTED)
    doc.text(label, 150, y, { align: 'right' })
    doc.setTextColor(...INK)
    doc.text(value, 198, y, { align: 'right' })
    y += 6
  }
  doc.setDrawColor(...INK)
  doc.line(120, y - 2, 198, y - 2)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Total', 150, y + 4, { align: 'right' })
  doc.text(rs(inv.total), 198, y + 4, { align: 'right' })
  doc.setFont('helvetica', 'normal')

  if (inv.status === 'paid') {
    doc.setTextColor(...BRAND_MID)
    doc.setDrawColor(...BRAND_MID)
    doc.setLineWidth(0.8)
    doc.roundedRect(12, y - 6, 42, 14, 2, 2)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text('PAID', 33, y + 3, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(`${(inv.paymentMethod ?? '').toUpperCase()}${inv.transactionRef ? `  Ref ${inv.transactionRef}` : ''}`, 12, y + 14)
  }

  drawFooter(doc, `GSTIN ${settings.gstin}. This is a computer-generated invoice and does not need a signature.`)
  doc.save(`${inv.code}.pdf`)
}

export function downloadLabReportPdf(order: LabOrder, settings: ClinicSettings): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  drawHeader(doc, settings, 'Laboratory report', order.code)
  let y = 42
  const left = labelValue(doc, 'Patient', `${order.patient?.user?.name ?? 'Patient'} (${order.patient?.code ?? ''})\n${patientLine(order.patient)}`, 12, y)
  const right = labelValue(
    doc,
    'Sample',
    `${order.test?.sampleType ?? ''}\nCollected: ${formatDateTime(order.sampleCollectedAt)}\nReported: ${formatDateTime(order.completedAt)}`,
    120,
    y,
    78,
  )
  y = Math.max(left, right) + 1
  y = labelValue(doc, 'Referred by', order.doctor?.user?.name ?? 'Self / walk-in', 12, y) + 4

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...BRAND)
  doc.text(order.test?.name ?? 'Test', 12, y)
  doc.setFont('helvetica', 'normal')

  autoTable(doc, {
    startY: y + 4,
    head: [['Parameter', 'Result', 'Unit', 'Reference range', 'Flag']],
    body: (order.results ?? []).map((r) => [r.parameter, r.value, r.unit, r.refRange, r.flag === 'normal' ? '' : r.flag === 'abnormal' ? 'Abnormal' : r.flag === 'high' ? 'High' : 'Low']),
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3, textColor: INK, lineColor: [226, 232, 240] },
    headStyles: { fillColor: BRAND_MID, textColor: 255 },
    didParseCell: (data) => {
      const row = order.results?.[data.row.index]
      if (data.section === 'body' && row && row.flag !== 'normal' && (data.column.index === 1 || data.column.index === 4)) {
        data.cell.styles.textColor = RED
        data.cell.styles.fontStyle = 'bold'
      }
    },
    margin: { left: 12, right: 12 },
  })
  y = lastY(doc) + 8
  if (order.remarks) y = labelValue(doc, 'Remarks', order.remarks, 12, y, 180) + 4
  labelValue(doc, 'Verified by', `${order.technician?.name ?? 'Lab technician'}, MediConnect Laboratory`, 12, y, 180)
  drawFooter(doc, 'Results relate only to the sample tested. Interpret with clinical findings.')
  doc.save(`${order.code}-${order.test?.code ?? 'report'}.pdf`)
}
