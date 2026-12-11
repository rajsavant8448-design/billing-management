import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, payments, products, customers, stockMovements, categories } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, or, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get("type");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const format = searchParams.get("format") || "csv";

    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate + "T23:59:59") : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const dateConditions = and(
      gte(invoices.createdAt, start),
      lte(invoices.createdAt, end),
      eq(invoices.status, "completed")
    );

    const paymentDateConditions = and(
      gte(payments.paymentDate, start),
      lte(payments.paymentDate, end)
    );

    if (format !== "csv") {
      return NextResponse.json({ error: "Only CSV format supported" }, { status: 400 });
    }

    let csvContent = "";
    let filename = "";

    if (reportType === "sales") {
      console.log("Sales export: start=", start, "end=", end);
      try {
        const sales = await db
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
            cgstRate: invoices.cgstRate,
            sgstRate: invoices.sgstRate,
            igstRate: invoices.igstRate,
            gstAmount: invoices.gstAmount,
            total: invoices.total,
            paidAmount: invoices.paidAmount,
            balanceAmount: invoices.balanceAmount,
            status: invoices.status,
            paymentStatus: invoices.paymentStatus,
            dueDate: invoices.dueDate,
            createdAt: invoices.createdAt,
          })
          .from(invoices)
          .where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, start), lte(invoices.createdAt, end)))
          .orderBy(desc(invoices.createdAt));
        console.log("Sales export: sales result:", JSON.stringify(sales, null, 2));

        const headers = [
          "Invoice Number", "Sale Number", "Customer Name", "Customer Phone",
          "Subtotal", "Discount %", "Discount Amount", "Taxable Amount", "CGST Rate %", "SGST Rate %", "IGST Rate %", "GST Amount",
          "Total", "Paid Amount", "Balance Amount", "Status", "Payment Status", "Due Date", "Created At"
        ];

        const rows = sales.map(s => {
          const gstRate = (Number(s.cgstRate) || 0) + (Number(s.sgstRate) || 0) + (Number(s.igstRate) || 0);
          return [
            s.invoiceNumber, s.saleNumber, s.customerName, s.customerPhone,
            s.subtotal, s.discount, s.discountAmount, s.taxableAmount, 
            Number(s.cgstRate).toFixed(2), Number(s.sgstRate).toFixed(2), Number(s.igstRate).toFixed(2), s.gstAmount,
            s.total, s.paidAmount, s.balanceAmount, s.status, s.paymentStatus,
            s.dueDate ? new Date(s.dueDate).toISOString().split("T")[0] : "",
            new Date(s.createdAt).toISOString()
          ];
        });

        csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
        filename = `sales_report_${start.toISOString().split("T")[0]}_to_${end.toISOString().split("T")[0]}.csv`;
      } catch (queryError) {
        console.error("Sales export query error:", queryError);
        throw queryError;
      }
    }
    else if (reportType === "sales-by-product") {
      const salesByProduct = await db
        .select({
          productId: invoiceItems.productId,
          productName: invoiceItems.productName,
          productSku: products.sku,
          categoryName: categories.name,
          quantity: sum(invoiceItems.quantity),
          revenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .innerJoin(products, eq(invoiceItems.productId, products.id))
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, start), lte(invoices.createdAt, end)))
        .groupBy(invoiceItems.productId, invoiceItems.productName, products.sku, categories.name)
        .orderBy(desc(sum(invoiceItems.total)));

      const headers = ["Product ID", "Product Name", "SKU", "Category", "Quantity Sold", "Revenue"];
      const rows = salesByProduct.map(p => [
        p.productId, p.productName, p.productSku || "", p.categoryName || "",
        p.quantity, p.revenue
      ]);

      csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      filename = `sales_by_product_${start.toISOString().split("T")[0]}_to_${end.toISOString().split("T")[0]}.csv`;
    }
    else if (reportType === "sales-by-customer") {
      const salesByCustomer = await db
        .select({
          customerId: invoices.customerId,
          customerName: invoices.customerName,
          customerPhone: invoices.customerPhone,
          salesCount: count(invoices.id),
          totalRevenue: sum(invoices.total),
          paidAmount: sum(invoices.paidAmount),
          balanceAmount: sum(invoices.balanceAmount),
        })
        .from(invoices)
        .where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, start), lte(invoices.createdAt, end)))
        .groupBy(invoices.customerId, invoices.customerName, invoices.customerPhone)
        .orderBy(desc(sum(invoices.total)));

      const headers = ["Customer ID", "Customer Name", "Phone", "Sales Count", "Total Revenue", "Paid Amount", "Balance Amount"];
      const rows = salesByCustomer.map(c => [
        c.customerId, c.customerName, c.customerPhone || "",
        c.salesCount, c.totalRevenue, c.paidAmount, c.balanceAmount
      ]);

      csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      filename = `sales_by_customer_${start.toISOString().split("T")[0]}_to_${end.toISOString().split("T")[0]}.csv`;
    }
    else if (reportType === "payments") {
      const paymentList = await db
        .select({
          id: payments.id,
          paymentDate: payments.paymentDate,
          paymentMethod: payments.paymentMethod,
          paymentReference: payments.paymentReference,
          amount: payments.amount,
          status: payments.status,
          invoiceNumber: invoices.invoiceNumber,
          saleNumber: invoices.saleNumber,
          customerName: invoices.customerName,
          customerPhone: invoices.customerPhone,
        })
        .from(payments)
        .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
        .where(and(gte(payments.paymentDate, start), lte(payments.paymentDate, end)))
        .orderBy(desc(payments.paymentDate));

      const headers = ["Payment ID", "Date", "Method", "Reference", "Amount", "Status", "Invoice #", "Sale #", "Customer Name", "Customer Phone"];
      const rows = paymentList.map(p => [
        p.id,
        new Date(p.paymentDate).toISOString().split("T")[0],
        p.paymentMethod, p.paymentReference || "", p.amount, p.status,
        p.invoiceNumber || "", p.saleNumber || "", p.customerName || "", p.customerPhone || ""
      ]);

      csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      filename = `payments_${start.toISOString().split("T")[0]}_to_${end.toISOString().split("T")[0]}.csv`;
    }
    else if (reportType === "inventory") {
      const inventory = await db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          description: products.description,
          categoryId: products.categoryId,
          categoryName: categories.name,
          price: products.price,
          costPrice: products.costPrice,
          stock: products.stock,
          minStock: products.minStock,
          unit: products.unit,
          gstRate: products.gstRate,
          isActive: products.isActive,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(products.isActive, true))
        .orderBy(products.name);

      const headers = ["Product ID", "Name", "SKU", "Category", "Price", "Cost Price", "Stock", "Min Stock", "Unit", "GST Rate", "Active"];
      const rows = inventory.map(p => [
        p.id, p.name, p.sku || "", p.categoryName || "",
        p.price, p.costPrice || "", p.stock, p.minStock, p.unit, p.gstRate,
        p.isActive ? "Yes" : "No"
      ]);

      csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      filename = `inventory_${now.toISOString().split("T")[0]}.csv`;
    }
    else if (reportType === "low-stock") {
      const lowStock = await db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          stock: products.stock,
          minStock: products.minStock,
          unit: products.unit,
          price: products.price,
          categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(eq(products.isActive, true), sql`${products.stock} < ${products.minStock}`, sql`${products.stock} > 0`))
        .orderBy(products.stock);

      const headers = ["Product ID", "Name", "SKU", "Stock", "Min Stock", "Unit", "Price", "Category", "Shortage"];
      const rows = lowStock.map(p => [
        p.id, p.name, p.sku || "", p.stock, p.minStock, p.unit, p.price, p.categoryName || "",
        p.minStock - p.stock
      ]);

      csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      filename = `low_stock_${now.toISOString().split("T")[0]}.csv`;
    }
    else if (reportType === "customers") {
      const customerList = await db
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
          email: customers.email,
          address: customers.address,
          gstin: customers.gstin,
          state: customers.state,
          city: customers.city,
          pincode: customers.pincode,
          isActive: customers.isActive,
          createdAt: customers.createdAt,
        })
        .from(customers)
        .where(eq(customers.isActive, true))
        .orderBy(customers.name);

      const headers = ["Customer ID", "Name", "Phone", "Email", "Address", "GSTIN", "State", "City", "Pincode", "Active", "Created At"];
      const rows = customerList.map(c => [
        c.id, c.name, c.phone || "", c.email || "", c.address || "",
        c.gstin || "", c.state || "", c.city || "", c.pincode || "",
        c.isActive ? "Yes" : "No", new Date(c.createdAt).toISOString()
      ]);

      csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
      filename = `customers_${now.toISOString().split("T")[0]}.csv`;
    }
    else {
      return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
    }

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}