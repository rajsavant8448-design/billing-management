import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, stockMovements, payments, customers, businessSettings } from "@/db/schema.js";
import { eq, and, desc, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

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

    const items = await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId));

    const paymentsResult = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId))
      .orderBy(desc(payments.paymentDate));

    return NextResponse.json({
      invoice: {
        ...invoice,
        items,
        payments: paymentsResult,
      },
    });
  } catch (error) {
    console.error("Invoice fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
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

    const [existingInvoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!existingInvoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (existingInvoice.status === "cancelled") {
      return NextResponse.json({ error: "Cannot update a cancelled invoice" }, { status: 400 });
    }

    const body = await request.json();
    const { 
      status, 
      paymentStatus, 
      notes, 
      dueDate, 
      customerId,
      items,
      discount = 0,
      discountType = "percentage",
      gstEnabled = existingInvoice.gstEnabled,
    } = body;

    const updateData = { updatedAt: new Date() };

    if (status) updateData.status = status;
    if (paymentStatus) updateData.paymentStatus = paymentStatus;
    if (notes !== undefined) updateData.notes = notes;
    if (dueDate) updateData.dueDate = dueDate ? new Date(dueDate) : null;
    if (gstEnabled !== undefined) updateData.gstEnabled = gstEnabled;

    let needsRecalculation = false;
    let processedItems = [];
    let overallDiscountAmount = 0;
    let totalTaxableAmount = 0;
    let totalCgstAmount = 0;
    let totalSgstAmount = 0;
    let totalIgstAmount = 0;
    let totalGstAmount = 0;
    let total = 0;

    if (customerId) {
      const [customer] = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1);
      if (customer) {
        updateData.customerId = customer.id;
        updateData.customerName = customer.name;
        updateData.customerPhone = customer.phone;
        updateData.customerAddress = customer.address;
        updateData.customerGstin = customer.gstin;
        updateData.customerState = customer.state;
      }
    }

    if (items && items.length > 0) {
      const business = await db.select().from(businessSettings).limit(1);
      const businessState = business[0]?.businessState;
      const customerState = updateData.customerState || existingInvoice.customerState;
      const isInterState = businessState && customerState && businessState !== customerState;

      let subtotal = 0;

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
        const itemTotal = taxableAmount + gst.gstAmount;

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
          total: itemTotal,
        });
      }

      overallDiscountAmount = discountType === "percentage" ? (subtotal * discount) / 100 : discount;
      totalTaxableAmount = processedItems.reduce((sum, item) => sum + item.taxableAmount, 0);
      totalCgstAmount = processedItems.reduce((sum, item) => sum + item.cgstAmount, 0);
      totalSgstAmount = processedItems.reduce((sum, item) => sum + item.sgstAmount, 0);
      totalIgstAmount = processedItems.reduce((sum, item) => sum + item.igstAmount, 0);
      totalGstAmount = totalCgstAmount + totalSgstAmount + totalIgstAmount;
      total = totalTaxableAmount + totalGstAmount;
      needsRecalculation = true;
    }

    if (needsRecalculation) {
      updateData.subtotal = subtotal.toFixed(2);
      updateData.discount = discount.toFixed(2);
      updateData.discountAmount = overallDiscountAmount.toFixed(2);
      updateData.taxableAmount = totalTaxableAmount.toFixed(2);
      updateData.cgstRate = gstEnabled && !isInterState ? (processedItems[0]?.cgstRate?.toFixed(2) || "0.00") : "0.00";
      updateData.cgstAmount = gstEnabled ? totalCgstAmount.toFixed(2) : "0.00";
      updateData.sgstRate = gstEnabled && !isInterState ? (processedItems[0]?.sgstRate?.toFixed(2) || "0.00") : "0.00";
      updateData.sgstAmount = gstEnabled ? totalSgstAmount.toFixed(2) : "0.00";
      updateData.igstRate = gstEnabled && isInterState ? (processedItems[0]?.igstRate?.toFixed(2) || "0.00") : "0.00";
      updateData.igstAmount = gstEnabled ? totalIgstAmount.toFixed(2) : "0.00";
      updateData.gstAmount = gstEnabled ? totalGstAmount.toFixed(2) : "0.00";
      updateData.total = total.toFixed(2);
      
      const paidAmount = parseFloat(existingInvoice.paidAmount);
      updateData.balanceAmount = (total - paidAmount).toFixed(2);
    }

    const [updatedInvoice] = await db.transaction(async (tx) => {
      const [invoice] = await tx
        .update(invoices)
        .set(updateData)
        .where(eq(invoices.id, invoiceId))
        .returning();

      if (needsRecalculation) {
        const existingItems = await tx
          .select()
          .from(invoiceItems)
          .where(eq(invoiceItems.invoiceId, invoiceId));

        for (const existingItem of existingItems) {
          const [product] = await tx
            .select({ stock: products.stock })
            .from(products)
            .where(eq(products.id, existingItem.productId))
            .limit(1);

          if (product) {
            const previousStock = product.stock;
            const newStock = previousStock + existingItem.quantity;

            await tx
              .update(products)
              .set({ stock: newStock, updatedAt: new Date() })
              .where(eq(products.id, existingItem.productId));

            await tx.insert(stockMovements).values({
              productId: existingItem.productId,
              type: "in",
              quantity: existingItem.quantity,
              previousStock,
              newStock,
              reason: `Invoice ${invoice.invoiceNumber} updated`,
              referenceType: "invoice_update",
              referenceId: invoiceId,
              userId: user.id,
            });
          }
        }

        await tx.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));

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
            reason: `Invoice ${invoice.invoiceNumber} updated`,
            referenceType: "invoice",
            referenceId: invoice.id,
            userId: user.id,
          });
        }
      }

      return [invoice];
    });

    return NextResponse.json({
      success: true,
      invoice: updatedInvoice,
      message: "Invoice updated successfully",
    });
  } catch (error) {
    console.error("Invoice update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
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

    const [existingInvoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!existingInvoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (existingInvoice.status === "cancelled") {
      return NextResponse.json({ error: "Invoice is already cancelled" }, { status: 400 });
    }

    const body = await request.json();
    const { reason } = body;

    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Cancellation reason is required" }, { status: 400 });
    }

    const items = await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId));

    const invoicePayments = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId));

    if (invoicePayments.length > 0) {
      return NextResponse.json({ error: "Cannot cancel invoice with existing payments. Refund payments first." }, { status: 400 });
    }

    await db.transaction(async (tx) => {
      for (const item of items) {
        const [product] = await tx
          .select({ stock: products.stock })
          .from(products)
          .where(eq(products.id, item.productId))
          .limit(1);

        if (product) {
          const previousStock = product.stock;
          const newStock = previousStock + item.quantity;

          await tx
            .update(products)
            .set({ stock: newStock, updatedAt: new Date() })
            .where(eq(products.id, item.productId));

          await tx.insert(stockMovements).values({
            productId: item.productId,
            type: "in",
            quantity: item.quantity,
            previousStock,
            newStock,
            reason: `Invoice cancelled: ${existingInvoice.invoiceNumber}`,
            referenceType: "invoice_cancellation",
            referenceId: invoiceId,
            userId: user.id,
          });
        }
      }

      await tx
        .update(invoices)
        .set({
          status: "cancelled",
          paymentStatus: "cancelled",
          cancelledAt: new Date(),
          cancelledBy: user.id,
          cancellationReason: reason.trim(),
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoiceId));
    });

    return NextResponse.json({
      success: true,
      message: "Invoice cancelled successfully. Stock restored.",
    });
  } catch (error) {
    console.error("Invoice cancellation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}