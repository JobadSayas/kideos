<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 86400');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit();
}

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Método no permitido']);
    exit;
}

include 'conexion.php';

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) $input = [];

$videoId = isset($input['videoId']) && $input['videoId'] !== '' && $input['videoId'] !== null
    ? (string)(int)$input['videoId']
    : null;
$positionSeconds = max(0, (int)($input['positionSeconds'] ?? 0));
$timeLeftSeconds = max(0, (int)($input['timeLeftSeconds'] ?? 0));
$isPlaying = !empty($input['isPlaying']) ? 1 : 0;
$inBreak = !empty($input['inBreak']) ? 1 : 0;

try {
    $conn->query("CREATE TABLE IF NOT EXISTS VideoKidsLive (
        id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
        video_id INT NULL,
        position_seconds INT NOT NULL DEFAULT 0,
        time_left_seconds INT NOT NULL DEFAULT 0,
        is_playing TINYINT(1) NOT NULL DEFAULT 0,
        in_break TINYINT(1) NOT NULL DEFAULT 0,
        reported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        command_name VARCHAR(16) NULL,
        command_minutes INT NULL,
        command_at INT NOT NULL DEFAULT 0
    )");

    $sql = "INSERT INTO VideoKidsLive (id, video_id, position_seconds, time_left_seconds, is_playing, in_break, reported_at)
            VALUES (1, ?, ?, ?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE
                video_id = VALUES(video_id),
                position_seconds = VALUES(position_seconds),
                time_left_seconds = VALUES(time_left_seconds),
                is_playing = VALUES(is_playing),
                in_break = VALUES(in_break),
                reported_at = NOW()";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        throw new RuntimeException('prepare');
    }
    $stmt->bind_param('siiii', $videoId, $positionSeconds, $timeLeftSeconds, $isPlaying, $inBreak);
    if (!$stmt->execute()) {
        throw new RuntimeException('execute');
    }
    echo json_encode(['success' => true]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'No se pudo guardar el estado']);
}
