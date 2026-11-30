<?php

namespace App\Http\Middleware;

use App\Models\Profile;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Membatasi akses route berdasarkan daftar role `public.user_role`.
 */
class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        /** @var Profile|null $user */
        $user = $request->user();

        if (! $user || ! $user->role) {
            return response()->json([
                'message' => 'Autentikasi diperlukan.',
            ], 401);
        }

        if ($roles !== [] && ! in_array($user->role->value, $roles, true)) {
            return response()->json([
                'message' => 'Anda tidak memiliki hak akses untuk fitur ini.',
            ], 403);
        }

        return $next($request);
    }
}
