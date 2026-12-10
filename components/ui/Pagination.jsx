"use client";

import styles from "./Pagination.module.css";

export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  itemsPerPage = 20,
  onPageChange,
  showInfo = true,
  showSizeChanger = false,
  pageSizeOptions = [10, 20, 50, 100],
  className = "",
  ...props
}) {
  if (totalPages <= 1) return null;

  const pages = [];
  const maxVisiblePages = 5;

  if (totalPages <= maxVisiblePages) {
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (currentPage < totalPages - 2) pages.push("...");
    pages.push(totalPages);
  }

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <div className={`${styles.pagination} ${className}`} {...props}>
      {showInfo && (
        <div className={styles.info}>
          {totalItems > 0 ? (
            <>
              Showing <strong>{startItem.toLocaleString()}</strong> to <strong>{endItem.toLocaleString()}</strong> of <strong>{totalItems.toLocaleString()}</strong> results
            </>
          ) : (
            <span>No results</span>
          )}
        </div>
      )}
      <nav className={styles.nav} aria-label="Pagination">
        <button
          className={`${styles.pageBtn} ${styles.prev}`}
          onClick={() => onPageChange?.(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Previous page"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
          <span>Previous</span>
        </button>
        <div className={styles.pages} role="navigation" aria-label="Page numbers">
          {pages.map((page, index) => (
            <button
              key={index}
              className={`${styles.pageBtn} ${page === currentPage ? styles.active : ""} ${page === "..." ? styles.ellipsis : ""}`}
              onClick={() => page !== "..." && onPageChange?.(page)}
              disabled={page === "..." || page === currentPage}
              aria-label={page === "..." ? undefined : `Page ${page}`}
              aria-current={page === currentPage ? "page" : undefined}
            >
              {page}
            </button>
          ))}
        </div>
        <button
          className={`${styles.pageBtn} ${styles.next}`}
          onClick={() => onPageChange?.(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label="Next page"
        >
          <span>Next</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </nav>
      {showSizeChanger && (
        <div className={styles.sizeChanger}>
          <label htmlFor="page-size" className={styles.sizeLabel}>
            Rows per page:
          </label>
          <select
            id="page-size"
            value={itemsPerPage}
            onChange={(e) => onPageChange?.(1, Number(e.target.value))}
            className={styles.sizeSelect}
            aria-label="Items per page"
          >
            {pageSizeOptions.map(size => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}