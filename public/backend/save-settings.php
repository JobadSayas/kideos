<?php
include 'conexion.php';

$liveColumn = $conn->query("SHOW COLUMNS FROM VideoKidsSettings LIKE 'live_mode'");
if ($liveColumn && $liveColumn->num_rows === 0) {
    $conn->query("ALTER TABLE VideoKidsSettings ADD COLUMN live_mode TINYINT(1) NOT NULL DEFAULT 0 AFTER autoplay");
}

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 86400');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Método no permitido. Use POST'
    ]);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'JSON inválido: ' . json_last_error_msg()
    ]);
    exit;
}

$timeMinutes = (int)($input['timeMinutes'] ?? 0);
if ($timeMinutes < 1) {
    echo json_encode([
        'success' => false,
        'error' => 'El tiempo debe ser de al menos 1 minuto'
    ]);
    exit;
}

$languageMode = $input['languageMode'] ?? 't';
if (!in_array($languageMode, ['t', 'es', 'en'], true)) {
    echo json_encode([
        'success' => false,
        'error' => 'Idioma no válido'
    ]);
    exit;
}

$filterMode = $input['filterMode'] ?? 'v';
if (!in_array($filterMode, ['v', 'm', 'r'], true)) {
    echo json_encode([
        'success' => false,
        'error' => 'Modo no válido'
    ]);
    exit;
}

$breakEveryMinutes = (int)($input['breakEveryMinutes'] ?? 10);
$breakDurationSeconds = (int)($input['breakDurationSeconds'] ?? 60);
if ($breakEveryMinutes < 1) $breakEveryMinutes = 10;
if ($breakDurationSeconds < 1) $breakDurationSeconds = 60;

$collections = $input['selectedCollections'] ?? [];
if (!is_array($collections)) $collections = [];
$collections = array_values(array_filter($collections, function ($collection) {
    return is_string($collection) && trim($collection) !== '';
}));

$timeLeftSeconds = $timeMinutes * 60;
$debugMode = !empty($input['debugMode']) ? 1 : 0;
$autoplay = !empty($input['autoplay']) ? 1 : 0;
$liveMode = !empty($input['liveMode']) ? 1 : 0;
$breakEnabled = !empty($input['breakEnabled']) ? 1 : 0;
$autoplayAfterBreak = !empty($input['autoplayAfterBreak']) ? 1 : 0;
$collectionsJson = json_encode($collections, JSON_UNESCAPED_UNICODE);
$tagsInclude = trim((string)($input['tagsInclude'] ?? ''));
$tagsExclude = trim((string)($input['tagsExclude'] ?? ''));

$sql = "INSERT INTO VideoKidsSettings (
    id, time_minutes, time_left_seconds, language_mode, filter_mode, debug_mode, autoplay, live_mode,
    break_enabled, autoplay_after_break, break_every_minutes, break_duration_seconds,
    selected_collections, tags_include, tags_exclude, updated_at
) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
ON DUPLICATE KEY UPDATE
    time_minutes = VALUES(time_minutes),
    time_left_seconds = VALUES(time_left_seconds),
    language_mode = VALUES(language_mode),
    filter_mode = VALUES(filter_mode),
    debug_mode = VALUES(debug_mode),
    autoplay = VALUES(autoplay),
    live_mode = VALUES(live_mode),
    break_enabled = VALUES(break_enabled),
    autoplay_after_break = VALUES(autoplay_after_break),
    break_every_minutes = VALUES(break_every_minutes),
    break_duration_seconds = VALUES(break_duration_seconds),
    selected_collections = VALUES(selected_collections),
    tags_include = VALUES(tags_include),
    tags_exclude = VALUES(tags_exclude),
    updated_at = NOW()";

$stmt = $conn->prepare($sql);
if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'No se pudieron guardar los ajustes'
    ]);
    exit;
}

$stmt->bind_param(
    'iissiiiiiiisss',
    $timeMinutes,
    $timeLeftSeconds,
    $languageMode,
    $filterMode,
    $debugMode,
    $autoplay,
    $liveMode,
    $breakEnabled,
    $autoplayAfterBreak,
    $breakEveryMinutes,
    $breakDurationSeconds,
    $collectionsJson,
    $tagsInclude,
    $tagsExclude
);

if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'No se pudieron guardar los ajustes'
    ]);
    exit;
}

$saved = $conn->query("SELECT UNIX_TIMESTAMP(updated_at) AS updated_at FROM VideoKidsSettings WHERE id = 1");
$savedRow = $saved ? $saved->fetch_assoc() : null;

echo json_encode([
    'success' => true,
    'updatedAt' => (int)($savedRow['updated_at'] ?? time())
]);
