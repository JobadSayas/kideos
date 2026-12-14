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

function youtubeVideoFacts($url) {
    $videoId = youtubeVideoId($url);
    if ($videoId === '') return ['minutes' => null, 'title' => null];

    $html = httpGet('https://www.youtube.com/watch?v=' . rawurlencode($videoId));
    $minutes = null;
    if ($html !== '' && preg_match('/"lengthSeconds":"(\d+)"/', $html, $matches)) {
        $seconds = (int)$matches[1];
        if ($seconds > 0) $minutes = round($seconds / 60, 2);
    }

    $title = null;
    if ($html !== '' && preg_match('/<meta property="og:title" content="([^"]*)"/', $html, $matches)) {
        $title = html_entity_decode($matches[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $title = preg_replace('/\s+-\s+YouTube$/', '', $title);
        $title = trim($title);
        if ($title === '') $title = null;
    }

    return ['minutes' => $minutes, 'title' => $title];
}

function youtubeDurationMinutes($url) {
    return youtubeVideoFacts($url)['minutes'];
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
