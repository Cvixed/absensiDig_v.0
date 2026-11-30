/**
 * Utilitas ekspor dan impor CSV yang kompatibel dengan Microsoft Excel & Google Sheets.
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
