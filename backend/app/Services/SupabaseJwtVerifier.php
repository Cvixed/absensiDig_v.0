<?php

namespace App\Services;

use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Memverifikasi token JWT dari Supabase Auth secara lokal (HS256)
 * atau melalui endpoint Supabase Auth /auth/v1/user jika JWT secret tidak diisi.
 */
class SupabaseJwtVerifier
{
    /**
     * @return array{sub: string, email?: string|null, role?: string|null}
     */
    public function verify(string $token): array
    {
        $jwtSecret = trim((string) config('services.supabase.jwt_secret'));

        if ($jwtSecret !== '') {
            try {
                $decoded = JWT::decode($token, new Key($jwtSecret, 'HS256'));
            } catch (\Throwable $e) {
                throw new RuntimeException('Token sesi Supabase tidak valid atau telah kedaluwarsa.', 401, $e);
            }

            $sub = (string) ($decoded->sub ?? '');
            if ($sub === '') {
                throw new RuntimeException('Token sesi Supabase tidak memiliki identitas pengguna (sub).', 401);
            }

            return [
                'sub' => $sub,
                'email' => isset($decoded->email) ? (string) $decoded->email : null,
                'role' => isset($decoded->role) ? (string) $decoded->role : null,
            ];
        }

        $supabaseUrl = trim((string) config('services.supabase.url'));
        $anonKey = trim((string) config('services.supabase.anon_key'));

        if ($supabaseUrl === '' || $anonKey === '') {
            throw new RuntimeException(
                'Konfigurasi verifikasi JWT Supabase belum tersedia di server (SUPABASE_JWT_SECRET atau SUPABASE_URL/ANON_KEY).',
                500
            );
        }

        $response = Http::withHeaders([
            'apikey' => $anonKey,
            'Authorization' => 'Bearer '.$token,
        ])->timeout(8)->get($supabaseUrl.'/auth/v1/user');

        if (! $response->successful()) {
            throw new RuntimeException('Token sesi Supabase tidak valid atau sudah berakhir.', 401);
        }

        $userData = $response->json();
        $sub = (string) ($userData['id'] ?? '');
        if ($sub === '') {
            throw new RuntimeException('Identitas pengguna Supabase tidak ditemukan.', 401);
        }

        return [
            'sub' => $sub,
            'email' => $userData['email'] ?? null,
            'role' => $userData['app_metadata']['role'] ?? null,
        ];
    }
}
