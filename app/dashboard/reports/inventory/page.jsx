"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Chart from "@/components/Chart";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function InventoryReportsPage() {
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
        type: activeTab,
      });
      const res = await fetch("/api/reports/inventory?" + params, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch inventory report");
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
      type: type,
      startDate: dateRange.start,
      endDate: dateRange.end,
      format: "csv",
    });
    const res = await fetch(`/api/reports/export?${params}`);
    if (res.ok) {
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}_report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading inventory report...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Inventory Reports</h1>
          <p>Stock levels, movements, valuation, and low stock analysis</p>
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
            <button onClick={() => handleExport("inventory")} className={`${styles.exportBtn}`}>Full Inventory</button>
            <button onClick={() => handleExport("low-stock")} className={`${styles.exportBtn} secondary`}>Low Stock</button>
            <button onClick={() => handleExport("valuation")} className={`${styles.exportBtn} secondary`}>Valuation</button>
          </div>
        </div>
      </div>

      <div className={styles.tabs}>
        <button className={`tab ${activeTab === "summary" ? "active" : ""}`} onClick={() => setActiveTab("summary")}>Summary</button>
        <button className={`tab ${activeTab === "movements" ? "active" : ""}`} onClick={() => setActiveTab("movements")}>Movements</button>
        <button className={`tab ${activeTab === "low-stock" ? "active" : ""}`} onClick={() => setActiveTab("low-stock")}>Low Stock</button>
        <button className={`tab ${activeTab === "out-of-stock" ? "active" : ""}`} onClick={() => setActiveTab("out-of-stock")}>Out of Stock</button>
        <button className={`tab ${activeTab === "valuation" ? "active" : ""}`} onClick={() => setActiveTab("valuation")}>Valuation</button>
        <button className={`tab ${activeTab === "by-category" ? "active" : ""}`} onClick={() => setActiveTab("by-category")}>By Category</button>
      </div>

      {/* Summary Tab */}
      {report && activeTab === "summary" && (
        <div className="content">
          <div className="kpiGrid">
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.totalProducts?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Total Products</span>
            </div>
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.activeProducts?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Active Products</span>
            </div>
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.totalStockUnits?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Total Stock Units</span>
            </div>
            <div className="kpiCard">
              <span className="kpiValue">{formatCurrency(report.summary?.totalStockValue || 0)}</span>
              <span className="kpiLabel">Stock Value</span>
            </div>
            <div className="kpiCard" style={{ borderLeftColor: "#f59e0b" }}>
              <span className="kpiValue">{report.summary?.lowStockCount?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Low Stock</span>
            </div>
            <div className="kpiCard" style={{ borderLeftColor: "#dc2626" }}>
              <span className="kpiValue">{report.summary?.outOfStockCount?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Out of Stock</span>
            </div>
            <div className="kpiCard" style={{ borderLeftColor: "#16a34a" }}>
              <span className="kpiValue">{report.movements?.stockIn?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Stock In (Month)</span>
            </div>
            <div className="kpiCard" style={{ borderLeftColor: "#dc2626" }}>
              <span className="kpiValue">{report.movements?.stockOut?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Stock Out (Month)</span>
            </div>
          </div>

          <div className="chartSection">
            <div className="chartRow">
              <div className="chartCard">
                <h3>Top Moving Products</h3>
                {report.topMovingProducts && report.topMovingProducts.length > 0 ? (
                  <Chart
                    data={report.topMovingProducts.map(p => p.totalOut || 0)}
                    labels={report.topMovingProducts.map(p => p.productName)}
                    height={300}
                    color="#f59e0b"
                    type="bar"
                  />
                ) : (
                  <div className="noData">No movement data</div>
                )}
              </div>
              <div className="chartCard">
                <h3>Stock Movement Types</h3>
                <Chart
                  data={[
                    report.movements?.stockIn || 0,
                    report.movements?.stockOut || 0,
                    report.movements?.adjustments || 0,
                  ]}
                  labels={["Stock In", "Stock Out", "Adjustments"]}
                  height={300}
                  color="#9333ea"
                  type="bar"
                />
              </div>
            </div>

            <div className="chartRow">
              <div className="chartCard">
                <h3>Category Breakdown</h3>
                {report.categoryBreakdown && report.categoryBreakdown.length > 0 ? (
                  <Chart
                    data={report.categoryBreakdown.map(c => c.totalValue || 0)}
                    labels={report.categoryBreakdown.map(c => c.categoryName)}
                    height={300}
                    color="#9333ea"
                    type="bar"
                  />
                ) : (
                  <div className="noData">No category data</div>
                )}
              </div>
            </div>
          </div>

          <div className="tableSection">
            <h3>Low Stock Products</h3>
            <div className="tableWrapper">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Stock</th>
                    <th>Min Stock</th>
                    <th>Unit</th>
                    <th>Shortage</th>
                    <th>Category</th>
                  </tr>
                </thead>
                <tbody>
                  {report.lowStockProducts && report.lowStockProducts.map((p, i) => (
                    <tr key={i}>
                      <td>{p.name}</td>
                      <td>{p.sku || "—"}</td>
                      <td>{p.stock} {p.unit || "pcs"}</td>
                      <td>{p.minStock} {p.unit || "pcs"}</td>
                      <td>{p.unit || "pcs"}</td>
                      <td className="text-red">{p.shortage}</td>
                      <td>{p.categoryName || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="tableSection">
              <h3>Out of Stock Products</h3>
              <div className="tableWrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Unit</th>
                      <th>Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.outOfStockProducts && report.outOfStockProducts.map((p, i) => (
                      <tr key={i}>
                        <td>{p.name}</td>
                        <td>{p.sku || "—"}</td>
                        <td>{p.unit || "pcs"}</td>
                        <td>{p.categoryName || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Movements Tab */}
      {activeTab === "movements" && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th>Quantity</th>
                  <th>Previous Stock</th>
                  <th>New Stock</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {report.movements && report.movements.map((m, i) => (
                  <tr key={i}>
                    <td>{formatDate(m.createdAt)}</td>
                    <td>{m.productName || "—"}</td>
                    <td>
                      <span className={`badge ${m.type === "in" ? "badgeIn" : m.type === "out" ? "badgeOut" : "badgeAdjust"}`}>
                        {m.type.toUpperCase()}
                      </span>
                    </td>
                    <td className={m.type === "in" ? "text-green" : m.type === "out" ? "text-red" : ""}>
                      {m.type === "in" ? "+" : m.type === "out" ? "−" : ""}{m.quantity}
                    </td>
                    <td>{m.previousStock}</td>
                    <td>{m.newStock}</td>
                    <td>{m.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Low Stock Tab */}
      {activeTab === "low-stock" && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>Min Stock</th>
                  <th>Unit</th>
                  <th>Shortage</th>
                  <th>Category</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {report.lowStockProducts && report.lowStockProducts.map((p, i) => (
                  <tr key={i}>
                    <td>{p.name}</td>
                    <td>{p.sku || "—"}</td>
                    <td>{p.stock} {p.unit || "pcs"}</td>
                    <td>{p.minStock} {p.unit || "pcs"}</td>
                    <td>{p.unit || "pcs"}</td>
                    <td className="text-red">{p.shortage}</td>
                    <td>{p.categoryName || "—"}</td>
                    <td>{(p.stock * p.price).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Out of Stock Tab */}
      {activeTab === "out-of-stock" && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Unit</th>
                  <th>Category</th>
                  <th>Value at Cost</th>
                </tr>
              </thead>
              <tbody>
                {report.outOfStockProducts && report.outOfStockProducts.map((p, i) => (
                  <tr key={i}>
                    <td>{p.name}</td>
                    <td>{p.sku || "—"}</td>
                    <td>{p.unit || "pcs"}</td>
                    <td>{p.categoryName || "—"}</td>
                    <td>{(p.stock * (p.costPrice || p.price)).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Valuation Tab */}
      {activeTab === "valuation" && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>Unit</th>
                  <th>Sale Price</th>
                  <th>Cost Price</th>
                  <th>Stock Value</th>
                  <th>Stock Cost Value</th>
                  <th>Category</th>
                </tr>
              </thead>
              <tbody>
                {report.valuation && report.valuation.map((p, i) => (
                  <tr key={i}>
                    <td>{p.name}</td>
                    <td>{p.sku || "—"}</td>
                    <td>{p.stock} {p.unit || "pcs"}</td>
                    <td>{p.unit || "pcs"}</td>
                    <td>{formatCurrency(p.price || 0)}</td>
                    <td>{formatCurrency(p.costPrice || 0)}</td>
                    <td>{formatCurrency(p.stockValue || 0)}</td>
                    <td>{formatCurrency(p.stockCostValue || 0)}</td>
                    <td>{p.categoryName || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* By Category Tab */}
      {activeTab === "by-category" && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Product Count</th>
                  <th>Total Stock</th>
                  <th>Total Value</th>
                </tr>
              </thead>
              <tbody>
                {report.categoryBreakdown && report.categoryBreakdown.map((c, i) => (
                  <tr key={i}>
                    <td>{c.categoryName}</td>
                    <td>{c.productCount?.toLocaleString() || 0}</td>
                    <td>{c.totalStock?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(c.totalValue || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}