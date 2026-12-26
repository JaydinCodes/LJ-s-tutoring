import { ChevronLeft, ChevronRight } from 'lucide-react';

export function resultRange(first: number, last: number) {
  return first === last ? String(first) : `${first}–${last}`;
}

export function CareerPagination({ page, pageSize, total, resultsId, label, onPageChange }: {
  page: number;
  pageSize: number;
  total: number;
  resultsId: string;
  label: string;
  onPageChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(total / pageSize);
  if (pageCount <= 1) return null;

  function changePage(nextPage: number) {
    onPageChange(nextPage);
    document.getElementById(resultsId)?.focus();
  }

  return <nav className="discovery-pagination" aria-label={label}>
    <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>
      <ChevronLeft aria-hidden="true" /> Previous
    </button>
    <span>Page {page} of {pageCount}</span>
    <button type="button" disabled={page === pageCount} onClick={() => changePage(page + 1)}>
      Next <ChevronRight aria-hidden="true" />
    </button>
  </nav>;
}
