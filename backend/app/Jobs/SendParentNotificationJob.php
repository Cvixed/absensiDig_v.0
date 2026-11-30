<?php

namespace App\Jobs;

use App\Enums\NotificationStatus;
use App\Models\ParentNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;

/**
 * Mengirim notifikasi orang tua ke WA Gateway (atau mode dry-run jika gateway belum diatur)
 * serta memperbarui status akhir pada tabel `public.parent_notifications`.
 */
class SendParentNotificationJob implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $notificationId
    ) {}

    public function handle(): void
    {
        $notification = ParentNotification::query()->find($this->notificationId);
        if (! $notification) {
            return;
        }

        $gatewayUrl = trim((string) config('services.whatsapp.gateway_url'));
        $gatewayToken = trim((string) config('services.whatsapp.token'));
        $phone = trim((string) $notification->recipient_phone);
        $meta = is_array($notification->metadata) ? $notification->metadata : [];

        if ($gatewayUrl === '' || $phone === '') {
            $notification->update([
                'status' => NotificationStatus::Sent,
                'sent_at' => now(),
                'error_message' => null,
                'metadata' => array_merge($meta, [
                    'mode' => 'dry_run',
                    'reason' => $gatewayUrl === ''
                        ? 'WA_GATEWAY_URL belum dikonfigurasi'
                        : 'Nomor WhatsApp orang tua belum terisi',
                ]),
            ]);

            return;
        }

        try {
            $request = Http::timeout(10)->acceptJson();
            if ($gatewayToken !== '') {
                $request = $request->withToken($gatewayToken);
            }

            $response = $request->post($gatewayUrl, [
                'to' => $phone,
                'title' => $notification->title,
                'message' => $notification->message_body,
                'student_id' => $notification->student_id,
                'notification_type' => $notification->notification_type?->value,
            ]);

            if (! $response->successful()) {
                $notification->update([
                    'status' => NotificationStatus::Failed,
                    'error_message' => "Gateway WA mengembalikan HTTP {$response->status()}.",
                ]);

                return;
            }

            $notification->update([
                'status' => NotificationStatus::Sent,
                'sent_at' => now(),
                'error_message' => null,
                'metadata' => array_merge($meta, [
                    'mode' => 'gateway',
                    'gateway_status' => $response->status(),
                ]),
            ]);
        } catch (\Throwable $e) {
            $notification->update([
                'status' => NotificationStatus::Failed,
                'error_message' => $e->getMessage(),
            ]);
        }
    }
}
