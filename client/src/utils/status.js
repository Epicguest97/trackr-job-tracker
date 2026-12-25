export const STATUSES = [
  { value: 'wishlist', label: 'Wishlist' },
  { value: 'applied', label: 'Applied' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
];

export const statusLabel = (value) => STATUSES.find((s) => s.value === value)?.label ?? value;

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Date -> yyyy-mm-dd for <input type="date">, using the UTC day the server stored. */
export function toDateInput(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}
