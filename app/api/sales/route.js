import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, customers, users, stockMovements } from "@/db/schema.js";
import { eq, count, desc, and, or, ilike, gte, lte, sql, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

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

    const [salesList, totalResult] = await Promise.all([
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          saleNumber: invoices.saleNumber,
          customerName: invoices.customerName,
          customerPhone: invoices.customerPhone,
          subtotal: invoices.subtotal,
          discount: invoices.discount,
          discountAmount: invoices.discountAmount,
          taxableAmount: invoices.taxableAmount,
          gstRate: invoices.gstRate,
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
      sales: salesList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Sales fetch error:", error);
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
      const gstAmount = (taxableAmount * gstRate) / 100;
      const total = taxableAmount + gstAmount;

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
        discount: itemDiscount,
        discountAmount,
        total,
      });
    }

    const overallDiscountAmount = discountType === "percentage" ? (subtotal * discount) / 100 : discount;
    const taxableAmount = subtotal - overallDiscountAmount;
    const gstAmount = (taxableAmount * processedItems[0]?.gstRate) / 100;
    const total = taxableAmount + gstAmount;

    const now = new Date();
    const dateStr = now.toISOString().split("T")[0].replace(/-/g, "");
    const timeStr = now.toTimeString().split(" ")[0].replace(/:/g, "");
    const saleNumber = `SAL-${dateStr}-${timeStr}`;
    const invoiceNumber = `INV-${dateStr}-${timeStr}`;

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
          subtotal: subtotal.toFixed(2),
          discount: discount.toFixed(2),
          discountAmount: overallDiscountAmount.toFixed(2),
          taxableAmount: taxableAmount.toFixed(2),
          gstRate: processedItems[0]?.gstRate.toFixed(2) || "18.00",
          gstAmount: gstAmount.toFixed(2),
          total: total.toFixed(2),
          paidAmount: "0.00",
          balanceAmount: total.toFixed(2),
          status: "completed",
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
          discount: item.discount.toFixed(2),
          discountAmount: item.discountAmount.toFixed(2),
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
          reason: `Sale ${invoice.saleNumber}`,
          referenceType: "sale",
          referenceId: invoice.id,
          userId: user.id,
        });
      }

      return [invoice];
    });

    return NextResponse.json({
      success: true,
      sale: newInvoice,
      message: "Sale created successfully",
    });
  } catch (error) {
    console.error("Sale creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}