<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $dbStatus = 'disconnected';
        $activeAcademicYear = null;
        $dbMessage = null;

        try {
            DB::connection()->getPdo();
            $dbStatus = 'connected';

            $year = AcademicYear::query()
                ->where('is_active', true)
                ->first(['id', 'code', 'name', 'semester', 'start_date', 'end_date']);

            if ($year) {
                $activeAcademicYear = [
                    'id' => $year->id,
                    'code' => $year->code,
                    'name' => $year->name,
                    'semester' => $year->semester,
                    'start_date' => $year->start_date?->toDateString(),
                    'end_date' => $year->end_date?->toDateString(),
                ];
            }
        } catch (\Throwable $e) {
            $dbMessage = 'Database belum terhubung. Periksa kredensial PostgreSQL Supabase pada backend/.env.';
        }

        return response()->json([
            'status' => 'ok',
            'service' => config('app.name'),
            'timezone' => config('app.timezone'),
            'database' => $dbStatus,
            'database_message' => $dbMessage,
            'active_academic_year' => $activeAcademicYear,
        ]);
    }
}
