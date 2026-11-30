<?php

namespace Tests\Feature;

use App\Enums\AcademicPhase;
use App\Enums\AttendanceInputMethod;
use App\Enums\AttendanceStatus;
use App\Enums\AuditAction;
use App\Enums\NotificationChannel;
use App\Enums\NotificationStatus;
use App\Enums\NotificationType;
use App\Enums\UksFollowupStatus;
use App\Enums\UserRole;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\AttendanceAuditLog;
use App\Models\ClassTeacher;
use App\Models\ParentNotification;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentParent;
use App\Support\SupabaseRlsContext;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\Support\CreatesTestSchema;
use Tests\TestCase;

class RbacPolicyTest extends TestCase
{
    use CreatesTestSchema;

    private string $jwtSecret = 'binekas-test-supabase-jwt-secret-key-2026';

    private AcademicYear $year;
    private SchoolClass $classBinangkit;
    private SchoolClass $classSomantri;
    private Student $studentRafli;
    private Student $studentControl;
    private Attendance $rafliSakitAttendance;
    private Attendance $somantriHadirAttendance;
    private AttendanceAuditLog $rafliAuditLog;
    private ParentNotification $rafliNotification;

    /** @var array<string, Profile> */
    private array $users = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpSupabaseTestSchema();

        config([
            'services.supabase.jwt_secret' => $this->jwtSecret,
        ]);

