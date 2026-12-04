<?php

use App\Http\Controllers\ExportDinasController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/export/rekap-dinas', [ExportDinasController::class, 'download'])
    ->name('export.rekap-dinas');
