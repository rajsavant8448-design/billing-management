import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, customers } from "@/db/schema.js";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatPhoneForWhatsApp(phone) {
  if (!phone) return null;
  
  const cleaned = phone.replace(/[\s\-\(\)]/g, '');
  
  if (cleaned.startsWith('+')) {
    return cleaned;
  }
  
  if (cleaned.startsWith('91') && cleaned.length === 12) {
    return '+' + cleaned;
  }
  
  if (cleaned.length === 10) {
    return '+91' + cleaned;
  }
  
  return '+' + cleaned;
}

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (!invoice.customerId) {
      return NextResponse.json({ error: "Invoice has no associated customer" }, { status: 400 });
    }

    const [customer] = await db
      .select()
      .from(customers)
      .where(eq(customers.id, invoice.customerId))
      .limit(1);

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    if (!customer.phone) {
      return NextResponse.json({ error: "Customer phone number is missing" }, { status: 400 });
    }

    const whatsappPhone = formatPhoneForWhatsApp(customer.phone);
    
    if (!whatsappPhone) {
      return NextResponse.json({ error: "Invalid phone number format" }, { status: 400 });
    }

    const isInterState = invoice.igstAmount > 0;
    
    const message = `Hello ${customer.name},\n\nThank you for your purchase!\n\nInvoice No: ${invoice.invoiceNumber}\nDate: ${formatDate(invoice.createdAt)}\nTotal Amount: ${formatCurrency(invoice.total)}\nPayment Status: ${invoice.paymentStatus}\n\n${isInterState ? `IGST (${invoice.igstRate}%): ${formatCurrency(invoice.igstAmount)}` : `CGST (${invoice.cgstRate}%): ${formatCurrency(invoice.cgstAmount)}\nSGST (${invoice.sgstRate}%): ${formatCurrency(invoice.sgstAmount)}`}\n\nPlease find your invoice PDF attached.\n\nThank you for choosing us!`;

    const whatsappUrl = `https://wa.me/${whatsappPhone.replace('+', '')}?text=${encodeURIComponent(message)}`;

    return NextResponse.json({
      success: true,
      whatsappUrl,
      customerName: customer.name,
      customerPhone: customer.phone,
      formattedPhone: whatsappPhone,
      message,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: formatDate(invoice.createdAt),
      totalAmount: formatCurrency(invoice.total),
      paymentStatus: invoice.paymentStatus,
      pdfUrl: `/invoices/${invoice.id}/print`,
    });
  } catch (error) {
    console.error("WhatsApp share error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}