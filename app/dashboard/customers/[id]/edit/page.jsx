"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

export default function CustomerEditPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = params.id;

  const [customer, setCustomer] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    gstin: "",
    state: "",
    city: "",
    pincode: "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const fetchCustomer = async () => {
      try {
        const res = await fetch(`/api/customers/${customerId}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setCustomer(data.customer);
          setFormData({
            name: data.customer.name || "",
            phone: data.customer.phone || "",
            email: data.customer.email || "",
            address: data.customer.address || "",
            gstin: data.customer.gstin || "",
            state: data.customer.state || "",
            city: data.customer.city || "",
            pincode: data.customer.pincode || "",
          });
        } else if (res.status === 404) {
          setError("Customer not found");
        } else {
          throw new Error("Failed to load customer");
        }
      } catch {
        setError("Failed to load customer");
      } finally {
        setIsLoading(false);
      }
    };
    fetchCustomer();
  }, [customerId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: "" }));
  };

  const validateGSTIN = (gstin) => {
    if (!gstin) return true;
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return gstinRegex.test(gstin.toUpperCase());
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = "Customer name is required";
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }
    if (formData.phone && !/^[\d\s\-\(\)\+]{10,20}$/.test(formData.phone.replace(/\s/g, ""))) {
      newErrors.phone = "Invalid phone number (10-20 digits)";
    }
    if (formData.gstin) {
      const cleanGstin = formData.gstin.toUpperCase().trim();
      if (cleanGstin.length !== 15) {
        newErrors.gstin = "GSTIN must be 15 characters";
      } else if (!validateGSTIN(cleanGstin)) {
        newErrors.gstin = "Invalid GSTIN format";
      }
    }
    if (formData.pincode && !/^\d{6}$/.test(formData.pincode)) {
      newErrors.pincode = "Pincode must be 6 digits";
    }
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
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update customer");
      setSuccess("Customer updated successfully!");
      setCustomer(data.customer);
      setTimeout(() => {
        router.push(`/dashboard/customers/${customerId}`);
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
          <p>Loading customer...</p>
        </div>
      </div>
    );
  }

  if (error && !customer) {
    return (
      <div className={styles.page}>
        <div className={styles.errorContainer}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <h2>{error}</h2>
          <Link href="/dashboard/customers" className={styles.backLink}>
            Back to Customers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Link href="/dashboard/customers" className={styles.backLink}>
          ← Back to Customers
        </Link>
        <div>
          <h1>Edit Customer</h1>
          <p>Update customer information</p>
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
                Customer Name <span className={styles.required}>*</span>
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
                autoComplete="name"
                placeholder="Enter customer name"
              />
              {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="phone" className={styles.label}>
                Phone Number
              </label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={`${styles.input} ${errors.phone ? styles.inputError : ""}`}
                disabled={isSubmitting}
                autoComplete="tel"
                placeholder="9876543210"
              />
              {errors.phone && <span className={styles.fieldError}>{errors.phone}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="email" className={styles.label}>
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className={`${styles.input} ${errors.email ? styles.inputError : ""}`}
                disabled={isSubmitting}
                autoComplete="email"
                placeholder="customer@example.com"
              />
              {errors.email && <span className={styles.fieldError}>{errors.email}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="gstin" className={styles.label}>
                GSTIN
              </label>
              <input
                type="text"
                id="gstin"
                name="gstin"
                value={formData.gstin}
                onChange={handleChange}
                className={`${styles.input} ${errors.gstin ? styles.inputError : ""}`}
                disabled={isSubmitting}
                placeholder="27AAAAA0000A1Z5"
                maxLength={15}
              />
              {errors.gstin && <span className={styles.fieldError}>{errors.gstin}</span>}
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h2>Address</h2>
          <div className={styles.fieldGroup}>
            <div className={styles.field}>
              <label htmlFor="address" className={styles.label}>
                Address
              </label>
              <textarea
                id="address"
                name="address"
                value={formData.address}
                onChange={handleChange}
                className={`${styles.input} ${styles.textarea}`}
                disabled={isSubmitting}
                placeholder="Enter full address"
                rows={3}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="city" className={styles.label}>
                City
              </label>
              <input
                type="text"
                id="city"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className={styles.input}
                disabled={isSubmitting}
                placeholder="Mumbai"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="state" className={styles.label}>
                State
              </label>
              <input
                type="text"
                id="state"
                name="state"
                value={formData.state}
                onChange={handleChange}
                className={styles.input}
                disabled={isSubmitting}
                placeholder="Maharashtra"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="pincode" className={styles.label}>
                Pincode
              </label>
              <input
                type="text"
                id="pincode"
                name="pincode"
                value={formData.pincode}
                onChange={handleChange}
                className={`${styles.input} ${errors.pincode ? styles.inputError : ""}`}
                disabled={isSubmitting}
                placeholder="400001"
                maxLength={6}
              />
              {errors.pincode && <span className={styles.fieldError}>{errors.pincode}</span>}
            </div>
          </div>
        </section>

        <div className={styles.formActions}>
          <Link href={`/dashboard/customers/${customerId}`} className={styles.cancelBtn}>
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