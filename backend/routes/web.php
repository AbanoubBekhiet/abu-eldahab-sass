<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Fallback media route when public/storage symlink is unreachable across WSL/Windows PHP built-in server.
Route::get('/storage/{path}', function (string $path) {
    $baseDir = realpath(storage_path('app/public'));
    if ($baseDir === false) {
        abort(404);
    }

    $relativePath = str_replace(['/', '\\'], DIRECTORY_SEPARATOR, ltrim($path, '/'));
    $candidate = realpath($baseDir.DIRECTORY_SEPARATOR.$relativePath);

    if ($candidate === false || ! str_starts_with($candidate, $baseDir.DIRECTORY_SEPARATOR) || ! is_file($candidate)) {
        abort(404);
    }

    return response()->file($candidate, [
        'Access-Control-Allow-Origin' => '*',
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*');
