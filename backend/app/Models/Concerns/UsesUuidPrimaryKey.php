<?php

namespace App\Models\Concerns;

use Illuminate\Database\Eloquent\Concerns\HasUuids;

/**
 * Konfigurasi standar primary key UUID PostgreSQL untuk seluruh model Supabase.
 */
trait UsesUuidPrimaryKey
{
    use HasUuids;

    public function initializeUsesUuidPrimaryKey(): void
    {
        $this->incrementing = false;
        $this->keyType = 'string';
    }
}
