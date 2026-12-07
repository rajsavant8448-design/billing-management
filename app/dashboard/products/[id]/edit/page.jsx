"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

const GST_RATES = [0, 5, 12, 18, 28];

export default function ProductEditPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id;

  const [product, setProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    description: "",
    categoryId: "",
    price: "",
    costPrice: "",
    stock: 0,
    minStock: 0,
    unit: "pcs",
    gstRate: 18,
    isActive: true,
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [productRes, categoriesRes] = await Promise.all([
          fetch(`/api/products/${productId}`, { cache: "no-store" }),
          fetch("/api/categories?limit=100&status=active", { cache: "no-store" }),
        ]);
        if (productRes.ok) {
          const data = await productRes.json();
          const p = data.product;
          setProduct(p);
          setFormData({
            name: p.name || "",
            sku: p.sku || "",
            description: p.description || "",
            categoryId: p.categoryId ? String(p.categoryId) : "",
            price: p.price || "",
            costPrice: p.costPrice || "",
            stock: p.stock || 0,
            minStock: p.minStock || 0,
            unit: p.unit || "pcs",
            gstRate: p.gstRate || 18,
            isActive: p.isActive !== false,
          });
        } else if (productRes.status === 404) {
          setError("Product not found");
        } else {
          throw new Error("Failed to load product");
        }
        if (categoriesRes.ok) {
          const catData = await categoriesRes.json();
          setCategories(catData.categories || []);
        }
      } catch {
        setError("Failed to load product");
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [productId]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    setErrors(prev => ({ ...prev, [name]: "" }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = "Product name is required";
    if (formData.sku && formData.sku.trim().length > 50) newErrors.sku = "SKU must be 50 characters or less";
    const price = parseFloat(formData.price);
    if (isNaN(price) || price < 0) newErrors.price = "Valid selling price is required";
    const costPrice = formData.costPrice ? parseFloat(formData.costPrice) : null;
    if (costPrice !== null && (isNaN(costPrice) || costPrice < 0)) newErrors.costPrice = "Purchase price cannot be negative";
    const stock = parseInt(formData.stock);
    if (isNaN(stock) || stock < 0) newErrors.stock = "Stock cannot be negative";
    const minStock = parseInt(formData.minStock);
    if (isNaN(minStock) || minStock < 0) newErrors.minStock = "Minimum stock cannot be negative";
    if (!GST_RATES.includes(parseInt(formData.gstRate))) newErrors.gstRate = "Invalid GST rate";
    if (formData.costPrice && price < costPrice) newErrors.costPrice = "Purchase price cannot exceed selling price";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update product");
      setSuccess("Product updated successfully!");
      setProduct(data.product);
      setTimeout(() => {
        router.push(`/dashboard/products/${productId}`);
        router.refresh();
      }, 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading product...</p>
        </div>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className={styles.page}>
        <div className={styles.errorContainer}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <h2>{error}</h2>
          <Link href="/dashboard/products" className={styles.backLink}>
            Back to Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Link href="/dashboard/products" className={styles.backLink}>
          ← Back to Products
        </Link>
        <div>
          <h1>Edit Product</h1>
          <p>Update product information</p>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}
      {success && <div className={styles.success}>{success}</div>}

      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <section className={styles.section}>
          <h2>Basic Information</h2>
          <div className={styles.fieldGroup}>
            <div className={styles.field}>
              <label htmlFor="name" className={styles.label}>
                Product Name <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className={`${styles.input} ${errors.name ? styles.inputError : ""}`}
                disabled={isSubmitting}
                required
                autoComplete="off"
                placeholder="Enter product name"
              />
              {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="sku" className={styles.label}>
                SKU / Product Code
              </label>
              <input
                type="text"
                id="sku"
                name="sku"
                value={formData.sku}
                onChange={handleChange}
                className={`${styles.input} ${errors.sku ? styles.inputError : ""}`}
                disabled={isSubmitting}
                autoComplete="off"
                placeholder="AUTO-GEN or custom"
                maxLength={50}
              />
              {errors.sku && <span className={styles.fieldError}>{errors.sku}</span>}
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label htmlFor="description" className={styles.label}>
                Description
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                className={`${styles.input} ${styles.textarea}`}
                disabled={isSubmitting}
                placeholder="Product description"
                rows={3}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="categoryId" className={styles.label}>
                Category
              </label>
              <select
                id="categoryId"
                name="categoryId"
                value={formData.categoryId}
                onChange={handleChange}
                className={styles.select}
                disabled={isSubmitting}
              >
                <option value="">Select Category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="unit" className={styles.label}>
                Unit
              </label>
              <input
                type="text"
                id="unit"
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                className={styles.input}
                disabled={isSubmitting}
                placeholder="pcs"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="gstRate" className={styles.label}>
                GST Rate (%) <span className={styles.required}>*</span>
              </label>
              <select
                id="gstRate"
                name="gstRate"
                value={formData.gstRate}
                onChange={handleChange}
                className={styles.select}
                disabled={isSubmitting}
              >
                {GST_RATES.map(rate => (
                  <option key={rate} value={rate}>{rate}%</option>
                ))}
              </select>
              {errors.gstRate && <span className={styles.fieldError}>{errors.gstRate}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  name="isActive"
                  checked={formData.isActive}
                  onChange={handleChange}
                  className={styles.checkbox}
                  disabled={isSubmitting}
                />
                <span>Active</span>
              </label>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h2>Pricing & Inventory</h2>
          <div className={styles.fieldGroup}>
            <div className={styles.field}>
              <label htmlFor="price" className={styles.label}>
                Selling Price (₹) <span className={styles.required}>*</span>
              </label>
              <input
                type="number"
                id="price"
                name="price"
                value={formData.price}
                onChange={handleChange}
                className={`${styles.input} ${errors.price ? styles.inputError : ""}`}
                disabled={isSubmitting}
                required
                step="0.01"
                min="0"
                placeholder="0.00"
              />
              {errors.price && <span className={styles.fieldError}>{errors.price}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="costPrice" className={styles.label}>
                Purchase Price (₹)
              </label>
              <input
                type="number"
                id="costPrice"
                name="costPrice"
                value={formData.costPrice}
                onChange={handleChange}
                className={`${styles.input} ${errors.costPrice ? styles.inputError : ""}`}
                disabled={isSubmitting}
                step="0.01"
                min="0"
                placeholder="0.00"
              />
              {errors.costPrice && <span className={styles.fieldError}>{errors.costPrice}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="stock" className={styles.label}>
                Stock Quantity <span className={styles.required}>*</span>
              </label>
              <input
                type="number"
                id="stock"
                name="stock"
                value={formData.stock}
                onChange={handleChange}
                className={`${styles.input} ${errors.stock ? styles.inputError : ""}`}
                disabled={isSubmitting}
                required
                min="0"
                step="1"
              />
              {errors.stock && <span className={styles.fieldError}>{errors.stock}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="minStock" className={styles.label}>
                Minimum Stock Level <span className={styles.required}>*</span>
              </label>
              <input
                type="number"
                id="minStock"
                name="minStock"
                value={formData.minStock}
                onChange={handleChange}
                className={`${styles.input} ${errors.minStock ? styles.inputError : ""}`}
                disabled={isSubmitting}
                required
                min="0"
                step="1"
              />
              {errors.minStock && <span className={styles.fieldError}>{errors.minStock}</span>}
            </div>
          </div>
        </section>

        <div className={styles.formActions}>
          <Link href={`/dashboard/products/${productId}`} className={styles.cancelBtn}>
            Cancel
          </Link>
          <button type="submit" className={styles.saveBtn} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}