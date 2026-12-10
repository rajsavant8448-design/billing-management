"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import styles from "../../page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const FIXED_GST_RATES = [0, 5, 12, 28];
const CUSTOM_GST_OPTION = "custom";

function isValidGstRate(rate) {
  if (rate === "") return true;
  const num = parseFloat(rate);
  if (isNaN(num)) return false;
  if (FIXED_GST_RATES.includes(num)) return true;
  return num >= 0 && num <= 100;
}

export default function EditInvoicePage() {
  const router = useRouter();
  const params = useParams();
  const { id } = params;

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [invoice, setInvoice] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const mountedRef = useRef(true);

  const [form, setForm] = useState({
    customerId: "",
    items: [],
    discount: 0,
    discountType: "percentage",
    notes: "",
    dueDate: "",
    gstEnabled: true,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [invoiceRes, customersRes, productsRes] = await Promise.all([
        fetch(`/api/invoices/${id}`, { cache: "no-store" }),
        fetch("/api/customers?limit=200&status=active", { cache: "no-store" }),
        fetch("/api/products?limit=200&status=active", { cache: "no-store" }),
      ]);

      if (!mountedRef.current) return;

      if (!invoiceRes.ok) {
        if (invoiceRes.status === 404) {
          setError("Invoice not found");
          return;
        }
        throw new Error("Failed to fetch invoice");
      }

      const invoiceData = await invoiceRes.json();
      const customersData = await customersRes.json();
      const productsData = await productsRes.json();

      if (!mountedRef.current) return;

      setInvoice(invoiceData.invoice);
      setCustomers(customersData.customers || []);
      setProducts(productsData.products || []);

      if (invoiceData.invoice) {
        setForm({
          customerId: String(invoiceData.invoice.customerId || ""),
          items: (invoiceData.invoice.items || []).map(item => ({
            productId: String(item.productId || ""),
            quantity: item.quantity,
            price: String(item.price),
            discount: parseFloat(item.discount || 0),
            discountType: item.discountType || "percentage",
            gstRate: String(item.gstRate || 0),
          })),
          discount: parseFloat(invoiceData.invoice.discount || 0),
          discountType: invoiceData.invoice.discountType || "percentage",
          notes: invoiceData.invoice.notes || "",
          dueDate: invoiceData.invoice.dueDate ? invoiceData.invoice.dueDate.split("T")[0] : "",
          gstEnabled: invoiceData.invoice.gstEnabled !== false,
        });
      }
    } catch (err) {
      if (mountedRef.current) setError(err.message);
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    mountedRef.current = true;
    setTimeout(() => {
      fetchData();
    }, 0);
    return () => { mountedRef.current = false; };
  }, [fetchData]);

  const handleItemChange = useCallback((index, field, value) => {
    setForm(prev => {
      const newItems = [...prev.items];
      newItems[index] = { ...newItems[index], [field]: value };
      return { ...prev, items: newItems };
    });
  }, []);

  const handleItemProductChange = useCallback((index, productId) => {
    const product = products.find(p => p.id === parseInt(productId));
    if (product) {
      handleItemChange(index, "price", product.price);
      handleItemChange(index, "gstRate", product.gstRate);
    }
  }, [products, handleItemChange]);

  const addItem = useCallback(() => {
    setForm(prev => ({
      ...prev,
      items: [...prev.items, { productId: "", quantity: 1, price: "", discount: 0, discountType: "percentage", gstRate: "" }],
    }));
  }, []);

  const removeItem = useCallback((index) => {
    if (form.items.length <= 1) return;
    setForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  }, [form.items.length]);

  const calculateTotals = useCallback(() => {
    let subtotal = 0;
    let totalDiscountAmount = 0;
    let totalTaxableAmount = 0;
    let totalCgstAmount = 0;
    let totalSgstAmount = 0;
    let totalIgstAmount = 0;

    form.items.forEach(item => {
      if (!item.productId) return;
      const price = parseFloat(item.price || 0);
      const quantity = parseInt(item.quantity || 0);
      const gstRate = parseFloat(item.gstRate || 0);
      const discount = parseFloat(item.discount || 0);
      const discountType = item.discountType || "percentage";

      if (!price || !quantity) return;

      const itemTotal = price * quantity;
      subtotal += itemTotal;

      let itemDiscountAmount = 0;
      if (discount > 0) {
        if (discountType === "percentage") {
          itemDiscountAmount = (itemTotal * discount) / 100;
        } else {
          itemDiscountAmount = discount * quantity;
        }
      }
      totalDiscountAmount += itemDiscountAmount;

      const taxableAmount = itemTotal - itemDiscountAmount;
      totalTaxableAmount += taxableAmount;

      if (form.gstEnabled && gstRate > 0) {
        const cgstRate = gstRate / 2;
        const sgstRate = gstRate / 2;
        const cgstAmount = (taxableAmount * cgstRate) / 100;
        const sgstAmount = (taxableAmount * sgstRate) / 100;

        totalCgstAmount += cgstAmount;
        totalSgstAmount += sgstAmount;
      }
    });

    const overallDiscountAmount = form.discountType === "percentage" ? (subtotal * parseFloat(form.discount || 0)) / 100 : parseFloat(form.discount || 0);
    const taxableAfterOverallDiscount = totalTaxableAmount - overallDiscountAmount;
    const gstAmount = totalCgstAmount + totalSgstAmount + totalIgstAmount;
    const total = taxableAfterOverallDiscount + gstAmount;

    return {
      subtotal,
      totalDiscountAmount: totalDiscountAmount + overallDiscountAmount,
      taxableAmount: taxableAfterOverallDiscount,
      cgstAmount: totalCgstAmount,
      sgstAmount: totalSgstAmount,
      igstAmount: totalIgstAmount,
      gstAmount,
      total,
    };
  }, [form]);

  const totals = calculateTotals();

  const validateForm = useCallback(() => {
    const newErrors = {};
    if (!form.customerId) newErrors.customerId = "Customer is required";
    if (form.items.length === 0) newErrors.items = "At least one item is required";

    form.items.forEach((item, index) => {
      if (!item.productId) newErrors[`item_${index}_productId`] = "Product is required";
      if (!item.quantity || item.quantity <= 0) newErrors[`item_${index}_quantity`] = "Quantity must be positive";
      if (!item.price || parseFloat(item.price) <= 0) newErrors[`item_${index}_price`] = "Price must be positive";
      if (form.gstEnabled && item.gstRate && !isValidGstRate(item.gstRate)) {
        newErrors[`item_${index}_gstRate`] = "Invalid GST rate. Must be between 0 and 100";
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [form]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setErrors({});

    try {
      const items = form.items.map(item => ({
        productId: parseInt(item.productId),
        quantity: parseInt(item.quantity),
        price: item.price ? parseFloat(item.price) : undefined,
        discount: parseFloat(item.discount || 0),
        discountType: item.discountType,
        gstRate: item.gstRate ? parseFloat(item.gstRate) : undefined,
      }));

      const res = await fetch(`/api/invoices/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: parseInt(form.customerId),
          items,
          discount: parseFloat(form.discount || 0),
          discountType: form.discountType,
          notes: form.notes,
          dueDate: form.dueDate || null,
          gstEnabled: form.gstEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update invoice");

      router.push(`/dashboard/invoices/${id}`);
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.error}>
          <p>{error}</p>
          <Link href="/dashboard/invoices" className={styles.btnSecondary}>Back to Invoices</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Edit Invoice</h1>
          <p>Modify invoice details</p>
        </div>
        <Link href={`/dashboard/invoices/${id}`} className={styles.addBtn} style={{ background: "#6b7280" }}>
          ← Back to Invoice
        </Link>
      </div>

      {errors.form && <div className={styles.error}>{errors.form}</div>}

      <form onSubmit={handleSubmit} className={styles.invoiceForm}>
        <div className={styles.formSection}>
          <h3 className={styles.sectionTitle}>Customer Information</h3>
          <div className={styles.formRow}>
            <div className={styles.formField}>
              <label htmlFor="customerId" className={styles.formLabel}>
                Customer <span className={styles.required}>*</span>
              </label>
              <select
                id="customerId"
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                className={`${styles.formInput} ${errors.customerId ? styles.inputError : ""}`}
                disabled={submitting}
                required
              >
                <option value="">Select Customer</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} - {c.phone || "No phone"} {c.city ? `- ${c.city}` : ""}
                  </option>
                ))}
              </select>
              {errors.customerId && <span className={styles.fieldError}>{errors.customerId}</span>}
            </div>
            <div className={styles.formField}>
              <label htmlFor="dueDate" className={styles.formLabel}>Due Date</label>
              <input
                type="date"
                id="dueDate"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={styles.formInput}
                disabled={submitting}
              />
            </div>
          </div>
        </div>

        <div className={styles.formSection}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>Invoice Settings</h3>
          </div>
          <div className={styles.formField} style={{ maxWidth: "300px" }}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={form.gstEnabled}
                onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })}
                disabled={submitting}
                className={styles.checkbox}
              />
              <span>Enable GST Calculation</span>
            </label>
            <p className={styles.fieldHint}>When disabled, invoice will be calculated without any GST.</p>
          </div>
        </div>

        <div className={styles.formSection}>
          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>Invoice Items</h3>
            <button type="button" onClick={addItem} className={styles.addItemBtn} disabled={submitting}>
              + Add Item
            </button>
          </div>

          <div className={styles.itemsContainer}>
            {form.items.map((item, index) => (
              <div key={index} className={styles.itemCard}>
                <div className={styles.itemHeader}>
                  <span className={styles.itemNumber}>Item {index + 1}</span>
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className={styles.removeBtn}
                      disabled={submitting}
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className={styles.itemFields}>
                  <div className={styles.itemField}>
                    <label className={styles.formLabel}>
                      Product <span className={styles.required}>*</span>
                    </label>
                    <select
                      value={item.productId}
                      onChange={(e) => handleItemProductChange(index, e.target.value)}
                      className={`${styles.formInput} ${errors[`item_${index}_productId`] ? styles.inputError : ""}`}
                      disabled={submitting}
                      required
                    >
                      <option value="">Select Product</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku || "No SKU"}) - {p.unit} - {formatCurrency(p.price)} - GST: {p.gstRate}%
                        </option>
                      ))}
                    </select>
                    {errors[`item_${index}_productId`] && <span className={styles.fieldError}>{errors[`item_${index}_productId`]}</span>}
                  </div>

                  <div className={styles.itemField}>
                    <label className={styles.formLabel}>Qty <span className={styles.required}>*</span></label>
                    <input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                      min="1"
                      className={`${styles.formInput} ${errors[`item_${index}_quantity`] ? styles.inputError : ""}`}
                      disabled={submitting}
                      required
                    />
                    {errors[`item_${index}_quantity`] && <span className={styles.fieldError}>{errors[`item_${index}_quantity`]}</span>}
                  </div>

                  <div className={styles.itemField}>
                    <label className={styles.formLabel}>Unit</label>
                    <input
                      type="text"
                      value={item.unit || products.find(p => p.id === parseInt(item.productId))?.unit || "pcs"}
                      readOnly
                      className={styles.formInput}
                      disabled
                    />
                  </div>

                  <div className={styles.itemField}>
                    <label className={styles.formLabel}>
                      Price <span className={styles.required}>*</span>
                    </label>
                    <input
                      type="number"
                      value={item.price}
                      onChange={(e) => handleItemChange(index, "price", e.target.value)}
                      step="0.01"
                      min="0"
                      className={`${styles.formInput} ${errors[`item_${index}_price`] ? styles.inputError : ""}`}
                      disabled={submitting}
                      required
                    />
                    {errors[`item_${index}_price`] && <span className={styles.fieldError}>{errors[`item_${index}_price`]}</span>}
                  </div>

                  {form.gstEnabled && (
                    <div className={styles.itemField}>
                      <label className={styles.formLabel}>GST Rate (%)</label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <select
                          value={FIXED_GST_RATES.includes(parseFloat(item.gstRate)) ? item.gstRate : CUSTOM_GST_OPTION}
                          onChange={(e) => {
                            const value = e.target.value;
                            if (value === CUSTOM_GST_OPTION) {
                              handleItemChange(index, "gstRate", item.gstRate && !FIXED_GST_RATES.includes(parseFloat(item.gstRate)) ? item.gstRate : "");
                            } else {
                              handleItemChange(index, "gstRate", value);
                            }
                          }}
                          className={`${styles.formInput} ${errors[`item_${index}_gstRate`] ? styles.inputError : ""}`}
                          disabled={submitting}
                          style={{ flex: "1", minWidth: "120px" }}
                        >
                          <option value={CUSTOM_GST_OPTION}>Custom GST</option>
                          {FIXED_GST_RATES.map(rate => (
                            <option key={rate} value={rate}>{rate}%</option>
                          ))}
                        </select>
                        {(!FIXED_GST_RATES.includes(parseFloat(item.gstRate)) || item.gstRate === "") && (
                          <input
                            type="number"
                            value={!FIXED_GST_RATES.includes(parseFloat(item.gstRate)) ? item.gstRate : ""}
                            onChange={(e) => handleItemChange(index, "gstRate", e.target.value)}
                            step="0.01"
                            min="0"
                            max="100"
                            placeholder="Enter %"
                            className={`${styles.formInput} ${errors[`item_${index}_gstRate`] ? styles.inputError : ""}`}
                            disabled={submitting}
                            style={{ flex: "1", minWidth: "100px" }}
                          />
                        )}
                      </div>
                      {errors[`item_${index}_gstRate`] && <span className={styles.fieldError}>{errors[`item_${index}_gstRate`]}</span>}
                    </div>
                  )}

                  <div className={styles.itemField}>
                    <label className={styles.formLabel}>Discount</label>
                    <input
                      type="number"
                      value={item.discount}
                      onChange={(e) => handleItemChange(index, "discount", e.target.value)}
                      step="0.01"
                      min="0"
                      className={styles.formInput}
                      disabled={submitting}
                    />
                  </div>

                  <div className={styles.itemField}>
                    <label className={styles.formLabel}>Discount Type</label>
                    <select
                      value={item.discountType}
                      onChange={(e) => handleItemChange(index, "discountType", e.target.value)}
                      className={styles.formInput}
                      disabled={submitting}
                    >
                      <option value="percentage">Percentage</option>
                      <option value="fixed">Fixed Amount</option>
                    </select>
                  </div>
                </div>

                <div className={styles.itemTotals}>
                  <div className={styles.itemTotalRow}>
                    <span>Subtotal:</span>
                    <span>{formatCurrency((parseFloat(item.price || 0) * parseInt(item.quantity || 0)))}</span>
                  </div>
                  <div className={styles.itemTotalRow}>
                    <span>Discount:</span>
                    <span>{item.discount > 0 ? (item.discountType === "percentage" ? `${item.discount}%` : formatCurrency(item.discount)) : "—"}</span>
                  </div>
                  <div className={styles.itemTotalRow}>
                    <span>Taxable:</span>
                    <span>{formatCurrency((parseFloat(item.price || 0) * parseInt(item.quantity || 0)) - (item.discountType === "percentage" ? (parseFloat(item.price || 0) * parseInt(item.quantity || 0) * parseFloat(item.discount || 0)) / 100 : parseFloat(item.discount || 0)))}</span>
                  </div>
                  {form.gstEnabled && item.gstRate && (
                    <>
                      <div className={styles.itemTotalRow}>
                        <span>CGST ({(parseFloat(item.gstRate) / 2).toFixed(2)}%):</span>
                        <span>{formatCurrency(((parseFloat(item.price || 0) * parseInt(item.quantity || 0) - (item.discountType === "percentage" ? (parseFloat(item.price || 0) * parseInt(item.quantity || 0) * parseFloat(item.discount || 0)) / 100 : parseFloat(item.discount || 0))) * (parseFloat(item.gstRate) / 2)) / 100)}</span>
                      </div>
                      <div className={styles.itemTotalRow}>
                        <span>SGST ({(parseFloat(item.gstRate) / 2).toFixed(2)}%):</span>
                        <span>{formatCurrency(((parseFloat(item.price || 0) * parseInt(item.quantity || 0) - (item.discountType === "percentage" ? (parseFloat(item.price || 0) * parseInt(item.quantity || 0) * parseFloat(item.discount || 0)) / 100 : parseFloat(item.discount || 0))) * (parseFloat(item.gstRate) / 2)) / 100)}</span>
                      </div>
                    </>
                  )}
                  <div className={styles.itemTotalRow} style={{ fontWeight: 600 }}>
                    <span>Total:</span>
                    <span>{formatCurrency((parseFloat(item.price || 0) * parseInt(item.quantity || 0) - (item.discountType === "percentage" ? (parseFloat(item.price || 0) * parseInt(item.quantity || 0) * parseFloat(item.discount || 0)) / 100 : parseFloat(item.discount || 0))) * (1 + (form.gstEnabled ? parseFloat(item.gstRate || 0) : 0) / 100))}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.formSection}>
          <h3 className={styles.sectionTitle}>Invoice Summary</h3>
          <div className={styles.summaryGrid}>
            <div className={styles.summaryCard}>
              <div className={styles.summaryRow}>
                <span>Subtotal:</span>
                <span>{formatCurrency(totals.subtotal)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Item Discounts:</span>
                <span>- {formatCurrency(totals.totalDiscountAmount - (form.discountType === "percentage" ? (totals.subtotal * parseFloat(form.discount || 0)) / 100 : parseFloat(form.discount || 0)))}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Overall Discount ({form.discountType === "percentage" ? form.discount + "%" : formatCurrency(form.discount)}):</span>
                <span>- {formatCurrency(form.discountType === "percentage" ? (totals.subtotal * parseFloat(form.discount || 0)) / 100 : parseFloat(form.discount || 0))}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Taxable Amount:</span>
                <span>{formatCurrency(totals.taxableAmount)}</span>
              </div>
              {form.gstEnabled && totals.gstAmount > 0 && (
                <>
                  <div className={styles.summaryRow}>
                    <span>CGST ({totals.subtotal > 0 ? (totals.cgstAmount / totals.taxableAmount * 100).toFixed(2) : 0}%):</span>
                    <span>{formatCurrency(totals.cgstAmount)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>SGST ({totals.subtotal > 0 ? (totals.sgstAmount / totals.taxableAmount * 100).toFixed(2) : 0}%):</span>
                    <span>{formatCurrency(totals.sgstAmount)}</span>
                  </div>
                </>
              )}
              <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
                <span>Grand Total:</span>
                <span>{formatCurrency(totals.total)}</span>
              </div>
            </div>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formField} style={{ flex: 1 }}>
              <label htmlFor="discount" className={styles.formLabel}>
                Overall Discount
              </label>
              <div className={styles.discountRow}>
                <input
                  type="number"
                  id="discount"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: parseFloat(e.target.value) || 0 })}
                  step="0.01"
                  min="0"
                  className={styles.formInput}
                  disabled={submitting}
                />
                <select
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                  className={styles.formInput}
                  disabled={submitting}
                  style={{ width: "140px" }}
                >
                  <option value="percentage">%</option>
                  <option value="fixed">Fixed ₹</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.formSection}>
          <h3 className={styles.sectionTitle}>Notes</h3>
          <div className={styles.formField}>
            <textarea
              id="notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={`${styles.formInput} ${styles.textarea}`}
              disabled={submitting}
              rows={3}
              placeholder="Additional notes for the invoice..."
            />
          </div>
        </div>

        <div className={styles.formActions}>
          <Link href={`/dashboard/invoices/${id}`} className={styles.btnSecondary} disabled={submitting}>
            Cancel
          </Link>
          <button type="submit" className={styles.btnPrimary} disabled={submitting}>
            {submitting ? "Updating..." : "Update Invoice"}
          </button>
        </div>
      </form>
    </div>
  );
}