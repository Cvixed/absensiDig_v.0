import * as XLSX from 'xlsx';

/**
 * Utilitas ekspor dan impor CSV & Excel (.xlsx/.xls) yang kompatibel dengan Microsoft Excel & Google Sheets.
 */

/**
 * Mengamankan satu sel CSV sesuai standar RFC 4180 dan mencegah injeksi formula.
 *
 * @param {unknown} val
 * @param {string} [delimiter=',']
 * @returns {string}
 */
export const escapeCsvCell = (val, delimiter = ',') => {
  if (val === null || val === undefined) return '';

  // Normalisasi newline agar catatan multi-baris tidak memecah baris di Excel/Sheets
  const raw = String(val).replace(/\r\n|\r/g, '\n');
  const hasEdgeWhitespace = raw !== raw.trim();

  // Cegah CSV formula injection (=, +, -, @) kecuali angka negatif murni seperti -5 atau -12.5
  const trimmedStart = raw.trimStart();
  const isPureNegativeNumber = /^-\d+(\.\d+)?$/.test(raw.trim());
  const isFormulaRisk = /^[=+\-@]/.test(trimmedStart) && !isPureNegativeNumber;

  const safeStr = isFormulaRisk ? `'${raw}` : raw;

  const needsQuotes =
    hasEdgeWhitespace ||
    (delimiter && safeStr.includes(delimiter)) ||
    /[,;"\r\n]/.test(safeStr);

  if (needsQuotes) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }

  return safeStr;
};

/**
 * Menyusun string CSV lengkap dengan UTF-8 BOM (\uFEFF) dan pemisah baris CRLF (\r\n).
 *
 * @param {string[]} headers
 * @param {Array<Array<unknown>>} rows
 * @param {{ delimiter?: string }} [options]
 * @returns {string}
 */
export const buildCsvContent = (headers, rows, options = { delimiter: ',' }) => {
  const delimiter = options?.delimiter === ';' ? ';' : options?.delimiter || ',';
  const headerLine = headers.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter);
  const bodyLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter)
  );
  return '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
};

/**
 * Mengunduh file .csv dengan UTF-8 BOM (\uFEFF) agar karakter dan kolom
 * otomatis terbaca bersih di Microsoft Excel dan Google Sheets.
 *
 * @param {string} filename
 * @param {string[]} headers
 * @param {Array<Array<unknown>>} rows
 * @param {{ delimiter?: string }} [options]
 */
export const downloadCsvFile = (filename, headers, rows, options = { delimiter: ',' }) => {
  const csvContent = buildCsvContent(headers, rows, options);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Mendeteksi pemisah CSV (koma ',' atau titik koma ';') di luar tanda kutip pada baris header.
 *
 * @param {string} text
 * @returns {',' | ';'}
 */
const detectCsvDelimiter = (text) => {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === '\r' || ch === '\n') {
      break;
    } else if (ch === ',') {
      commas++;
    } else if (ch === ';') {
      semicolons++;
    }
  }

  return semicolons > commas ? ';' : ',';
};

/**
 * Parser CSV client-side (mendukung koma ',' maupun titik koma ';' khas Excel regional).
 *
 * @param {string} rawText
 * @returns {{ headers: string[], rows: string[][] }}
 */
export const parseCsvText = (rawText) => {
  if (!rawText || typeof rawText !== 'string') {
    return { headers: [], rows: [] };
  }

  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return { headers: [], rows: [] };

  const delimiter = detectCsvDelimiter(cleaned);

  const matrix = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        if (row.some((c) => c !== '')) matrix.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        if (row.some((c) => c !== '')) matrix.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== '')) matrix.push(row);
  if (matrix.length === 0) return { headers: [], rows: [] };

  return { headers: matrix[0], rows: matrix.slice(1) };
};

/**
 * Mengonversi nilai sel Excel (termasuk objek Date dari cellDates: true) menjadi string tertrim.
 * Sel khusus jam (tahun <= 1900) diformat sebagai HH:mm; sel tanggal diformat sebagai YYYY-MM-DD.
 *
 * @param {unknown} val
 * @returns {string}
 */
