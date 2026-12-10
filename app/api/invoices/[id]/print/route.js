import { db } from "@/db/index.js";
import { invoices, invoiceItems, payments, businessSettings, customers } from "@/db/schema.js";
import { eq, and } from "drizzle-orm";
import { NextResponse } from "next/server";

async function getInvoiceData(invoiceId) {
  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!invoice) return null;

  const items = await db
    .select()
    .from(invoiceItems)
    .where(eq(invoiceItems.invoiceId, invoiceId));

  const paymentsList = await db
    .select()
    .from(payments)
    .where(eq(payments.invoiceId, invoiceId))
    .orderBy(payments.paymentDate);

  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, invoice.customerId))
    .limit(1);

  const [business] = await db
    .select()
    .from(businessSettings)
    .limit(1);

  return { invoice, items, payments: paymentsList, customer, business };
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function numberToWords(num) {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  
  const inWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + inWords(n % 100) : '');
    if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + inWords(n % 1000) : '');
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + inWords(n % 100000) : '');
    return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + inWords(n % 10000000) : '');
  };
  
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  
  let result = inWords(rupees) + ' Rupees';
  if (paise > 0) {
    result += ' and ' + inWords(paise) + ' Paise';
  }
  return result + ' Only';
}

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const { id } = resolvedParams;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return new NextResponse("Invalid invoice ID", { status: 400 });
    }

    const data = await getInvoiceData(invoiceId);
    
    if (!data) {
      return new NextResponse("Invoice not found", { status: 404 });
    }

    const { invoice, items, payments, customer, business } = data;
    const isInterState = invoice.igstAmount > 0;
    const gstEnabled = invoice.gstEnabled !== false; // default true for backward compatibility
    const totalInWords = numberToWords(parseFloat(invoice.total));

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${invoice.invoiceNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; font-size: 12px; color: #1f2937; line-height: 1.5; background: #fff; padding: 20px; }
    .invoice-container { max-width: 800px; margin: 0 auto; background: #fff; }
    
    /* Header */
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; border-bottom: 2px solid #1f2937; padding-bottom: 20px; }
    .business-info h1 { font-size: 28px; font-weight: 700; color: #1f2937; margin-bottom: 8px; }
    .business-info p { font-size: 13px; color: #6b7280; margin: 2px 0; }
    .business-info .gstin { font-weight: 600; color: #374151; }
    .invoice-title { text-align: right; }
    .invoice-title h2 { font-size: 32px; font-weight: 700; color: #1f2937; margin-bottom: 10px; }
    .invoice-meta { font-size: 13px; }
    .invoice-meta div { margin: 4px 0; }
    .invoice-meta strong { color: #374151; }
    
    /* Bill To */
    .bill-to { margin-bottom: 30px; }
    .section-title { font-size: 14px; font-weight: 600; color: #374151; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 10px; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; }
    .address-block { background: #f9fafb; padding: 15px; border-radius: 8px; border: 1px solid #e5e7eb; }
    .address-block .name { font-size: 16px; font-weight: 600; color: #1f2937; margin-bottom: 8px; }
    .address-block p { font-size: 13px; color: #6b7280; margin: 3px 0; }
    .address-block .gstin { font-weight: 600; color: #374151; }
    
    /* Items Table */
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
    .items-table th { background: #1f2937; color: #fff; font-weight: 600; text-align: left; padding: 12px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
    .items-table td { padding: 10px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
    .items-table tr:last-child td { border-bottom: 2px solid #1f2937; }
    .items-table tr:hover td { background: #f9fafb; }
    .items-table .text-center { text-align: center; }
    .items-table .text-right { text-align: right; }
    .items-table .product-name { font-weight: 500; color: #1f2937; }
    .items-table .product-sku { font-size: 11px; color: #9ca3af; }
    .items-table .amount { font-family: 'SF Mono', monospace; font-weight: 500; }
    
    /* Totals */
    .totals { display: flex; justify-content: flex-end; margin-bottom: 30px; }
    .totals-table { width: 350px; font-size: 13px; }
    .totals-table td { padding: 8px 12px; }
    .totals-table .label { text-align: left; color: #6b7280; }
    .totals-table .value { text-align: right; font-weight: 500; color: #1f2937; font-family: 'SF Mono', monospace; }
    .totals-table .grand-total { font-size: 16px; font-weight: 700; color: #1f2937; border-top: 2px solid #1f2937; padding-top: 12px; }
    .totals-table .paid-row { color: #16a34a; font-weight: 600; }
    .totals-table .balance-row { color: #dc2626; font-weight: 700; font-size: 14px; }
    
    /* Amount in Words */
    .amount-words { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin-bottom: 30px; }
    .amount-words strong { color: #374151; }
    .amount-words span { color: #1f2937; font-style: italic; }
    
    /* Payment History */
    .payments { margin-bottom: 30px; }
    .payments-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .payments-table th { background: #f3f4f6; color: #374151; font-weight: 600; text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #e5e7eb; }
    .payments-table td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
    .payments-table .method-badge { display: inline-block; padding: 2px 8px; background: #f3f4f6; border-radius: 12px; font-size: 11px; font-weight: 500; color: #374151; }
    .payments-table .status-badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; }
    .payments-table .status-completed { background: #dcfce7; color: #16a34a; }
    .payments-table .status-pending { background: #fef3c7; color: #92400e; }
    .payments-table .status-partial { background: #fef3c7; color: #92400e; }
    
    /* Footer */
    .footer { border-top: 2px solid #1f2937; padding-top: 20px; }
    .footer-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 20px; }
    .footer-section h4 { font-size: 13px; font-weight: 600; color: #374151; margin-bottom: 10px; }
    .footer-section p { font-size: 12px; color: #6b7280; margin: 4px 0; }
    .signature { text-align: right; margin-top: 30px; }
    .signature-line { display: inline-block; border-top: 1px solid #1f2937; width: 200px; padding-top: 8px; font-size: 13px; font-weight: 500; color: #1f2937; }
    
    /* Notes */
    .notes { background: #fef3c7; border: 1px solid #fcd34d; border-radius: 8px; padding: 15px; margin-bottom: 20px; }
    .notes strong { color: #92400e; }
    
    /* Print Styles */
    @media print {
      body { padding: 0; }
      .invoice-container { max-width: none; }
      .no-print { display: none !important; }
      @page { margin: 15mm; }
    }
  </style>
</head>
<body>
  <div class="invoice-container">
    <!-- Header -->
    <div class="header">
      <div class="business-info">
        <h1>${business?.businessName || "Business Name"}</h1>
        ${business?.businessAddress ? `<p>${business.businessAddress.replace(/\n/g, '<br>')}</p>` : ''}
        ${business?.businessPhone ? `<p>Phone: ${business.businessPhone}</p>` : ''}
        ${business?.businessEmail ? `<p>Email: ${business.businessEmail}</p>` : ''}
        ${business?.businessGstin ? `<p class="gstin">GSTIN: ${business.businessGstin}</p>` : ''}
      </div>
      <div class="invoice-title">
        <h2>${gstEnabled ? 'TAX INVOICE' : 'INVOICE'}</h2>
        <div class="invoice-meta">
          <div><strong>Invoice #:</strong> ${invoice.invoiceNumber}</div>
          <div><strong>Sale #:</strong> ${invoice.saleNumber}</div>
          <div><strong>Date:</strong> ${formatDate(invoice.createdAt)}</div>
          <div><strong>Due Date:</strong> ${invoice.dueDate ? formatDate(invoice.dueDate) : "—"}</div>
          ${gstEnabled ? `<div><strong>Type:</strong> ${isInterState ? "Inter-State Supply (IGST)" : "Intra-State Supply (CGST + SGST)"}</div>` : ''}
        </div>
      </div>
    
    <!-- Bill To -->
    <div class="bill-to">
      <div class="section-title">Bill To</div>
      <div class="address-block">
        <div class="name">${invoice.customerName}</div>
        ${customer?.address ? `<p>${customer.address.replace(/\n/g, '<br>')}</p>` : (invoice.customerAddress ? `<p>${invoice.customerAddress.replace(/\n/g, '<br>')}</p>` : '')}
        ${invoice.customerPhone ? `<p>Phone: ${invoice.customerPhone}</p>` : ''}
        ${invoice.customerGstin ? `<p class="gstin">GSTIN: ${invoice.customerGstin}</p>` : ''}
        ${invoice.customerState ? `<p>State: ${invoice.customerState} ${invoice.customerState === (business?.businessState || '') ? '(Intra-State)' : '(Inter-State)'}</p>` : ''}
      </div>
    </div>
    
    <!-- Items Table -->
    <table class="items-table">
      <thead>
        <tr>
          <th style="width: 5%;">#</th>
          <th style="width: 28%;">Description</th>
          <th style="width: 8%;">HSN/SAC</th>
          <th style="width: 7%;" class="text-center">Qty</th>
          <th style="width: 7%;" class="text-center">Unit</th>
          <th style="width: 10%;" class="text-right">Rate</th>
          <th style="width: 8%;" class="text-right">Disc.</th>
          <th style="width: 10%;" class="text-right">Taxable</th>
          ${gstEnabled ? (isInterState ? '<th style="width: 7%;" class="text-right">IGST</th>' : '<th style="width: 7%;" class="text-right">CGST</th><th style="width: 7%;" class="text-right">SGST</th>') : ''}
          <th style="width: 10%;" class="text-right">Total</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((item, index) => `
        <tr>
          <td class="text-center">${index + 1}</td>
          <td>
            <div class="product-name">${item.productName}</div>
            ${item.productSku ? `<div class="product-sku">SKU: ${item.productSku}</div>` : ''}
          </td>
          <td class="text-center">${item.categoryName || '-'}</td>
          <td class="text-center">${item.quantity}</td>
          <td class="text-center">${item.unit || 'pcs'}</td>
          <td class="text-right amount">${formatCurrency(item.price)}</td>
          <td class="text-right">${item.discount > 0 ? (item.discountType === 'percentage' ? item.discount + '%' : formatCurrency(item.discount)) : '-'}</td>
          <td class="text-right amount">${formatCurrency(item.taxableAmount)}</td>
          ${gstEnabled ? (isInterState ? `
          <td class="text-right amount">${item.igstAmount > 0 ? formatCurrency(item.igstAmount) : '-'}</td>
          ` : `
          <td class="text-right amount">${item.cgstAmount > 0 ? formatCurrency(item.cgstAmount) : '-'}</td>
          <td class="text-right amount">${item.sgstAmount > 0 ? formatCurrency(item.sgstAmount) : '-'}</td>
          `) : ''}
          <td class="text-right amount">${formatCurrency(item.total)}</td>
        </tr>
        `).join('')}
      </tbody>
    </table>
    
    <!-- Totals -->
    <div class="totals">
      <table class="totals-table">
        <tr>
          <td class="label">Subtotal</td>
          <td class="value">${formatCurrency(invoice.subtotal)}</td>
        </tr>
        ${invoice.discountAmount > 0 ? `
        <tr>
          <td class="label">Discount</td>
          <td class="value">- ${formatCurrency(invoice.discountAmount)}</td>
        </tr>
        ` : ''}
        <tr>
          <td class="label">Taxable Amount</td>
          <td class="value">${formatCurrency(invoice.taxableAmount)}</td>
        </tr>
        ${gstEnabled ? (isInterState ? `
        <tr>
          <td class="label">IGST (${invoice.igstRate}%)</td>
          <td class="value">${formatCurrency(invoice.igstAmount)}</td>
        </tr>
        ` : `
        <tr>
          <td class="label">CGST (${invoice.cgstRate}%)</td>
          <td class="value">${formatCurrency(invoice.cgstAmount)}</td>
        </tr>
        <tr>
          <td class="label">SGST (${invoice.sgstRate}%)</td>
          <td class="value">${formatCurrency(invoice.sgstAmount)}</td>
        </tr>
        `) : ''}
        <tr class="grand-total">
          <td class="label">Grand Total</td>
          <td class="value">${formatCurrency(invoice.total)}</td>
        </tr>
        ${invoice.paidAmount > 0 ? `
        <tr class="paid-row">
          <td class="label">Paid</td>
          <td class="value">${formatCurrency(invoice.paidAmount)}</td>
        </tr>
        <tr class="balance-row">
          <td class="label">Balance Due</td>
          <td class="value">${formatCurrency(invoice.balanceAmount)}</td>
        </tr>
        ` : ''}
      </table>
    </div>
    
    <!-- Amount in Words -->
    <div class="amount-words">
      <strong>Amount in Words: </strong><span>${totalInWords}</span>
    </div>
    
    ${payments.length > 0 ? `
    <!-- Payment History -->
    <div class="payments">
      <div class="section-title">Payment History</div>
      <table class="payments-table">
        <thead>
          <tr>
            <th style="width: 15%;">Date</th>
            <th style="width: 15%;">Method</th>
            <th style="width: 15%;">Amount</th>
            <th style="width: 25%;">Reference</th>
            <th style="width: 15%;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map(payment => `
          <tr>
            <td>${formatDate(payment.paymentDate)}</td>
            <td><span class="method-badge">${payment.paymentMethod.toUpperCase()}</span></td>
            <td class="amount">${formatCurrency(payment.amount)}</td>
            <td>${payment.paymentReference || '-'}</td>
            <td><span class="status-badge status-${payment.status}">${payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}</span></td>
          </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    ` : ''}
    
    ${invoice.notes ? `
    <div class="notes">
      <strong>Notes: </strong><span>${invoice.notes}</span>
    </div>
    ` : ''}
    
    <!-- Footer -->
    <div class="footer">
      <div class="footer-grid">
        <div class="footer-section">
          <h4>Business Details</h4>
          ${business?.businessGstin ? `<p><strong>GSTIN:</strong> ${business.businessGstin}</p>` : ''}
          ${business?.businessPhone ? `<p><strong>Phone:</strong> ${business.businessPhone}</p>` : ''}
          ${business?.businessEmail ? `<p><strong>Email:</strong> ${business.businessEmail}</p>` : ''}
          ${business?.businessAddress ? `<p><strong>Address:</strong> ${business.businessAddress.split('\n')[0]}</p>` : ''}
        </div>
        <div class="footer-section">
          <h4>Bank Details</h4>
          <p>Account Name: ${business?.businessName || 'Business Name'}</p>
          <p>Account Number: ________________</p>
          <p>IFSC: ________________</p>
          <p>Bank: ________________</p>
        </div>
      </div>
      
      <div class="signature">
        <div class="signature-line">Authorized Signatory</div>
      </div>
      
      <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #9ca3af; text-align: center;">
        This is a computer-generated invoice. No signature required if digitally signed.
      </div>
    </div>
  </div>
  
  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>
    `;

    return new NextResponse(html, {
      headers: {
        'Content-Type': 'text/html',
      },
    });
  } catch (error) {
    console.error("Invoice print error:", error);
    return new NextResponse("Internal server error: " + error.message, { status: 500 });
  }
}