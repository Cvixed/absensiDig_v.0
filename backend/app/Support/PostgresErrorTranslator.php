<?php

namespace App\Support;

use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;

/**
 * Menerjemahkan SQLSTATE PostgreSQL / RLS Supabase menjadi respon JSON ramah pengguna.
 */
class PostgresErrorTranslator
{
    public static function toJsonResponse(\Throwable $e, string $fallbackMessage = 'Terjadi kesalahan pada database sekolah.'): JsonResponse
    {
        if ($e instanceof QueryException) {
            $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
            $rawMessage = strtolower($e->getMessage());

            if ($sqlState === '23514' || str_contains($rawMessage, 'hari libur')) {
                return response()->json([
                    'message' => 'Tanggal ini tercatat sebagai hari libur pada kalender akademik; siswa tidak dapat ditandai Alpa.',
                ], 422);
            }

            if ($sqlState === '42501' || str_contains($rawMessage, 'uks')) {
                return response()->json([
                    'message' => 'Hak akses ditolak: peran Anda tidak diizinkan mengubah bagian data ini.',
                ], 403);
            }

            if ($sqlState === '23505') {
                return response()->json([
                    'message' => 'Data duplikat terdeteksi. Pastikan kode unik (seperti NIS/NISN/tanggal siswa) belum terdaftar.',
                ], 409);
            }

            if ($sqlState === '23503') {
                return response()->json([
                    'message' => 'Referensi data terkait (siswa/kelas/tahun ajaran) tidak ditemukan atau masih terpakai.',
                ], 422);
            }
        }

        return response()->json([
            'message' => $fallbackMessage,
        ], 422);
    }
}
