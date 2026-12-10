"use client";

import { forwardRef, useMemo } from "react";
import styles from "./Table.module.css";

const Table = forwardRef(function Table({
  columns = [],
  data = [],
  keyField = "id",
  sortable = true,
  sortColumn,
  sortDirection,
  onSort,
  selectionMode = "none",
  selectedRows = [],
  onSelectionChange,
  rowActions,
  emptyMessage = "No data available",
  loading = false,
  loadingRows = 5,
  className = "",
  striped = true,
  hoverable = true,
  bordered = true,
  compact = false,
  stickyHeader = true,
  ...props
}, ref) {
  const sortedData = useMemo(() => {
    if (!sortColumn || !onSort) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sortColumn];
      const bVal = b[sortColumn];
      if (aVal === bVal) return 0;
      const direction = sortDirection === "asc" ? 1 : -1;
      return aVal > bVal ? direction : -direction;
    });
  }, [data, sortColumn, sortDirection, onSort]);

  const handleHeaderClick = (column) => {
    if (sortable && column.sortable !== false && onSort) {
      if (sortColumn === column.key) {
        onSort(column.key, sortDirection === "asc" ? "desc" : "asc");
      } else {
        onSort(column.key, "asc");
      }
    }
  };

  const handleSelectAll = (event) => {
    if (selectionMode === "multiple") {
      const checked = event.target.checked;
      if (checked) {
        onSelectionChange?.(sortedData.map(row => row[keyField]));
      } else {
        onSelectionChange?.([]);
      }
    }
  };

  const handleRowSelect = (rowId, event) => {
    if (selectionMode === "none") return;
    if (selectionMode === "single") {
      onSelectionChange?.(selectedRows.includes(rowId) ? [] : [rowId]);
    } else {
      const newSelection = selectedRows.includes(rowId)
        ? selectedRows.filter(id => id !== rowId)
        : [...selectedRows, rowId];
      onSelectionChange?.(newSelection);
    }
    event.stopPropagation();
  };

  const isSelected = (rowId) => selectedRows.includes(rowId);
  const allSelected = sortedData.length > 0 && sortedData.every(row => isSelected(row[keyField]));

  const renderCell = (row, column) => {
    const value = row[column.key];
    if (column.render) {
      return column.render(value, row);
    }
    return value ?? "—";
  };

  const classNames = [
    styles.tableWrapper,
    striped && styles.striped,
    hoverable && styles.hoverable,
    bordered && styles.bordered,
    compact && styles.compact,
    stickyHeader && styles.stickyHeader,
    className
  ].filter(Boolean).join(" ");

  return (
    <div ref={ref} className={classNames} {...props}>
      {loading ? (
        <div className={styles.loadingOverlay}>
          {[...Array(loadingRows)].map((_, i) => (
            <div key={i} className={styles.loadingRow}>
              {columns.map((col) => (
                <div key={col.key} className={styles.loadingCell}></div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.table} role={selectionMode !== "none" ? "grid" : "table"}>
            <thead className={styles.thead}>
              <tr>
                {selectionMode !== "none" && (
                  <th className={styles.selectionCell} scope="col">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={handleSelectAll}
                      aria-label={selectionMode === "multiple" ? "Select all rows" : "Select row"}
                    />
                  </th>
                )}
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={`${styles.th} ${column.align ? styles[column.align] : ""} ${sortable && column.sortable !== false ? styles.sortable : ""}`}
                    style={{ width: column.width }}
                    onClick={() => handleHeaderClick(column)}
                  >
                    <div className={styles.thContent}>
                      <span>{column.header}</span>
                      {sortable && column.sortable !== false && sortColumn === column.key && (
                        <span className={`${styles.sortIcon} ${sortDirection === "asc" ? styles.asc : styles.desc}`} aria-hidden="true">
                          {sortDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </div>
                  </th>
                ))}
                {rowActions && (
                  <th className={styles.actionsCell} scope="col">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className={styles.tbody}>
              {sortedData.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + (selectionMode !== "none" ? 1 : 0) + (rowActions ? 1 : 0)} className={styles.emptyCell}>
                    <div className={styles.emptyState}>
                      <svg className={styles.emptyIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                        <line x1="3" y1="9" x2="21" y2="9"></line>
                        <line x1="9" y1="21" x2="9" y2="9"></line>
                      </svg>
                      <p>{emptyMessage}</p>
                    </div>
                  </td>
                </tr>
              ) : (
                sortedData.map((row, rowIndex) => (
                  <tr
                    key={row[keyField]}
                    className={`${styles.tr} ${isSelected(row[keyField]) ? styles.selected : ""} ${rowIndex % 2 === 1 && striped ? styles.odd : ""}`}
                    data-row-id={row[keyField]}
                  >
                    {selectionMode !== "none" && (
                      <td className={styles.selectionCell}>
                        <input
                          type="checkbox"
                          checked={isSelected(row[keyField])}
                          onChange={(e) => handleRowSelect(row[keyField], e)}
                          aria-label="Select row"
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`${styles.td} ${column.align ? styles[column.align] : ""}`}
                      >
                        {renderCell(row, column)}
                      </td>
                    ))}
                    {rowActions && (
                      <td className={styles.actionsCell}>
                        <div className={styles.actions}>
                          {rowActions.map((action, index) => (
                            <button
                              key={index}
                              className={`${styles.actionBtn} ${action.variant || "ghost"} ${action.danger ? styles.danger : ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                action.onClick(row);
                              }}
                              disabled={action.disabled}
                              aria-label={action.label}
                            >
                              {action.icon && <span aria-hidden="true">{action.icon}</span>}
                              {action.label && <span>{action.label}</span>}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
});

Table.displayName = "Table";

export default Table;