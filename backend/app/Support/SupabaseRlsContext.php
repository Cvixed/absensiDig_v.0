<?php

namespace App\Support;

use App\Models\Profile;
use Illuminate\Support\Facades\DB;

/**
 * Helper transaksi PostgreSQL untuk meneruskan konteks JWT pengguna
 * ke RLS & trigger Supabase serta memastikan jejak aktor tercatat.
 */
class SupabaseRlsContext
{
    /**
     * Menjalankan callback di dalam transaksi dengan klaim JWT `sub` pengguna aktif
     * agar RLS (`0004`) dan trigger pengaman kolom UKS (`0003`) ikut berjalan di PostgreSQL.
     */
    public static function runAsUser(Profile $user, callable $callback): mixed
    {
        return DB::transaction(function () use ($user, $callback) {
            $connection = DB::connection();

            if ($connection->getDriverName() === 'pgsql') {
                $claims = json_encode([
                    'sub' => (string) $user->id,
                    'role' => 'authenticated',
                    'email' => $user->email,
                ], JSON_THROW_ON_ERROR);

                $connection->statement("SELECT set_config('request.jwt.claims', ?, true)", [$claims]);
                $connection->statement('SET LOCAL ROLE authenticated');
            }

            return $callback();
        });
    }

    /**
     * Atribut aktor wajib saat Laravel menyisipkan baris `attendances` baru.
     * Trigger `log_attendance_changes()` memakai `COALESCE(auth.uid(), NEW.recorded_by, NEW.updated_by)`.
     *
     * @return array{recorded_by: string, updated_by: string}
     */
    public static function actorAttributesForInsert(Profile $user): array
    {
        return [
            'recorded_by' => (string) $user->id,
            'updated_by' => (string) $user->id,
        ];
    }

    /**
     * Atribut aktor wajib saat Laravel memperbarui baris `attendances`.
     *
     * @return array{updated_by: string}
     */
    public static function actorAttributesForUpdate(Profile $user): array
    {
        return [
            'updated_by' => (string) $user->id,
        ];
    }
}
