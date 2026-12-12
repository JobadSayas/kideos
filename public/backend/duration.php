<?php

function durationBound($value) {
    if ($value === null) return null;
    $value = trim((string)$value);
    if ($value === '' || !is_numeric($value)) return null;
    $number = round((float)$value, 2);
    if ($number < 0) return null;
    return $number;
}

function ensureCatalogDurationColumn($conn) {
    try {
        $column = $conn->query("SHOW COLUMNS FROM VideoKidsCatalog LIKE 'duration_minutes'");
        if ($column && $column->num_rows > 0) {
            return true;
        }
        $conn->query("ALTER TABLE VideoKidsCatalog ADD COLUMN duration_minutes DECIMAL(8,2) NULL DEFAULT NULL");
        $column = $conn->query("SHOW COLUMNS FROM VideoKidsCatalog LIKE 'duration_minutes'");
        return $column && $column->num_rows > 0;
    } catch (Throwable $e) {
        return false;
    }
}

function youtubeVideoId($url) {
    $url = trim((string)$url);
    if ($url === '') return '';
    if (preg_match('~(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:embed/|shorts/|live/|watch\?.*v=))([A-Za-z0-9_-]{11})~', $url, $matches)) {
        return $matches[1];
    }
    if (preg_match('~/embed/([A-Za-z0-9_-]{11})~', $url, $matches)) {
        return $matches[1];
    }
    return '';
}

function youtubeDurationMinutes($url) {
    $videoId = youtubeVideoId($url);
    if ($videoId === '') return null;

    $watchUrl = 'https://www.youtube.com/watch?v=' . rawurlencode($videoId);
    $html = httpGet($watchUrl);
    if ($html === '' || !preg_match('/"lengthSeconds":"(\d+)"/', $html, $matches)) {
        return null;
    }

    $seconds = (int)$matches[1];
    if ($seconds <= 0) return null;
    return round($seconds / 60, 2);
}

function httpGet($url) {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_USERAGENT => 'Mozilla/5.0'
        ]);
        $body = curl_exec($ch);
        curl_close($ch);
        return is_string($body) ? $body : '';
    }

    $context = stream_context_create([
        'http' => [
            'method' => 'GET',
            'header' => "User-Agent: Mozilla/5.0\r\n",
            'timeout' => 8
        ]
    ]);
    $body = @file_get_contents($url, false, $context);
    return is_string($body) ? $body : '';
}
