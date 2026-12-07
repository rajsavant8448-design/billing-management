"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Chart from "../../../../components/Chart";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function PaymentsReportsPage() {
  const router = useRouter();
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("summary");
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
    end: new Date().toISOString().split("T")[0],
  });

  const fetchReport = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        startDate: dateRange.start,
        endDate: dateRange.end,
        type: activeTab === "summary" ? "summary" : activeTab,
      });
      const res = await fetch("/api/reports/payments?" + params, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch payments report");
      const data = await res.json();
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, dateRange.start, dateRange.end]);

  useEffect(() => {
    setTimeout(() => {
      fetchReport();
    }, 0);
  }, [fetchReport]);

  const handleExport = async (type) => {
    const params = new URLSearchParams({
      type: type === "summary" ? "payments" : type,
      startDate: dateRange.start,
      endDate: dateRange.end,
      format: "csv",
    });
    const res = await fetch("/api/reports/export?" + params);
    if (res.ok) {
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = type + "_report.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading payments report...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.error}>
          <p>{error}</p>
          <button onClick={fetchReport} className={styles.retryBtn}>Retry</button>
        </div>
      </div>
    );
  }

  const paymentsByDate = report?.paymentsByDate || [];
  const paymentsByMethod = report?.paymentsByMethod || [];
  const paymentsByStatus = report?.paymentsByStatus || [];
  const pendingInvoices = report?.pendingInvoices || [];
  const partialInvoices = report?.partialInvoices || [];
  const overdueInvoices = report?.overdueInvoices || [];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Payment Reports</h1>
          <p>Track payments, outstanding balances, and overdue invoices</p>
        </div>
        <div className={styles.headerActions}>
          <div className={styles.dateRange}>
            <label>
              From
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className={styles.dateInput}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className={styles.dateInput}
              />
            </label>
          </div>
          <div className={styles.exportButtons}>
            <button onClick={() => handleExport("payments")} className={`${styles.exportBtn}`}>Export All Payments</button>
            <button onClick={() => handleExport("outstanding")} className={`${styles.exportBtn} secondary`}>Outstanding</button>
          </div>
        </div>
      </div>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${activeTab === "summary" ? styles.active : ""}`} onClick={() => setActiveTab("summary")}>Summary</button>
        <button className={`${styles.tab} ${activeTab === "by-date" ? styles.active : ""}`} onClick={() => setActiveTab("by-date")}>By Date</button>
        <button className={`${styles.tab} ${activeTab === "by-method" ? styles.active : ""}`} onClick={() => setActiveTab("by-method")}>By Method</button>
        <button className={`${styles.tab} ${activeTab === "by-status" ? styles.active : ""}`} onClick={() => setActiveTab("by-status")}>By Status</button>
        <button className={`${styles.tab} ${activeTab === "outstanding" ? styles.active : ""}`} onClick={() => setActiveTab("outstanding")}>Outstanding</button>
      </div>

      {activeTab === "summary" && (
        <div className={styles.content}>
          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{report?.summary?.totalPayments?.toLocaleString() || 0}</span>
              <span className={styles.kpiLabel}>Total Payments</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>₹{report?.summary?.totalAmount?.toLocaleString() || 0}</span>
              <span className={styles.kpiLabel}>Total Amount</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{report?.paymentsByDate?.[0]?.count || 0}</span>
              <span className={styles.kpiLabel}>Payments Today</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{formatCurrency(report?.paymentsByDate?.[0]?.total || 0)}</span>
              <span className={styles.kpiLabel}>Amount Today</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{report?.paymentsByStatus?.find(s => s.status === 'completed')?.count || 0}</span>
              <span className={styles.kpiLabel}>Completed</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{report?.paymentsByStatus?.find(s => s.status === 'pending')?.count || 0}</span>
              <span className={styles.kpiLabel}>Pending</span>
            </div>
          </div>

          <div className={styles.chartSection}>
            <div className={styles.chartRow}>
              <div className={styles.chartCard}>
                <h3>Payments by Date</h3>
                {paymentsByDate.length > 0 ? (
                  <Chart
                    data={paymentsByDate.map(d => d.total)}
                    labels={paymentsByDate.map(d => d.date.split("-").slice(1).join("-"))}
                    height={300}
                    color="#667eea"
                  />
                ) : (
                  <div className={styles.noData}>No payment data for selected period</div>
                )}
              </div>
              <div className={styles.chartCard}>
                <h3>Payment Methods</h3>
                {paymentsByMethod.length > 0 ? (
                  <Chart
                    data={paymentsByMethod.map(m => m.total)}
                    labels={paymentsByMethod.map(m => m.method)}
                    height={300}
                    color="#16a34a"
                    type="bar"
                  />
                ) : (
                  <div className={styles.noData}>No payment method data</div>
                )}
              </div>
            </div>
            <div className={styles.chartRow}>
              <div className={styles.chartCard}>
                <h3>Payment Status</h3>
                {paymentsByStatus.length > 0 ? (
                  <Chart
                    data={paymentsByStatus.map(s => s.total)}
                    labels={paymentsByStatus.map(s => s.status.charAt(0).toUpperCase() + s.status.slice(1))}
                    height={300}
                    color="#f59e0b"
                    type="bar"
                  />
                ) : (
                  <div className={styles.noData}>No status data</div>
                )}
              </div>
              <div className={styles.chartCard}>
                <h3>Outstanding Invoices</h3>
                <Chart
                  data={[
                    report?.pendingInvoices?.length || 0,
                    report?.partialInvoices?.length || 0,
                    report?.overdueInvoices?.length || 0,
                  ]}
                  labels={["Pending", "Partial", "Overdue"]}
                  height={300}
                  color="#dc2626"
                  type="bar"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "by-date" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Payment Count</th>
                  <th>Total Amount</th>
                </tr>
              </thead>
              <tbody>
                {report?.paymentsByDate?.map((d, i) => (
                  <tr key={i}>
                    <td>{d.date}</td>
                    <td>{d.count?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(d.total || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "by-method" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Count</th>
                  <th>Total Amount</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>
                {report?.paymentsByMethod?.map((m, i) => {
                  const total = report?.summary?.totalAmount || 0;
                  const pct = total > 0 ? ((m.total / total) * 100).toFixed(1) : 0;
                  return (
                    <tr key={i}>
                      <td>{m.method.charAt(0).toUpperCase() + m.method.slice(1)}</td>
                      <td>{m.count?.toLocaleString() || 0}</td>
                      <td>{formatCurrency(m.total || 0)}</td>
                      <td>{pct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "by-status" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Count</th>
                  <th>Total Amount</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>
                {report?.paymentsByStatus?.map((s, i) => {
                  const total = report?.summary?.totalAmount || 0;
                  const pct = total > 0 ? ((s.total / total) * 100).toFixed(1) : 0;
                  const statusKey = "badge" + s.status.charAt(0).toUpperCase() + s.status.slice(1);
                  const badgeClass = styles[statusKey] || styles.badgeDefault;
                  return (
                    <tr key={i}>
                      <td>
                        <span className={styles.badge + " " + badgeClass}>
                          {s.status.charAt(0).toUpperCase() + s.status.slice(1)}
                        </span>
                      </td>
                      <td>{s.count?.toLocaleString() || 0}</td>
                      <td>{formatCurrency(s.total || 0)}</td>
                      <td>{((s.total / (report?.summary?.totalAmount || 1)) * 100).toFixed(1)}&nbsp;%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "outstanding" && (
        <div className={styles.content}>
          <div className={styles.outstandingSection}>
            <div className={styles.outstandingCard}>
              <h3>Overdue Invoices</h3>
              <p>Invoices past due date with pending payment</p>
              <div className={styles.tableWrapper}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Invoice #</th>
                      <th>Sale #</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Paid</th>
                      <th>Balance</th>
                      <th>Due Date</th>
                    </tr>
                  </thead>
                    <tbody>
                      {report?.overdueInvoices?.map((i, idx) => (
                        <tr key={idx}>
                          <td>{i.invoiceNumber}</td>
                          <td>{i.saleNumber || "—"}</td>
                          <td>{i.customerName}</td>
                          <td>{formatCurrency(i.total || 0)}</td>
                          <td>{formatCurrency(i.paidAmount || 0)}</td>
                          <td className={styles.textRed}>{formatCurrency(i.balanceAmount || 0)}</td>
                          <td>{formatDate(i.dueDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className={styles.outstandingCard}>
                <h3>Partially Paid</h3>
                <p>Invoices with partial payment received</p>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Invoice #</th>
                        <th>Sale #</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Paid</th>
                        <th>Balance</th>
                        <th>Due Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report?.partialInvoices?.map((i, idx) => (
                        <tr key={idx}>
                          <td>{i.invoiceNumber}</td>
                          <td>{i.saleNumber || "—"}</td>
                          <td>{i.customerName}</td>
                          <td>{formatCurrency(i.total || 0)}</td>
                          <td>{formatCurrency(i.paidAmount || 0)}</td>
                          <td className={styles.textRed}>{formatCurrency(i.balanceAmount || 0)}</td>
                          <td>{formatDate(i.dueDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className={styles.outstandingCard}>
                <h3>Pending Payment</h3>
                <p>Invoices awaiting payment</p>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Invoice #</th>
                        <th>Sale #</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Paid</th>
                        <th>Balance</th>
                        <th>Due Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report?.pendingInvoices?.map((i, idx) => (
                        <tr key={idx}>
                          <td>{i.invoiceNumber}</td>
                          <td>{i.saleNumber || "—"}</td>
                          <td>{i.customerName}</td>
                          <td>{formatCurrency(i.total || 0)}</td>
                          <td>{formatCurrency(i.paidAmount || 0)}</td>
                          <td className={styles.textRed}>{formatCurrency(i.balanceAmount || 0)}</td>
                          <td>{formatDate(i.dueDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
      )}
    </div>
  );
}