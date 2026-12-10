import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, customers, users, stockMovements, businessSettings } from "@/db/schema.js";
import { eq, count, desc, and, or, ilike, gte, lte, sql, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

function generateInvoiceNumber(business, year) {
  const prefix = business?.invoicePrefix || "INV";
  const sequence = String(business?.invoiceSequence || 1).padStart(3, "0");
  return `${prefix}-${year}-${sequence}`;
}

async function getBusinessSettings(tx) {
  const [business] = await tx.select().from(businessSettings).limit(1);
  return business;
}

async function getNextInvoiceNumber(tx) {
  const business = await getBusinessSettings(tx);
  const year = new Date().getFullYear();
  
  if (!business) {
    return `INV-${year}-001`;
  }

  const invoiceNumber = generateInvoiceNumber(business, year);
  
  await tx
    .update(businessSettings)
    .set({ invoiceSequence: (business.invoiceSequence || 1) + 1, updatedAt: new Date() })
    .where(eq(businessSettings.id, business.id));

  return invoiceNumber;
}

function calculateGST(taxableAmount, gstRate, isInterState, gstEnabled = true) {
  if (!gstEnabled || gstRate === 0) {
    return { cgstRate: 0, cgstAmount: 0, sgstRate: 0, sgstAmount: 0, igstRate: 0, igstAmount: 0, gstAmount: 0 };
  }
  if (isInterState) {
    const igstRate = gstRate;
    const igstAmount = (taxableAmount * igstRate) / 100;
    return { cgstRate: 0, cgstAmount: 0, sgstRate: 0, sgstAmount: 0, igstRate, igstAmount, gstAmount: igstAmount };
  } else {
    const cgstRate = gstRate / 2;
    const sgstRate = gstRate / 2;
    const cgstAmount = (taxableAmount * cgstRate) / 100;
    const sgstAmount = (taxableAmount * sgstRate) / 100;
    return { cgstRate, cgstAmount, sgstRate, sgstAmount, igstRate: 0, igstAmount: 0, gstAmount: cgstAmount + sgstAmount };
  }
}

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const paymentStatus = searchParams.get("paymentStatus") || "";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const offset = (page - 1) * limit;

    const whereConditions = [];

    if (search) {
      whereConditions.push(
        or(
          ilike(invoices.invoiceNumber, `%${search}%`),
          ilike(invoices.saleNumber, `%${search}%`),
          ilike(invoices.customerName, `%${search}%`),
          ilike(invoices.customerPhone, `%${search}%`)
        )
      );
    }

    if (status) {
      whereConditions.push(eq(invoices.status, status));
    }

    if (paymentStatus) {
      whereConditions.push(eq(invoices.paymentStatus, paymentStatus));
    }

    if (startDate) {
      whereConditions.push(gte(invoices.createdAt, new Date(startDate)));
    }

    if (endDate) {
      whereConditions.push(lte(invoices.createdAt, new Date(endDate + "T23:59:59")));
    }

    const [invoicesList, totalResult] = await Promise.all([
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          saleNumber: invoices.saleNumber,
          customerName: invoices.customerName,
          customerPhone: invoices.customerPhone,
          customerState: invoices.customerState,
          gstEnabled: invoices.gstEnabled,
          subtotal: invoices.subtotal,
          discount: invoices.discount,
          discountAmount: invoices.discountAmount,
          taxableAmount: invoices.taxableAmount,
          cgstRate: invoices.cgstRate,
          cgstAmount: invoices.cgstAmount,
          sgstRate: invoices.sgstRate,
          sgstAmount: invoices.sgstAmount,
          igstRate: invoices.igstRate,
          igstAmount: invoices.igstAmount,
          gstAmount: invoices.gstAmount,
          total: invoices.total,
          paidAmount: invoices.paidAmount,
          balanceAmount: invoices.balanceAmount,
          status: invoices.status,
          paymentStatus: invoices.paymentStatus,
          dueDate: invoices.dueDate,
          createdAt: invoices.createdAt,
          updatedAt: invoices.updatedAt,
        })
        .from(invoices)
        .where(and(...whereConditions))
        .orderBy(desc(invoices.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(invoices).where(and(...whereConditions)),
    ]);

    return NextResponse.json({
      invoices: invoicesList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Invoices fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const {
      customerId,
      items,
      discount = 0,
      discountType = "percentage",
      notes,
      dueDate,
      gstEnabled = true,
    } = body;

    if (!customerId || !items || items.length === 0) {
      return NextResponse.json({ error: "Customer and at least one item are required" }, { status: 400 });
    }

    const [customer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.isActive, true)))
      .limit(1);

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const business = await db.select().from(businessSettings).limit(1);
    const businessState = business[0]?.businessState;
    const isInterState = businessState && customer.state && businessState !== customer.state;

    let subtotal = 0;
    const processedItems = [];

    for (const item of items) {
      if (!item.productId || !item.quantity || item.quantity <= 0) {
        return NextResponse.json({ error: "Invalid item data" }, { status: 400 });
      }

      const [product] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, item.productId), eq(products.isActive, true)))
        .limit(1);

      if (!product) {
        return NextResponse.json({ error: `Product not found: ${item.productId}` }, { status: 404 });
      }

      if (product.stock < item.quantity) {
        return NextResponse.json({ error: `Insufficient stock for ${product.name}. Available: ${product.stock} ${product.unit}` }, { status: 400 });
      }

      const price = parseFloat(item.price || product.price);
      const gstRate = parseFloat(item.gstRate || product.gstRate);
      
      // Validate GST rate (0-100)
      if (gstEnabled && (isNaN(gstRate) || gstRate < 0 || gstRate > 100)) {
        return NextResponse.json({ error: `Invalid GST rate: ${gstRate}. Must be between 0 and 100.` }, { status: 400 });
      }

      const itemDiscount = parseFloat(item.discount || 0);
      const itemDiscountType = item.discountType || "percentage";

      let discountAmount = 0;
      if (itemDiscount > 0) {
        if (itemDiscountType === "percentage") {
          discountAmount = (price * item.quantity * itemDiscount) / 100;
        } else {
          discountAmount = itemDiscount * item.quantity;
        }
      }

      const taxableAmount = price * item.quantity - discountAmount;
      const gst = calculateGST(taxableAmount, gstRate, isInterState, gstEnabled);
      const total = taxableAmount + gst.gstAmount;

      subtotal += price * item.quantity;

      processedItems.push({
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        categoryName: product.categoryName,
        price,
        quantity: item.quantity,
        unit: product.unit,
        gstRate,
        cgstRate: gst.cgstRate,
        cgstAmount: gst.cgstAmount,
        sgstRate: gst.sgstRate,
        sgstAmount: gst.sgstAmount,
        igstRate: gst.igstRate,
        igstAmount: gst.igstAmount,
        discount: itemDiscount,
        discountAmount,
        taxableAmount,
        total,
      });
    }

    const overallDiscountAmount = discountType === "percentage" ? (subtotal * discount) / 100 : discount;
    const totalTaxableAmount = processedItems.reduce((sum, item) => sum + item.taxableAmount, 0);
    const totalCgstAmount = processedItems.reduce((sum, item) => sum + item.cgstAmount, 0);
    const totalSgstAmount = processedItems.reduce((sum, item) => sum + item.sgstAmount, 0);
    const totalIgstAmount = processedItems.reduce((sum, item) => sum + item.igstAmount, 0);
    const totalGstAmount = totalCgstAmount + totalSgstAmount + totalIgstAmount;
    const total = totalTaxableAmount + totalGstAmount;

    const invoiceNumber = await getNextInvoiceNumber(db);
    const saleNumber = `SAL-${new Date().toISOString().split("T")[0].replace(/-/g, "")}-${new Date().toTimeString().split(" ")[0].replace(/:/g, "")}`;

    const [newInvoice] = await db.transaction(async (tx) => {
      const [invoice] = await tx
        .insert(invoices)
        .values({
          invoiceNumber,
          saleNumber,
          userId: user.id,
          customerId: customer.id,
          customerName: customer.name,
          customerPhone: customer.phone,
          customerAddress: customer.address,
          customerGstin: customer.gstin,
          customerState: customer.state,
          gstEnabled,
          subtotal: subtotal.toFixed(2),
          discount: discount.toFixed(2),
          discountAmount: overallDiscountAmount.toFixed(2),
          taxableAmount: totalTaxableAmount.toFixed(2),
          cgstRate: gstEnabled && !isInterState ? (processedItems[0]?.cgstRate?.toFixed(2) || "0.00") : "0.00",
          cgstAmount: gstEnabled ? totalCgstAmount.toFixed(2) : "0.00",
          sgstRate: gstEnabled && !isInterState ? (processedItems[0]?.sgstRate?.toFixed(2) || "0.00") : "0.00",
          sgstAmount: gstEnabled ? totalSgstAmount.toFixed(2) : "0.00",
          igstRate: gstEnabled && isInterState ? (processedItems[0]?.igstRate?.toFixed(2) || "0.00") : "0.00",
          igstAmount: gstEnabled ? totalIgstAmount.toFixed(2) : "0.00",
          gstAmount: gstEnabled ? totalGstAmount.toFixed(2) : "0.00",
          total: total.toFixed(2),
          paidAmount: "0.00",
          balanceAmount: total.toFixed(2),
          status: "pending",
          paymentStatus: "pending",
          dueDate: dueDate ? new Date(dueDate) : null,
          notes,
        })
        .returning();

      for (const item of processedItems) {
        await tx.insert(invoiceItems).values({
          invoiceId: invoice.id,
          productId: item.productId,
          productName: item.productName,
          productSku: item.productSku,
          categoryName: item.categoryName,
          price: item.price.toFixed(2),
          quantity: item.quantity,
          unit: item.unit,
          gstRate: item.gstRate.toFixed(2),
          cgstRate: item.cgstRate.toFixed(2),
          cgstAmount: item.cgstAmount.toFixed(2),
          sgstRate: item.sgstRate.toFixed(2),
          sgstAmount: item.sgstAmount.toFixed(2),
          igstRate: item.igstRate.toFixed(2),
          igstAmount: item.igstAmount.toFixed(2),
          discount: item.discount.toFixed(2),
          discountAmount: item.discountAmount.toFixed(2),
          taxableAmount: item.taxableAmount.toFixed(2),
          total: item.total.toFixed(2),
        });

        const previousStock = (await tx.select({ stock: products.stock }).from(products).where(eq(products.id, item.productId)))[0].stock;
        const newStock = previousStock - item.quantity;

        await tx
          .update(products)
          .set({ stock: newStock, updatedAt: new Date() })
          .where(eq(products.id, item.productId));

        await tx.insert(stockMovements).values({
          productId: item.productId,
          type: "out",
          quantity: item.quantity,
          previousStock,
          newStock,
          reason: `Invoice ${invoice.invoiceNumber}`,
          referenceType: "invoice",
          referenceId: invoice.id,
          userId: user.id,
        });
      }

      return [invoice];
    });

    return NextResponse.json({
      success: true,
      invoice: newInvoice,
      message: "Invoice created successfully",
    });
  } catch (error) {
    console.error("Invoice creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}