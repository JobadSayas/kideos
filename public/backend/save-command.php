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

$command = $input['command'] ?? '';
if (!in_array($command, ['block', 'break', 'add'], true)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Orden no válida']);
    exit;
}

$minutes = (int)($input['minutes'] ?? 0);
if ($command === 'add' && !in_array($minutes, [10, 20, 30], true)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Minutos no válidos']);
    exit;
}
if ($command !== 'add') $minutes = 0;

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
    $conn->query("INSERT IGNORE INTO VideoKidsLive (id) VALUES (1)");

    $commandAt = time();
    $stmt = $conn->prepare("UPDATE VideoKidsLive SET command_name = ?, command_minutes = ?, command_at = ? WHERE id = 1");
    if (!$stmt) throw new RuntimeException('prepare');
    $stmt->bind_param('sii', $command, $minutes, $commandAt);
    if (!$stmt->execute()) throw new RuntimeException('execute');

    echo json_encode(['success' => true, 'commandAt' => $commandAt]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'No se pudo guardar la orden']);
}
