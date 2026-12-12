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
    $conn->query("CREATE TABLE IF NOT EXISTS VideoKidsSettings (
        id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
        time_minutes INT NOT NULL DEFAULT 30,
        time_left_seconds INT NOT NULL DEFAULT 1800,
        language_mode VARCHAR(8) NOT NULL DEFAULT 't',
        filter_mode VARCHAR(8) NOT NULL DEFAULT 'v',
        debug_mode TINYINT(1) NOT NULL DEFAULT 0,
        autoplay TINYINT(1) NOT NULL DEFAULT 0,
        live_mode TINYINT(1) NOT NULL DEFAULT 0,
        break_enabled TINYINT(1) NOT NULL DEFAULT 0,
        autoplay_after_break TINYINT(1) NOT NULL DEFAULT 0,
        break_every_minutes INT NOT NULL DEFAULT 10,
        break_duration_seconds INT NOT NULL DEFAULT 60,
        selected_collections TEXT NULL,
        tags_include VARCHAR(255) NOT NULL DEFAULT '',
        tags_exclude VARCHAR(255) NOT NULL DEFAULT '',
        min_duration_minutes DECIMAL(8,2) NULL DEFAULT NULL,
        max_duration_minutes DECIMAL(8,2) NULL DEFAULT NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )");
    $conn->query("INSERT IGNORE INTO VideoKidsSettings (id) VALUES (1)");
    $liveColumn = $conn->query("SHOW COLUMNS FROM VideoKidsSettings LIKE 'live_mode'");
    if ($liveColumn && $liveColumn->num_rows === 0) {
        $conn->query("ALTER TABLE VideoKidsSettings ADD COLUMN live_mode TINYINT(1) NOT NULL DEFAULT 0 AFTER autoplay");
    }
    foreach (['min_duration_minutes', 'max_duration_minutes'] as $columnName) {
        $durationColumn = $conn->query("SHOW COLUMNS FROM VideoKidsSettings LIKE '" . $columnName . "'");
        if ($durationColumn && $durationColumn->num_rows === 0) {
            $conn->query("ALTER TABLE VideoKidsSettings ADD COLUMN {$columnName} DECIMAL(8,2) NULL DEFAULT NULL");
        }
    }
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'No se pudo preparar la tabla de ajustes'
    ]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Método no permitido. Use GET'
    ]);
    exit;
}

$sql = "SELECT time_minutes, time_left_seconds, language_mode, filter_mode, debug_mode, autoplay, live_mode, break_enabled, autoplay_after_break, break_every_minutes, break_duration_seconds, selected_collections, tags_include, tags_exclude, min_duration_minutes, max_duration_minutes, UNIX_TIMESTAMP(updated_at) AS updated_at FROM VideoKidsSettings WHERE id = 1 LIMIT 1";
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
        'minDuration' => $row['min_duration_minutes'] !== null ? (float)$row['min_duration_minutes'] : null,
        'maxDuration' => $row['max_duration_minutes'] !== null ? (float)$row['max_duration_minutes'] : null,
        'updatedAt' => (int)$row['updated_at']
    ]
]);
