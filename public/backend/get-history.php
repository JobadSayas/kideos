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

$hasVideoId = false;
try {
    $column = $conn->query("SHOW COLUMNS FROM VideoKidsHistory LIKE 'video_id'");
    $hasVideoId = $column && $column->num_rows > 0;
} catch (Throwable $e) {
    $hasVideoId = false;
}

if ($hasVideoId) {
    $sql = "SELECT h.id, h.video_id, h.videoName, h.datePlayed, c.title, c.description, c.url
            FROM VideoKidsHistory h
            LEFT JOIN VideoKidsCatalog c ON c.id = h.video_id
            ORDER BY h.datePlayed DESC, h.id DESC
            LIMIT 25";
} else {
    $sql = "SELECT id, NULL AS video_id, videoName, datePlayed, NULL AS title, NULL AS description, NULL AS url
            FROM VideoKidsHistory
            ORDER BY datePlayed DESC, id DESC
            LIMIT 25";
}

$items = [];
try {
    $result = $conn->query($sql);
} catch (Throwable $e) {
    $result = false;
}
if ($result) {
    while ($row = $result->fetch_assoc()) {
        $items[] = [
            'id' => (int)$row['id'],
            'videoId' => $row['video_id'] !== null ? (int)$row['video_id'] : null,
            'title' => $row['title'] !== null && $row['title'] !== '' ? $row['title'] : ($row['videoName'] ?: null),
            'description' => $row['description'],
            'url' => $row['url'],
            'playedAt' => $row['datePlayed']
        ];
    }
}

echo json_encode(['success' => true, 'history' => $items]);
