export function getTodayJakartaIso() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getCurrentYearMonthJakarta() {
  return getTodayJakartaIso().slice(0, 7);
}

export const DEFAULT_TODAY = getTodayJakartaIso();

export const formatDateIndo = (isoDate) => {
  if (!isoDate) return '-';
  try {
    const clean = String(isoDate).slice(0, 10);
    const [y, m, d] = clean.split('-').map(Number);
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date(y, m - 1, d));
  } catch {
    return isoDate;
  }
};

export const formatShortDateIndo = (isoDate) => {
  if (!isoDate) return '-';
  try {
    const clean = String(isoDate).slice(0, 10);
    const [y, m, d] = clean.split('-').map(Number);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(y, m - 1, d));
  } catch {
    return isoDate;
  }
};

export const formatTimeWIB = (isoTimestamp) => {
  if (!isoTimestamp) return '-';
  try {
    const dt = new Date(isoTimestamp);
    if (Number.isNaN(dt.getTime())) return '-';
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(dt);
    return `${formatted.replace('.', ':')} WIB`;
  } catch {
    return '-';
  }
};

export const formatDateTimeWIB = (isoTimestamp) => {
  if (!isoTimestamp) return '-';
  try {
    const dt = new Date(isoTimestamp);
    if (Number.isNaN(dt.getTime())) return '-';
    const datePart = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(dt);
    return `${datePart}, ${formatTimeWIB(isoTimestamp)}`;
  } catch {
    return isoTimestamp;
  }
};

export const getCurrentTimeWIB = () => formatTimeWIB(new Date().toISOString());

export const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

/**
 * Menghitung tanggal Senin awal minggu (ISO week) untuk tanggal YYYY-MM-DD.
 */
export function getWeekStartIso(isoDate) {
  const clean = String(isoDate || getTodayJakartaIso()).slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Minggu, 1=Senin
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

/**
 * Mengembalikan string ISO timestamp dari tanggal + jam HH:mm WIB.
 */
export function combineDateAndWibTime(isoDate, timeHHmm) {
  if (!isoDate || !timeHHmm) return null;
  const cleanTime = timeHHmm.length === 5 ? `${timeHHmm}:00` : timeHHmm;
  return `${isoDate}T${cleanTime}+07:00`;
}

/**
 * Mengekstrak nilai HH:mm (zona waktu Jakarta) untuk input type="time".
 */
export function extractWibTimeInput(isoTimestamp) {
  if (!isoTimestamp) return '';
  try {
    const dt = new Date(isoTimestamp);
    if (Number.isNaN(dt.getTime())) return '';
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(dt);
    return formatted;
  } catch {
    return '';
  }
}

export const copyTextSafe = async (text) => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // lanjut ke fallback textarea
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.focus();
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    return true;
  } catch {
    return false;
  }
};
