<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 86400');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit();
}

header('Content-Type: application/json; charset=utf-8');

include 'conexion.php';

try {
    $result = $conn->query("SELECT video_id, position_seconds, time_left_seconds, is_playing, in_break, UNIX_TIMESTAMP(reported_at) AS reported_at, command_name, command_minutes, command_at FROM VideoKidsLive WHERE id = 1 LIMIT 1");
} catch (Throwable $e) {
    echo json_encode(['success' => true, 'status' => null]);
    exit;
}

if (!$result || !($row = $result->fetch_assoc())) {
    echo json_encode(['success' => true, 'status' => null]);
    exit;
}

$video = null;
$videoId = $row['video_id'] !== null ? (int)$row['video_id'] : null;
if ($videoId) {
    $videoResult = false;
    try {
        $videoResult = $conn->query("SELECT id, url, collection, language, title, description, tags, music, ethan, duration_minutes FROM VideoKidsCatalog WHERE id = " . (int)$videoId . " LIMIT 1");
    } catch (Throwable $e) {
        $videoResult = false;
    }
    if (!$videoResult) {
        try {
            $videoResult = $conn->query("SELECT id, url, collection, language, title, description, tags, music, ethan FROM VideoKidsCatalog WHERE id = " . (int)$videoId . " LIMIT 1");
        } catch (Throwable $e) {
            $videoResult = false;
        }
    }
    if ($videoResult && ($videoRow = $videoResult->fetch_assoc())) {
        $video = [
            'id' => (int)$videoRow['id'],
            'url' => $videoRow['url'],
            'collection' => $videoRow['collection'],
            'language' => $videoRow['language'],
            'title' => $videoRow['title'],
            'description' => $videoRow['description'],
            'tags' => $videoRow['tags'],
            'music' => (bool)$videoRow['music'],
            'ethan' => $videoRow['ethan'],
            'durationMinutes' => isset($videoRow['duration_minutes']) && $videoRow['duration_minutes'] !== null ? (float)$videoRow['duration_minutes'] : null
        ];
    }
}

$command = null;
if (!empty($row['command_name']) && (int)$row['command_at'] > 0) {
    $command = [
        'name' => $row['command_name'],
        'minutes' => (int)$row['command_minutes'],
        'at' => (int)$row['command_at']
    ];
}

echo json_encode([
    'success' => true,
    'status' => [
        'videoId' => $videoId,
        'positionSeconds' => (int)$row['position_seconds'],
        'timeLeftSeconds' => (int)$row['time_left_seconds'],
        'isPlaying' => (bool)$row['is_playing'],
        'inBreak' => (bool)$row['in_break'],
        'reportedAt' => (int)$row['reported_at'],
        'video' => $video,
        'command' => $command
    ]
]);
