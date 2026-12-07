"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const customerId = params.id;

  const [customer, setCustomer] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fetchCustomer = async () => {
      try {
        const res = await fetch(`/api/customers/${customerId}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setCustomer(data.customer);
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

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${customer?.name}"? This action cannot be undone.`)) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete customer");
      router.push("/dashboard/customers");
      router.refresh();
    } catch (err) {
      alert(err.message);
      setIsDeleting(false);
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

  if (error) {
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

  if (!customer) {
    return null;
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <Link href="/dashboard/customers" className={styles.backLink}>
            ← Back to Customers
          </Link>
          <h1>{customer.name}</h1>
          <p>Customer Details</p>
        </div>
        <div className={styles.headerActions}>
          <Link href={`/dashboard/customers/${customerId}/edit`} className={styles.editBtn}>
            Edit Customer
          </Link>
          <button onClick={handleDelete} disabled={isDeleting} className={styles.deleteBtn}>
            {isDeleting ? "Deleting..." : "Delete Customer"}
          </button>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Contact Information</h2>
          <dl className={styles.details}>
            <div>
              <dt>Email</dt>
              <dd>{customer.email || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{customer.phone || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>GSTIN</dt>
              <dd>{customer.gstin || <span className={styles.empty}>—</span>}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.card}>
          <h2>Address</h2>
          <dl className={styles.details}>
            <div>
              <dt>Address</dt>
              <dd>{customer.address || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>City</dt>
              <dd>{customer.city || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>State</dt>
              <dd>{customer.state || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>Pincode</dt>
              <dd>{customer.pincode || <span className={styles.empty}>—</span>}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.card}>
          <h2>Status & Metadata</h2>
          <dl className={styles.details}>
            <div>
              <dt>Status</dt>
              <dd>
                <span className={styles.activeBadge}>Active</span>
              </dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatDate(customer.createdAt)}</dd>
            </div>
            <div>
              <dt>Last Updated</dt>
              <dd>{formatDate(customer.updatedAt)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}