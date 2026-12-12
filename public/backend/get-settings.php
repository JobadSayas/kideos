<?php
include 'conexion.php';

$liveColumn = $conn->query("SHOW COLUMNS FROM VideoKidsSettings LIKE 'live_mode'");
if ($liveColumn && $liveColumn->num_rows === 0) {
    $conn->query("ALTER TABLE VideoKidsSettings ADD COLUMN live_mode TINYINT(1) NOT NULL DEFAULT 0 AFTER autoplay");
}

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 86400');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Método no permitido. Use GET'
    ]);
    exit;
}

$sql = "SELECT time_minutes, time_left_seconds, language_mode, filter_mode, debug_mode, autoplay, live_mode, break_enabled, autoplay_after_break, break_every_minutes, break_duration_seconds, selected_collections, tags_include, tags_exclude, UNIX_TIMESTAMP(updated_at) AS updated_at FROM VideoKidsSettings WHERE id = 1 LIMIT 1";
$result = $conn->query($sql);

if (!$result) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'No se pudieron leer los ajustes'
    ]);
    exit;
}

$row = $result->fetch_assoc();
if (!$row) {
    http_response_code(404);
    echo json_encode([
        'success' => false,
        'error' => 'No hay ajustes guardados'
    ]);
    exit;
}

$collections = json_decode($row['selected_collections'] ?? '[]', true);
if (!is_array($collections)) {
    $collections = [];
}

echo json_encode([
    'success' => true,
    'settings' => [
        'timeMinutes' => (int)$row['time_minutes'],
        'timeLeftSeconds' => (int)$row['time_left_seconds'],
        'languageMode' => $row['language_mode'],
        'filterMode' => $row['filter_mode'],
        'debugMode' => (bool)$row['debug_mode'],
        'autoplay' => (bool)$row['autoplay'],
        'liveMode' => (bool)$row['live_mode'],
        'breakEnabled' => (bool)$row['break_enabled'],
        'autoplayAfterBreak' => (bool)$row['autoplay_after_break'],
        'breakEveryMinutes' => (int)$row['break_every_minutes'],
        'breakDurationSeconds' => (int)$row['break_duration_seconds'],
        'selectedCollections' => $collections,
        'tagsInclude' => $row['tags_include'] ?? '',
        'tagsExclude' => $row['tags_exclude'] ?? '',
        'updatedAt' => (int)$row['updated_at']
    ]
]);