        $this->seedFixtures();
    }

    private function seedFixtures(): void
    {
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
            'school_start_time' => '07:00:00',
            'school_end_time' => '14:00:00',
            'is_active' => true,
        ]);

        $this->classSomantri = SchoolClass::create([
            'id' => (string) Str::uuid(),
            'academic_year_id' => $this->year->id,
            'code' => '4-SOMANTRI',
            'name' => 'Kelas 4 Somantri',
            'grade_level' => 4,
            'phase' => AcademicPhase::FaseB,
            'school_start_time' => '07:00:00',
            'school_end_time' => '13:30:00',
            'is_active' => true,
        ]);

        foreach (UserRole::cases() as $role) {
            $this->users[$role->value] = Profile::create([
                'id' => (string) Str::uuid(),
                'full_name' => 'Uji '.$role->label(),
                'email' => $role->value.'@binekas.sch.id',
                'role' => $role,
                'is_active' => true,
            ]);
        }

        $this->users['inactive'] = Profile::create([
            'id' => (string) Str::uuid(),
            'full_name' => 'Akun Nonaktif',
            'email' => 'nonaktif@binekas.sch.id',
            'role' => UserRole::TimKelas,
            'is_active' => false,
        ]);

        ClassTeacher::create([
            'id' => (string) Str::uuid(),
            'class_id' => $this->classBinangkit->id,
            'teacher_id' => $this->users['tim_kelas']->id,
            'is_homeroom' => true,
            'assigned_at' => now(),
        ]);

        $this->studentRafli = Student::create([
            'id' => (string) Str::uuid(),
            'nis' => '2605001',
            'nisn' => '0154001001',
            'qr_token' => 'BNK-RAFLI-01',
            'full_name' => 'Rafli Mahendra',
            'gender' => 'L',
            'class_id' => $this->classBinangkit->id,
            'medical_notes' => 'Alergi dingin ringan',
            'is_active' => true,
        ]);

        $this->studentControl = Student::create([
            'id' => (string) Str::uuid(),
            'nis' => '2604099',
            'nisn' => '0164009099',
            'qr_token' => 'BNK-CTRL-99',
            'full_name' => 'Siswa Kontrol Kelas 4',
            'gender' => 'P',
            'class_id' => $this->classSomantri->id,
            'medical_notes' => null,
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

        $this->rafliSakitAttendance = Attendance::create([
            'id' => (string) Str::uuid(),
            'student_id' => $this->studentRafli->id,
            'class_id' => $this->classBinangkit->id,
            'academic_year_id' => $this->year->id,
            'attendance_date' => '2026-11-30',
            'status' => AttendanceStatus::Sakit,
            'input_method' => AttendanceInputMethod::Manual,
            'health_notes' => 'Demam ringan sejak pagi',
            'uks_followup_status' => UksFollowupStatus::PerluPemantauan,
            'recorded_by' => $this->users['tim_kelas']->id,
            'updated_by' => $this->users['tim_kelas']->id,
        ]);

        $this->somantriHadirAttendance = Attendance::create([
            'id' => (string) Str::uuid(),
            'student_id' => $this->studentControl->id,
            'class_id' => $this->classSomantri->id,
            'academic_year_id' => $this->year->id,
            'attendance_date' => '2026-11-30',
            'status' => AttendanceStatus::Hadir,
            'input_method' => AttendanceInputMethod::QrCode,
            'uks_followup_status' => UksFollowupStatus::TidakPerlu,
            'recorded_by' => $this->users['admin_tu']->id,
            'updated_by' => $this->users['admin_tu']->id,
        ]);

        $this->rafliAuditLog = AttendanceAuditLog::create([
            'id' => (string) Str::uuid(),
            'attendance_id' => $this->rafliSakitAttendance->id,
            'student_id' => $this->studentRafli->id,
            'attendance_date' => '2026-11-30',
            'action' => AuditAction::Insert,
            'changed_by' => $this->users['tim_kelas']->id,
            'changed_by_role' => UserRole::TimKelas,
            'changed_at' => now(),
            'new_status' => AttendanceStatus::Sakit,
        ]);

        $this->rafliNotification = ParentNotification::create([
            'id' => (string) Str::uuid(),
            'student_id' => $this->studentRafli->id,
            'parent_id' => $this->users['orang_tua']->id,
            'attendance_id' => $this->rafliSakitAttendance->id,
            'notification_type' => NotificationType::HealthNotice,
            'channel' => NotificationChannel::Whatsapp,
            'title' => 'Informasi Kesehatan Siswa',
            'message_body' => 'Ananda Rafli tercatat sakit hari ini.',
            'status' => NotificationStatus::Sent,
            'triggered_by' => $this->users['keuangan']->id,
        ]);
    }

    private function makeJwt(Profile $profile): string
    {
        return JWT::encode([
            'sub' => $profile->id,
            'email' => $profile->email,
            'role' => 'authenticated',
            'iat' => time(),
            'exp' => time() + 3600,
        ], $this->jwtSecret, 'HS256');
    }

    public function test_health_endpoint_reports_active_academic_year_and_wib_timezone(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('timezone', 'Asia/Jakarta')
            ->assertJsonPath('database', 'connected')
            ->assertJsonPath('active_academic_year.code', '2026-2027-S1');
    }

    public function test_jwt_middleware_enforces_valid_active_profiles(): void
    {
        $this->getJson('/api/v1/me')->assertStatus(401);

        $this->withHeader('Authorization', 'Bearer token-tidak-valid')
            ->getJson('/api/v1/me')
            ->assertStatus(401);

        $this->withHeader('Authorization', 'Bearer '.$this->makeJwt($this->users['inactive']))
            ->getJson('/api/v1/me')
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer '.$this->makeJwt($this->users['tim_kelas']))
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('profile.role', 'tim_kelas')
            ->assertJsonPath('assigned_classes.0.code', '5-BINANGKIT')
            ->assertJsonPath('capabilities.input_attendance', true)
            ->assertJsonPath('capabilities.manage_users', false);

        $this->withHeader('Authorization', 'Bearer '.$this->makeJwt($this->users['orang_tua']))
            ->getJson('/api/v1/me')
            ->assertOk()
            ->assertJsonPath('profile.role', 'orang_tua')
            ->assertJsonPath('linked_children.0.nis', '2605001')
            ->assertJsonPath('capabilities.view_audit_logs', false);
    }

    public function test_role_middleware_rejects_unauthorized_roles_with_403(): void
    {
        Route::middleware(['auth.supabase', 'role:admin_it'])
            ->get('/api/v1/_test-admin-only', fn () => response()->json(['ok' => true]));

        $this->withHeader('Authorization', 'Bearer '.$this->makeJwt($this->users['uks']))
            ->getJson('/api/v1/_test-admin-only')
            ->assertStatus(403);

        $this->withHeader('Authorization', 'Bearer '.$this->makeJwt($this->users['admin_it']))
            ->getJson('/api/v1/_test-admin-only')
            ->assertOk()
            ->assertJsonPath('ok', true);
    }

    public function test_uks_role_is_strictly_isolated_to_health_records_only(): void
    {
        $uks = $this->users['uks'];
        $gate = Gate::forUser($uks);

        // UKS boleh melihat health summary & tindak lanjut siswa sakit
        $this->assertTrue($gate->allows('reports.health'));
        $this->assertTrue($gate->allows('view', $this->studentRafli));
        $this->assertTrue($gate->allows('view', $this->rafliSakitAttendance));
        $this->assertTrue($gate->allows('updateUksFollowUp', $this->rafliSakitAttendance));

        // UKS WAJIB ditolak pada data siswa non-kesehatan, status absensi, laporan operasional, audit log, & WA
        $this->assertFalse($gate->allows('view', $this->studentControl));
        $this->assertFalse($gate->allows('view', $this->somantriHadirAttendance));
        $this->assertFalse($gate->allows('create', Attendance::class));
        $this->assertFalse($gate->allows('update', $this->rafliSakitAttendance));
        $this->assertFalse($gate->allows('delete', $this->rafliSakitAttendance));
        $this->assertFalse($gate->allows('reports.operational'));
        $this->assertFalse($gate->allows('viewAny', AttendanceAuditLog::class));
        $this->assertFalse($gate->allows('view', $this->rafliAuditLog));
        $this->assertFalse($gate->allows('viewAny', ParentNotification::class));
        $this->assertFalse($gate->allows('create', ParentNotification::class));
    }

    public function test_tim_kelas_is_isolated_to_assigned_classes_only(): void
    {
        $timKelas = $this->users['tim_kelas'];
        $gate = Gate::forUser($timKelas);

        // Diperbolehkan untuk Kelas 5 Binangkit yang diampu
        $this->assertTrue($gate->allows('view', $this->studentRafli));
        $this->assertTrue($gate->allows('create', [Attendance::class, $this->classBinangkit->id]));
        $this->assertTrue($gate->allows('update', $this->rafliSakitAttendance));
        $this->assertTrue($gate->allows('view', $this->rafliAuditLog));
        $this->assertTrue($gate->allows('create', [ParentNotification::class, $this->studentRafli]));
        $this->assertTrue($gate->allows('reports.student', $this->studentRafli));

        // Ditolak untuk Kelas 4 Somantri yang tidak diampu
        $this->assertFalse($gate->allows('view', $this->studentControl));
        $this->assertFalse($gate->allows('create', [Attendance::class, $this->classSomantri->id]));
        $this->assertFalse($gate->allows('update', $this->somantriHadirAttendance));
        $this->assertFalse($gate->allows('create', [ParentNotification::class, $this->studentControl]));
        $this->assertFalse($gate->allows('reports.student', $this->studentControl));
        $this->assertFalse($gate->allows('delete', $this->rafliSakitAttendance));
    }

    public function test_orang_tua_can_only_view_their_own_children(): void
    {
        $orangTua = $this->users['orang_tua'];
        $gate = Gate::forUser($orangTua);

        $this->assertTrue($gate->allows('view', $this->studentRafli));
        $this->assertTrue($gate->allows('view', $this->rafliSakitAttendance));
        $this->assertTrue($gate->allows('reports.student', $this->studentRafli));
        $this->assertTrue($gate->allows('view', $this->rafliNotification));

        $this->assertFalse($gate->allows('view', $this->studentControl));
        $this->assertFalse($gate->allows('view', $this->somantriHadirAttendance));
        $this->assertFalse($gate->allows('reports.student', $this->studentControl));
        $this->assertFalse($gate->allows('reports.operational'));
        $this->assertFalse($gate->allows('viewAny', AttendanceAuditLog::class));
        $this->assertFalse($gate->allows('create', ParentNotification::class));
        $this->assertFalse($gate->allows('create', Attendance::class));
    }

    public function test_admin_tu_manajemen_keuangan_and_admin_it_boundaries(): void
    {
        $adminIt = Gate::forUser($this->users['admin_it']);
        $adminTu = Gate::forUser($this->users['admin_tu']);
        $manajemen = Gate::forUser($this->users['manajemen']);
        $keuangan = Gate::forUser($this->users['keuangan']);

        // Hanya admin_it yang boleh mengelola akun Profile
        $this->assertTrue($adminIt->allows('create', Profile::class));
        $this->assertFalse($adminTu->allows('create', Profile::class));
        $this->assertFalse($manajemen->allows('create', Profile::class));
        $this->assertFalse($keuangan->allows('create', Profile::class));

        // Impor master siswa hanya admin_it & admin_tu
        $this->assertTrue($adminIt->allows('import', Student::class));
        $this->assertTrue($adminTu->allows('import', Student::class));
        $this->assertFalse($manajemen->allows('import', Student::class));
        $this->assertFalse($keuangan->allows('import', Student::class));

        // Manajemen & Keuangan dapat koreksi absensi (update), tetapi tidak boleh hapus permanen
        $this->assertTrue($manajemen->allows('update', $this->rafliSakitAttendance));
        $this->assertTrue($keuangan->allows('update', $this->rafliSakitAttendance));
        $this->assertFalse($manajemen->allows('delete', $this->rafliSakitAttendance));
        $this->assertFalse($keuangan->allows('delete', $this->rafliSakitAttendance));
        $this->assertTrue($adminTu->allows('delete', $this->rafliSakitAttendance));

        // Keuangan dapat memicu notifikasi WA
        $this->assertTrue($keuangan->allows('create', [ParentNotification::class, $this->studentControl]));
    }

    public function test_rls_context_helper_provides_actor_ids_and_runs_transaction(): void
    {
        $actor = $this->users['admin_tu'];

        $this->assertSame([
            'recorded_by' => $actor->id,
            'updated_by' => $actor->id,
        ], SupabaseRlsContext::actorAttributesForInsert($actor));

        $this->assertSame([
            'updated_by' => $actor->id,
        ], SupabaseRlsContext::actorAttributesForUpdate($actor));

        $result = SupabaseRlsContext::runAsUser($actor, fn () => Student::count());
        $this->assertSame(2, $result);
    }
}
