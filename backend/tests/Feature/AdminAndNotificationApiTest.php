<?php

namespace Tests\Feature;

use App\Enums\AcademicPhase;
use App\Enums\NotificationStatus;
use App\Enums\UserRole;
use App\Models\AcademicYear;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentParent;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\Support\CreatesTestSchema;
use Tests\TestCase;

class AdminAndNotificationApiTest extends TestCase
{
    use CreatesTestSchema;

    private string $jwtSecret = 'binekas-phase4-supabase-jwt-secret-key-2026';

    private AcademicYear $year;
    private SchoolClass $classBinangkit;
    private Student $studentRafli;

    /** @var array<string, Profile> */
    private array $users = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpSupabaseTestSchema();

        config([
            'services.supabase.jwt_secret' => $this->jwtSecret,
            'services.supabase.url' => 'https://example.supabase.co',
            'services.supabase.service_role_key' => 'test-service-role-key',
            'services.whatsapp.gateway_url' => '',
        ]);

        $this->year = AcademicYear::create([
            'id' => (string) Str::uuid(),
            'code' => '2026-2027-S1',
            'name' => '2026/2027',
            'semester' => 1,
            'start_date' => '2026-07-13',
            'end_date' => '2026-12-18',
            'is_active' => true,
        ]);

        $this->classBinangkit = SchoolClass::create([
            'id' => (string) Str::uuid(),
            'academic_year_id' => $this->year->id,
            'code' => '5-BINANGKIT',
            'name' => 'Kelas 5 Binangkit',
            'grade_level' => 5,
            'phase' => AcademicPhase::FaseC,
            'is_active' => true,
        ]);

        foreach (UserRole::cases() as $role) {
            $this->users[$role->value] = Profile::create([
                'id' => (string) Str::uuid(),
                'full_name' => 'Uji '.$role->label(),
                'email' => $role->value.'@binekas.sch.id',
                'phone' => '628123456789',
                'role' => $role,
                'is_active' => true,
            ]);
        }

        $this->studentRafli = Student::create([
            'id' => (string) Str::uuid(),
            'nis' => '2605001',
            'qr_token' => 'BNK-RAFLI-001',
            'full_name' => 'Rafli Mahendra',
            'gender' => 'L',
            'class_id' => $this->classBinangkit->id,
            'is_active' => true,
        ]);

        StudentParent::create([
            'id' => (string) Str::uuid(),
            'student_id' => $this->studentRafli->id,
            'parent_id' => $this->users['orang_tua']->id,
            'relationship' => 'ayah',
            'is_primary_contact' => true,
            'receive_whatsapp' => true,
        ]);
    }

    private function authHeader(string $role): array
    {
        $jwt = JWT::encode([
            'sub' => $this->users[$role]->id,
            'email' => $this->users[$role]->email,
            'role' => 'authenticated',
            'iat' => time(),
            'exp' => time() + 3600,
        ], $this->jwtSecret, 'HS256');

        return ['Authorization' => 'Bearer '.$jwt];
    }

    public function test_keuangan_can_dispatch_wa_notification_in_dry_run_and_uks_is_blocked(): void
    {
        $this->withHeaders($this->authHeader('keuangan'))
            ->postJson('/api/v1/notifications/send', [
                'student_id' => $this->studentRafli->id,
                'notification_type' => 'weekly_report',
                'title' => 'Laporan Kehadiran Mingguan',
                'message_body' => 'Ananda Rafli hadir penuh minggu ini.',
            ])
            ->assertStatus(201)
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.status', NotificationStatus::Sent->value)
            ->assertJsonPath('data.metadata.mode', 'dry_run');

        $this->withHeaders($this->authHeader('uks'))
            ->getJson('/api/v1/notifications')
            ->assertStatus(403);

        $this->withHeaders($this->authHeader('uks'))
            ->postJson('/api/v1/notifications/send', [
                'student_id' => $this->studentRafli->id,
                'title' => 'Ditolak',
                'message_body' => 'Ditolak',
            ])
            ->assertStatus(403);
    }

    public function test_admin_it_can_create_user_via_supabase_admin_api_and_non_admin_it_is_blocked(): void
    {
        $newUuid = (string) Str::uuid();
        Http::fake([
            'https://example.supabase.co/auth/v1/admin/users' => Http::response([
                'id' => $newUuid,
                'email' => 'guru.baru@binekas.sch.id',
            ], 200),
        ]);

        $this->withHeaders($this->authHeader('admin_it'))
            ->postJson('/api/v1/admin/users', [
                'email' => 'guru.baru@binekas.sch.id',
                'password' => 'Binekas2026!',
                'full_name' => 'Guru Pendamping Baru',
                'role' => 'tim_kelas',
                'unit' => 'Guru Kelas 5 Binangkit',
                'class_ids' => [$this->classBinangkit->id],
            ])
            ->assertStatus(201)
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.role', 'tim_kelas')
            ->assertJsonPath('data.class_assignments.0.class_id', $this->classBinangkit->id);

        $this->withHeaders($this->authHeader('admin_tu'))
            ->getJson('/api/v1/admin/users')
            ->assertStatus(403);
    }
}
