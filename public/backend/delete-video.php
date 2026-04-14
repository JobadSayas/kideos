<?php
// delete-video.php
// API para eliminar videos del catálogo

// Incluir conexión a la base de datos
include 'conexion.php';

// 1. PRIMERO MANEJAR CORS (ANTES DE CUALQUIER OUTPUT)
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Max-Age: 86400');

// 2. Manejar preflight request (OPTIONS)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// 3. Configurar headers para JSON
header('Content-Type: application/json; charset=utf-8');

// Permitir solo método POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'error' => 'Método no permitido. Use POST'
    ]);
    exit;
}

// Leer y decodificar el JSON recibido
$input = json_decode(file_get_contents('php://input'), true);

// Verificar si se recibió JSON válido
if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'JSON inválido: ' . json_last_error_msg()
    ]);
    exit;
}

// Validar que se recibió el ID del video
if (!isset($input['id']) || empty(trim($input['id']))) {
    echo json_encode([
        'success' => false,
        'error' => 'El ID del video es requerido para eliminar'
    ]);
    exit;
}

$video_id = (int)$input['id'];

// Verificar que el video existe antes de eliminar
$check_sql = "SELECT id, cover, collection FROM VideoKidsCatalog WHERE id = ?";
$check_stmt = $conn->prepare($check_sql);

if (!$check_stmt) {
    echo json_encode([
        'success' => false,
        'error' => 'Error al verificar video: ' . $conn->error
    ]);
    exit;
}

$check_stmt->bind_param("i", $video_id);
$check_stmt->execute();
$check_result = $check_stmt->get_result();
$video_data = $check_result->fetch_assoc();
$check_stmt->close();

if (!$video_data) {
    echo json_encode([
        'success' => false,
        'error' => "El video con ID $video_id no existe"
    ]);
    exit;
}

// Eliminar el video
$delete_sql = "DELETE FROM VideoKidsCatalog WHERE id = ?";
$delete_stmt = $conn->prepare($delete_sql);

if (!$delete_stmt) {
    echo json_encode([
        'success' => false,
        'error' => 'Error al preparar la eliminación: ' . $conn->error
    ]);
    exit;
}

$delete_stmt->bind_param("i", $video_id);

if ($delete_stmt->execute()) {
    $affected_rows = $delete_stmt->affected_rows;
    
    if ($affected_rows > 0) {
        echo json_encode([
            'success' => true,
            'message' => 'Video eliminado exitosamente',
            'id' => $video_id,
            'deleted_video' => [
                'cover' => $video_data['cover'],
                'collection' => $video_data['collection']
            ]
        ]);
    } else {
        echo json_encode([
            'success' => false,
            'error' => 'No se pudo eliminar el video'
        ]);
    }
} else {
    echo json_encode([
        'success' => false,
        'error' => 'Error al eliminar el video: ' . $delete_stmt->error
    ]);
}

// Cerrar conexión
$delete_stmt->close();
$conn->close();
?>