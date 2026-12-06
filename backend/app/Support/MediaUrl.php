<?php

namespace App\Support;

use Illuminate\Http\Request;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class MediaUrl
{
    public static function fromMedia(?Media $media, ?Request $request = null, string $conversion = ''): ?string
    {
        if ($media === null) {
            return null;
        }

        $rawUrl = $conversion !== '' && $media->hasGeneratedConversion($conversion)
            ? $media->getUrl($conversion)
            : $media->getUrl();

        return self::rebase($rawUrl, $request);
    }

    public static function rebase(?string $url, ?Request $request = null): ?string
    {
        if ($url === null || trim($url) === '') {
            return null;
        }

        $parsedPath = parse_url($url, PHP_URL_PATH);
        if (! is_string($parsedPath) || $parsedPath === '') {
            return $url;
        }

        $encodedPath = implode(
            '/',
            array_map(
                static fn (string $segment): string => rawurlencode(rawurldecode($segment)),
                explode('/', $parsedPath),
            ),
        );

        $activeRequest = $request ?? (app()->bound('request') ? request() : null);
        $baseOrigin = ($activeRequest instanceof Request && $activeRequest->getHost() !== '')
            ? $activeRequest->getSchemeAndHttpHost()
            : rtrim((string) config('app.url', ''), '/');

        if ($baseOrigin === '') {
            return $encodedPath;
        }

        return $baseOrigin.$encodedPath;
    }
}
