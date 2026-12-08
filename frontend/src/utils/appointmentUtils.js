/**
 * Format a date string (YYYY-MM-DD or ISO) as DD/MM/YYYY.
 */
export function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '';

  const str = String(dateInput).trim();

  // Already DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    return str;
  }

  // Handle YYYY-MM-DD or ISO timestamp without timezone shift
  const datePart = str.split('T')[0];
  const parts = datePart.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    const [year, month, day] = parts;
    return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return str;
  }

  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Calculate payable fee based on doctor consultation fee and visit type.
 * In-person: 100% of fee.
 * Video: 80% of fee, rounded to nearest rupee.
 */
export function calculatePayableFee(consultationFee, visitType) {
  const baseFee = Number(consultationFee) || 0;
  if (visitType === 'video') {
    return Math.round(baseFee * 0.8);
  }
  return baseFee;
}
