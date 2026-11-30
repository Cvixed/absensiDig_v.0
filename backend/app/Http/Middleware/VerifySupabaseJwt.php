<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Models\Profile;
use App\Services\SupabaseJwtVerifier;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Middleware autentikasi berbasis Bearer token Supabase Auth + public.profiles.
 */
class VerifySupabaseJwt
{
    public function __construct(
        private readonly SupabaseJwtVerifier $verifier
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        if (! $token) {
            return response()->json([
                'message' => 'Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.',
            ], 401);
        }

        try {
            $claims = $this->verifier->verify($token);
        } catch (\RuntimeException $e) {
            $status = $e->getCode() === 500 ? 500 : 401;

            return response()->json([
                'message' => $e->getMessage(),
            ], $status);
        }

        $userId = $claims['sub'];
        if (! Str::isUuid($userId)) {
            return response()->json([
                'message' => 'Format identitas pengguna tidak valid.',
            ], 401);
        }

        $profile = Profile::query()->find($userId);
        if (! $profile) {
            return response()->json([
                'message' => 'Profil pengguna tidak ditemukan di database sekolah.',
            ], 401);
        }

        if (! $profile->is_active) {
            return response()->json([
                'message' => 'Akun Anda sedang nonaktif. Hubungi Tim IT Sekolah Binekas.',
            ], 403);
        }

        if ($profile->role === UserRole::TimKelas) {
            $profile->load('assignedClasses');
        } elseif ($profile->role === UserRole::OrangTua) {
            $profile->load('linkedStudents.schoolClass');
        }

        Auth::setUser($profile);
        $request->setUserResolver(static fn () => $profile);

        return $next($request);
    }
}
