<?php

namespace Tests\Feature;

use App\Enums\AcademicPhase;
use App\Enums\AttendanceInputMethod;
use App\Enums\AttendanceStatus;
use App\Enums\AuditAction;
use App\Enums\CalendarEventType;
use App\Enums\UksFollowupStatus;
use App\Enums\UserRole;
use App\Models\AcademicCalendar;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\AttendanceAuditLog;
use App\Models\ClassTeacher;
use App\Models\Profile;
use App\Models\SchoolClass;
use App\Models\Student;
use App\Models\StudentParent;
use Firebase\JWT\JWT;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Tests\Support\CreatesTestSchema;
use Tests\TestCase;

class AttendanceAndReportsApiTest extends TestCase
{
    use CreatesTestSchema;

    private string $jwtSecret = 'binekas-phase3-supabase-jwt-secret-key-2026';

    private AcademicYear $year;
    private SchoolClass $classBinangkit;
    private SchoolClass $classSomantri;
    private Student $studentRafli;
    private Student $studentSomantri;
    private Attendance $sakitAttendance;

    /** @var array<string, Profile> */
    private array $users = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpSupabaseTestSchema();

        config(['services.supabase.jwt_secret' => $this->jwtSecret]);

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
            'qr_token' => 'BNK-RAFLI-001',
            'full_name' => 'Rafli Mahendra',
            'gender' => 'L',
            'class_id' => $this->classBinangkit->id,
            'medical_notes' => 'Alergi udara dingin',
            'is_active' => true,
        ]);

        $this->studentSomantri = Student::create([
            'id' => (string) Str::uuid(),
            'nis' => '2604002',
            'nisn' => '0164002002',
            'qr_token' => 'BNK-SOMANTRI-002',
            'full_name' => 'Alya Somantri',
            'gender' => 'P',
            'class_id' => $this->classSomantri->id,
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

        $this->sakitAttendance = Attendance::create([
            'id' => (string) Str::uuid(),
            'student_id' => $this->studentRafli->id,
            'class_id' => $this->classBinangkit->id,
            'academic_year_id' => $this->year->id,
            'attendance_date' => '2026-11-30',
            'status' => AttendanceStatus::Sakit,
            'input_method' => AttendanceInputMethod::Manual,
            'health_notes' => 'Demam ringan',
            'uks_followup_status' => UksFollowupStatus::PerluPemantauan,
            'recorded_by' => $this->users['tim_kelas']->id,
            'updated_by' => $this->users['tim_kelas']->id,
        ]);

        AcademicCalendar::create([
            'id' => (string) Str::uuid(),
            'academic_year_id' => $this->year->id,
            'event_date' => '2026-12-25',
            'title' => 'Hari Raya Natal',
            'event_type' => CalendarEventType::LiburNasional,
            'is_school_day' => false,
            'applies_to_phase' => null,
        ]);

        AttendanceAuditLog::create([
            'id' => (string) Str::uuid(),
            'attendance_id' => $this->sakitAttendance->id,
            'student_id' => $this->studentRafli->id,
            'attendance_date' => '2026-11-30',
            'action' => AuditAction::Insert,
            'changed_by' => $this->users['tim_kelas']->id,
            'changed_by_role' => UserRole::TimKelas,
            'changed_at' => now(),
            'new_status' => AttendanceStatus::Sakit,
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

    public function test_holiday_blocks_alpa_attendance_with_422(): void
    {
        $response = $this->withHeaders($this->authHeader('tim_kelas'))
            ->putJson('/api/v1/attendances/single', [
                'student_id' => $this->studentRafli->id,
                'attendance_date' => '2026-12-25',
                'status' => 'alpa',
            ]);

        $response->assertStatus(422)
            ->assertJsonFragment([
                'message' => 'Tanggal 2026-12-25 tercatat sebagai hari libur pada kalender akademik; siswa tidak dapat ditandai Alpa.',
            ]);
    }

    public function test_tim_kelas_can_upsert_own_class_and_is_blocked_for_other_class(): void
    {
        $this->withHeaders($this->authHeader('tim_kelas'))
            ->putJson('/api/v1/attendances/single', [
                'student_id' => $this->studentRafli->id,
                'attendance_date' => '2026-11-29',
                'status' => 'hadir',
            ])
            ->assertOk()
            ->assertJsonPath('data.recorded_by', $this->users['tim_kelas']->id);

        $this->withHeaders($this->authHeader('tim_kelas'))
            ->putJson('/api/v1/attendances/single', [
                'student_id' => $this->studentSomantri->id,
                'attendance_date' => '2026-11-29',
                'status' => 'hadir',
            ])
            ->assertStatus(403);
    }

    public function test_scan_qr_records_check_in_and_check_out(): void
    {
        $this->withHeaders($this->authHeader('admin_tu'))
            ->postJson('/api/v1/attendances/scan-qr', [
                'qr_token' => 'BNK-RAFLI-001',
                'mode' => 'check_in',
            ])
            ->assertOk()
            ->assertJsonPath('data.ok', true)
            ->assertJsonPath('data.action', 'check_in');

        $this->withHeaders($this->authHeader('admin_tu'))
            ->postJson('/api/v1/attendances/scan-qr', [
                'qr_token' => 'BNK-RAFLI-001',
                'mode' => 'check_out',
            ])
            ->assertOk()
            ->assertJsonPath('data.action', 'check_out');
    }

    public function test_uks_can_update_health_followup_but_cannot_access_audit_or_operational_reports(): void
    {
        $this->withHeaders($this->authHeader('uks'))
            ->patchJson("/api/v1/uks/followup/{$this->sakitAttendance->id}", [
                'health_notes' => 'Suhu 37.8C, sudah istirahat di ruang UKS',
                'uks_followup_status' => 'dalam_penanganan',
                'uks_followup_notes' => 'Kompres hangat dan hubungi orang tua',
            ])
            ->assertOk()
            ->assertJsonPath('data.uks_followup_status', 'dalam_penanganan')
            ->assertJsonPath('data.status', 'sakit');

        $this->withHeaders($this->authHeader('uks'))
            ->getJson('/api/v1/reports/health-summary')
            ->assertOk();

        $this->withHeaders($this->authHeader('uks'))
            ->getJson('/api/v1/audit-logs')
            ->assertStatus(403);

        $this->withHeaders($this->authHeader('uks'))
            ->getJson('/api/v1/reports/monthly')
            ->assertStatus(403);
    }

    public function test_admin_tu_can_import_students_csv_and_non_admin_is_blocked(): void
    {
        $csvContent = "nis,nisn,full_name,gender,class_code,medical_notes\n2605099,0159999099,Citra Binekas,P,5-BINANGKIT,Tidak ada\n";
        $file = UploadedFile::fake()->createWithContent('siswa.csv', $csvContent);

        $this->withHeaders($this->authHeader('admin_tu'))
            ->post('/api/v1/students/import', ['file' => $file])
            ->assertStatus(201)
            ->assertJsonPath('count', 1);

        $this->assertDatabaseHas('students', [
            'nis' => '2605099',
            'full_name' => 'Citra Binekas',
            'class_id' => $this->classBinangkit->id,
        ]);

        $this->withHeaders($this->authHeader('tim_kelas'))
            ->postJson('/api/v1/students/import', [
                'rows' => [
                    ['nis' => '2605100', 'full_name' => 'Ditolak', 'class_id' => $this->classBinangkit->id],
                ],
            ])
            ->assertStatus(403);
    }

    public function test_raport_pdf_downloads_for_authorized_parent_and_blocks_unrelated_parent(): void
    {
        $response = $this->withHeaders($this->authHeader('orang_tua'))
            ->get("/api/v1/reports/raport/{$this->studentRafli->id}/pdf?year_month=2026-11");

        $response->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));

        $this->withHeaders($this->authHeader('orang_tua'))
            ->getJson("/api/v1/reports/raport/{$this->studentSomantri->id}/pdf?year_month=2026-11")
            ->assertStatus(403);
    }
}
