<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use OpenSpout\Reader\CSV\Reader as CsvReader;
use OpenSpout\Reader\XLSX\Reader as XlsxReader;
use RuntimeException;

/**
 * Membaca file impor master siswa (.xlsx atau .csv) menjadi array asosiatif ter-normalisasi.
 */
class StudentImportParser
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public function parseUploadedFile(UploadedFile $file): array
    {
        $extension = strtolower($file->getClientOriginalExtension() ?: $file->extension() ?: '');
        $path = $file->getRealPath();

        if (! $path || ! is_file($path)) {
            throw new RuntimeException('File impor tidak dapat dibaca.');
        }

        $reader = match ($extension) {
            'xlsx' => new XlsxReader(),
            'csv', 'txt' => new CsvReader(),
            default => throw new RuntimeException('Format file harus berupa .xlsx atau .csv.'),
        };

        $reader->open($path);
        $headers = null;
        $rows = [];

        try {
            foreach ($reader->getSheetIterator() as $sheet) {
                foreach ($sheet->getRowIterator() as $row) {
                    $cells = array_map(
                        static fn ($v) => is_string($v) ? trim($v) : $v,
                        $row->toArray()
                    );

                    if ($cells === [] || implode('', array_map('strval', $cells)) === '') {
                        continue;
                    }

                    if ($headers === null) {
                        $headers = array_map(fn ($h) => $this->normalizeHeader((string) $h), $cells);
                        continue;
                    }

                    $mapped = [];
                    foreach ($headers as $idx => $key) {
                        if ($key === '') {
                            continue;
                        }
                        $mapped[$key] = $cells[$idx] ?? null;
                    }

                    if (! empty($mapped['nis']) && ! empty($mapped['full_name'])) {
                        $rows[] = $mapped;
                    }
                }
                break; // Hanya baca sheet pertama
            }
        } finally {
            $reader->close();
        }

        return $rows;
    }

    private function normalizeHeader(string $header): string
    {
        $clean = preg_replace('/^\xEF\xBB\xBF/', '', trim($header));
        $key = strtolower(preg_replace('/[^a-zA-Z0-9]+/', '_', (string) $clean));

        return match ($key) {
            'nama', 'nama_siswa', 'nama_lengkap' => 'full_name',
            'jenis_kelamin', 'jk' => 'gender',
            'tanggal_lahir', 'tgl_lahir' => 'birth_date',
            'kode_kelas', 'kelas' => 'class_code',
            'catatan_kesehatan', 'catatan_medis' => 'medical_notes',
            'kontak_darurat', 'nama_kontak_darurat' => 'emergency_contact_name',
            'telepon_darurat', 'no_hp_darurat', 'hp_darurat' => 'emergency_contact_phone',
            default => trim($key, '_'),
        };
    }
}