const formatExcelCellValue = (val) => {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    const year = val.getFullYear();
    if (year <= 1900) {
      const hh = String(val.getHours()).padStart(2, '0');
      const mm = String(val.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }
  return String(val).trim();
};

/**
 * Mengunduh data tabular sebagai file Excel (.xlsx) dengan lebar kolom otomatis.
 *
 * @param {string} filename
 * @param {string[]} headers
 * @param {Array<Array<unknown>>} rows
 * @param {string} [sheetName='Data']
 */
export const downloadExcelFile = (filename, headers, rows, sheetName = 'Data') => {
  const safeFilename = String(filename || 'Data.xlsx').toLowerCase().endsWith('.xlsx')
    ? String(filename)
    : `${String(filename || 'Data').replace(/\.csv$/i, '')}.xlsx`;

  const safeSheetName =
    String(sheetName || 'Data')
      .replace(/[\\/?*[\]:]/g, ' ')
      .trim()
      .slice(0, 31) || 'Data';

  const normalizedRows = rows.map((row) =>
    headers.map((_, colIdx) => {
      const val = row?.[colIdx];
      return val === null || val === undefined ? '' : val;
    })
  );

  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...normalizedRows]);

  worksheet['!cols'] = headers.map((header, colIdx) => {
    let maxLen = String(header ?? '').length;
    for (let r = 0; r < normalizedRows.length; r++) {
      const cellStr = String(normalizedRows[r][colIdx] ?? '');
      const longestLine = cellStr
        .split(/\r?\n/)
        .reduce((acc, line) => Math.max(acc, line.length), 0);
      if (longestLine > maxLen) maxLen = longestLine;
    }
    return { wch: Math.min(45, Math.max(10, maxLen + 3)) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
  XLSX.writeFile(workbook, safeFilename);
};

/**
 * Parser file Excel (.xlsx / .xls) dari ArrayBuffer menjadi { headers, rows } yang seragam dengan parseCsvText.
 *
 * @param {ArrayBuffer} arrayBuffer
 * @returns {{ headers: string[], rows: string[][] }}
 */
export const parseExcelArrayBuffer = (arrayBuffer) => {
  if (!arrayBuffer) return { headers: [], rows: [] };

  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames?.[0];
  if (!firstSheetName) return { headers: [], rows: [] };

  const sheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: true
  });

  const matrix = rawMatrix
    .map((row) => (Array.isArray(row) ? row.map(formatExcelCellValue) : []))
    .filter((row) => row.some((cell) => cell !== ''));

  if (matrix.length === 0) return { headers: [], rows: [] };
  return { headers: matrix[0], rows: matrix.slice(1) };
};

/**
 * Parser khusus format resmi multi-sheet Master Siswa SD Binekas
 * (mendeteksi baris `KELAS ...` dan baris header `NO` secara dinamis di seluruh sheet).
 * Mengembalikan null bila workbook bukan format multi-sheet Binekas.
 *
 * @param {ArrayBuffer} arrayBuffer
 * @returns {{ headers: string[], rows: string[][] } | null}
 */
export const parseBinekasStudentExcel = (arrayBuffer) => {
  if (!arrayBuffer) return null;
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) return null;

  const collectedRows = [];
  let matchedFormat = false;

  for (const sheetName of workbook.SheetNames) {
    const rawMatrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
      header: 1,
      defval: '',
      raw: true
    });

    let className = '';
    let headerIdx = -1;

    for (let i = 0; i < rawMatrix.length; i++) {
      const col0 = formatExcelCellValue(rawMatrix[i]?.[0]);
      if (!className && /^KELAS\s+/i.test(col0)) {
        const cleaned = col0.replace(/^KELAS\s+/i, '').replace(/\s+/g, ' ').trim();
        className = cleaned.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      }
      if (col0.toUpperCase() === 'NO') {
        headerIdx = i;
        break;
      }
    }

    if (headerIdx === -1 || !className) continue;
    matchedFormat = true;

    for (let i = headerIdx + 1; i < rawMatrix.length; i++) {
      const r = rawMatrix[i] || [];
      const no = formatExcelCellValue(r[0]);
      const fullName = formatExcelCellValue(r[1]).replace(/\s+/g, ' ').trim();
      if (!/^\d+$/.test(no) || !fullName) continue;

      const gender = formatExcelCellValue(r[3]).toUpperCase() === 'P' ? 'P' : 'L';
      const ket = formatExcelCellValue(r[4]);
      const nisn = formatExcelCellValue(r[5]);
      const nis = formatExcelCellValue(r[6]);
      if (!nis) continue;

      collectedRows.push([nis, nisn, fullName, gender, className, ket, '', '']);
    }
  }

  if (!matchedFormat) return null;
  return {
    headers: ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Catatan Medis', 'Nama Wali', 'No HP'],
    rows: collectedRows
  };
};
