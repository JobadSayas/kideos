<?php
// get-videos.php
// API para obtener videos con filtros avanzados

// Incluir conexión a la base de datos
include 'conexion.php';
include 'duration.php';

// Configurar headers para JSON y CORS
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Manejar preflight request (OPTIONS)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Obtener parámetros de la URL
$language = isset($_GET['language']) ? $_GET['language'] : 'all';
$music = isset($_GET['music']) ? $_GET['music'] : null;
$collections = isset($_GET['collections']) ? $_GET['collections'] : null;
$tags_include = isset($_GET['tags_include']) ? $_GET['tags_include'] : null;
$tags_exclude = isset($_GET['tags_exclude']) ? $_GET['tags_exclude'] : null;
$min_duration = durationBound($_GET['min_duration'] ?? null);
$max_duration = durationBound($_GET['max_duration'] ?? null);
$has_duration_column = ensureCatalogDurationColumn($conn);

if (!$has_duration_column && ($min_duration !== null || $max_duration !== null)) {
    echo json_encode([
        'success' => true,
        'count' => 0,
        'videos' => []
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    $conn->close();
    exit;
}

// Validar parámetros
$allowed_languages = ['ES', 'EN', 'all'];
if (!in_array($language, $allowed_languages)) {
    echo json_encode(['error' => 'Parámetro language no válido. Use ES, EN o all']);
    exit;
}

// Construir consulta con prepared statements
$duration_select = $has_duration_column ? ", duration_minutes" : "";
$sql = "SELECT id, url, cover, collection, language, title, description, tags, music, album, ethan{$duration_select} FROM VideoKidsCatalog WHERE 1=1";
$types = "";
$params = [];

// Filtrar por language
if ($language !== 'all') {
    $sql .= " AND language = ?";
    $types .= "s";
    $params[] = $language;
}

// Filtrar por music
if ($music !== null) {
    // Validar valor de music
    if (!in_array(strtolower($music), ['true', 'false', '1', '0'])) {
        echo json_encode(['error' => 'Parámetro music no válido. Use true, false, 1 o 0']);
        exit;
    }
    
    $sql .= " AND music = ?";
    $types .= "i";
    $music_bool = (strtolower($music) === 'true' || $music === '1') ? 1 : 0;
    $params[] = $music_bool;
}

// Filtrar por colecciones (múltiples)
if ($collections !== null && !empty($collections)) {
    $collection_array = explode(',', $collections);
    $collection_placeholders = implode(',', array_fill(0, count($collection_array), '?'));
    $sql .= " AND collection IN ($collection_placeholders)";
    $types .= str_repeat('s', count($collection_array));
    $params = array_merge($params, $collection_array);
}

if ($has_duration_column && $min_duration !== null) {
    $sql .= " AND duration_minutes IS NOT NULL AND duration_minutes > ?";
    $types .= "d";
    $params[] = $min_duration;
}

if ($has_duration_column && $max_duration !== null) {
    $sql .= " AND duration_minutes IS NOT NULL AND duration_minutes < ?";
    $types .= "d";
    $params[] = $max_duration;
}

// Preparar consulta base para filtrar por tags (necesitamos los datos primero)
// Los filtros de tags se aplicarán en PHP porque son operaciones de texto complejas
$stmt = $conn->prepare($sql);

if ($params) {
    $stmt->bind_param($types, ...$params);
}

if (!$stmt->execute()) {
    echo json_encode(['error' => 'Error en la ejecución: ' . $stmt->error]);
    exit;
}

$result = $stmt->get_result();

// Preparar array para resultados
$videos = [];
$count = 0;

while ($row = $result->fetch_assoc()) {
    // Convertir el valor de music a booleano para JSON
    $row['music'] = (bool)$row['music'];
    
    // Aplicar filtros de tags en PHP
    $include_video = true;
    
    // Filtrar por tags_include (debe contener al menos una de las tags)
    if ($tags_include !== null && !empty(trim($tags_include))) {
        $include_tags = array_map('trim', explode(',', $tags_include));
        $video_tags = !empty($row['tags']) ? array_map('trim', explode(',', $row['tags'])) : [];
        
        $has_matching_tag = false;
        foreach ($include_tags as $tag) {
            if (in_array($tag, $video_tags)) {
                $has_matching_tag = true;
                break;
            }
        }
        
        if (!$has_matching_tag) {
            $include_video = false;
        }
    }
    
    // Filtrar por tags_exclude (no debe contener ninguna de estas tags)
    if ($include_video && $tags_exclude !== null && !empty(trim($tags_exclude))) {
        $exclude_tags = array_map('trim', explode(',', $tags_exclude));
        $video_tags = !empty($row['tags']) ? array_map('trim', explode(',', $row['tags'])) : [];
        
        foreach ($exclude_tags as $tag) {
            if (in_array($tag, $video_tags)) {
                $include_video = false;
                break;
            }
        }
    }
    
    if ($include_video) {
        $videos[] = $row;
        $count++;
    }
}

// Ordenar por colección después del filtrado (mantener consistencia)
usort($videos, function($a, $b) {
    return strcmp($a['collection'], $b['collection']);
});

// Crear respuesta JSON
$response = [
    'success' => true,
    'count' => $count,
    'filters' => [
        'language' => $language,
        'music' => $music !== null ? (bool)$music_bool : 'all',
        'collections' => $collections !== null ? explode(',', $collections) : 'all',
        'tags_include' => $tags_include !== null ? $tags_include : 'none',
        'tags_exclude' => $tags_exclude !== null ? $tags_exclude : 'none'
    ],
    'videos' => $videos
];

// Devolver JSON
echo json_encode($response, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

// Cerrar conexión
$stmt->close();
$conn->close();
?>