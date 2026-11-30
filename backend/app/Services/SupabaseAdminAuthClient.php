<?php

namespace App\Services;

use App\Enums\UserRole;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Mengelola akun pengguna pada Supabase Auth Admin REST API menggunakan
 * SUPABASE_SERVICE_ROLE_KEY di server Laravel agar `app_metadata.role` terjaga.
 */
class SupabaseAdminAuthClient
{
    public function createUser(string $email, string $password, string $fullName, UserRole $role): array
    {
        [$url, $serviceKey] = $this->requireAdminCredentials();

        $response = Http::withHeaders([
            'apikey' => $serviceKey,
            'Authorization' => 'Bearer '.$serviceKey,
        ])->timeout(10)->post("{$url}/auth/v1/admin/users", [
            'email' => $email,
            'password' => $password,
            'email_confirm' => true,
            'user_metadata' => ['full_name' => $fullName],
            'app_metadata' => ['role' => $role->value],
        ]);

        if (! $response->successful()) {
            $errorMsg = $response->json('msg') ?? $response->json('message') ?? 'Gagal membuat akun di Supabase Auth.';
            throw new RuntimeException((string) $errorMsg, $response->status() ?: 422);
        }

        return (array) $response->json();
    }

    public function syncUserRoleMetadata(string $userId, UserRole $role): void
    {
        $url = trim((string) config('services.supabase.url'));
        $serviceKey = trim((string) config('services.supabase.service_role_key'));
        if ($url === '' || $serviceKey === '') {
            return;
        }

        Http::withHeaders([
            'apikey' => $serviceKey,
            'Authorization' => 'Bearer '.$serviceKey,
        ])->timeout(10)->put("{$url}/auth/v1/admin/users/{$userId}", [
            'app_metadata' => ['role' => $role->value],
        ]);
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function requireAdminCredentials(): array
    {
        $url = trim((string) config('services.supabase.url'));
        $serviceKey = trim((string) config('services.supabase.service_role_key'));

        if ($url === '' || $serviceKey === '') {
            throw new RuntimeException(
                'SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY harus diisi pada backend/.env untuk manajemen akun.',
                500
            );
        }

        return [$url, $serviceKey];
    }
}
