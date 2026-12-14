import { useState, useEffect, useRef } from 'react';
import { getYouTubeEmbedUrl, getYouTubeThumbnail, getYouTubeVideoId } from '../youtube';

const LAST_VIDEO_LANGUAGE_KEY = 'lastNewVideoLanguage';
const LAST_VIDEO_COLLECTION_KEY = 'lastNewVideoCollection';

const rememberNewVideoChoice = (language, collection) => {
  if (language) {
    localStorage.setItem(LAST_VIDEO_LANGUAGE_KEY, language);
  }
  if (collection && collection.trim()) {
    localStorage.setItem(LAST_VIDEO_COLLECTION_KEY, collection.trim());
  }
};

const NewEditPopup = ({ mode, videoData, onSave, onClose }) => {
  // Función para generar cover dinámico
  const generateCoverName = (collection) => {
    if (!collection.trim()) return '';
    const randomNum = Math.floor(10000 + Math.random() * 90000);
    const cleanCollection = collection.toLowerCase().replace(/\s+/g, '-');
    return `${cleanCollection}-${randomNum}`;
  };

  // Función para generar album dinámico
  const generateAlbumName = (coverName) => {
    if (!coverName.trim()) return '';
    return `${coverName}-a`;
  };

  // Estado inicial basado en modo y datos
  const getInitialFormData = () => {
    if (mode === 'edit' && videoData) {
      return {
        id: videoData.id,
        url: videoData.url || '',
        cover: videoData.cover || '',
        collection: videoData.collection || '',
        language: videoData.language || 'ES',
        description: videoData.description || '',
        tags: videoData.tags || '',
        music: videoData.music || false,
        album: videoData.album || ''
      };
    }
    
    return {
      id: null,
      url: '',
      cover: '',
      collection: localStorage.getItem(LAST_VIDEO_COLLECTION_KEY) || '',
      language: localStorage.getItem(LAST_VIDEO_LANGUAGE_KEY) || 'ES',
      description: '',
      tags: '',
      music: false,
      album: ''
    };
  };

  // Estados principales
  const [formData, setFormData] = useState(getInitialFormData());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [thumbnailReady, setThumbnailReady] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  
  // Estados para el componente de colecciones
  const [collections, setCollections] = useState([]);
  const [filteredCollections, setFilteredCollections] = useState([]);
  const [showCollectionsDropdown, setShowCollectionsDropdown] = useState(false);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [collectionInputFocused, setCollectionInputFocused] = useState(false);
  
  // Referencias
  const collectionInputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Resetear formulario cuando cambian los props
  useEffect(() => {
    const initialData = getInitialFormData();
    setFormData(initialData);
    setError(null);
    setSuccess(false);
    setThumbnailFailed(false);
    setThumbnailReady(false);
    setVideoTitle('');
    setShowCollectionsDropdown(false);
  }, [mode, videoData]);

  useEffect(() => {
    const videoId = getYouTubeVideoId(formData.url);
    if (!videoId) {
      setVideoTitle('');
      return undefined;
    }

    let cancelled = false;
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        setVideoTitle(typeof data?.title === 'string' ? data.title.trim() : '');
      })
      .catch(() => {
        if (!cancelled) setVideoTitle('');
      });

    return () => {
      cancelled = true;
    };
  }, [formData.url]);

  // Cargar colecciones al montar el componente
  useEffect(() => {
    fetchCollections();
  }, []);

  // Filtrar colecciones cuando cambia el input
  useEffect(() => {
    if (formData.collection.trim() === '') {
      setFilteredCollections(collections);
    } else {
      const searchTerm = formData.collection.toLowerCase();
      const filtered = collections.filter(collection => 
        collection.toLowerCase().includes(searchTerm)
      );
      setFilteredCollections(filtered);
    }
  }, [formData.collection, collections]);

  // Cerrar dropdown al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
          collectionInputRef.current && !collectionInputRef.current.contains(event.target)) {
        setShowCollectionsDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Función para obtener colecciones desde API o cache
  const fetchCollections = async () => {
    const CACHE_KEY = 'videokids_collections';
    const CACHE_DURATION = 60 * 60 * 1000; // 1 hora en milisegundos
    
    // Verificar cache primero
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const { data, timestamp } = JSON.parse(cached);
      const now = Date.now();
      
      // Usar cache si no ha expirado
      if (now - timestamp < CACHE_DURATION) {
        setCollections(data);
        setFilteredCollections(data);
        return;
      }
    }
    
    // Si no hay cache o expiró, hacer fetch
    setLoadingCollections(true);
    try {
      const response = await fetch('https://videokids.efficientfy.com/backend/get-collections.php');
      const result = await response.json();
      
      if (result.success) {
        setCollections(result.collections);
        setFilteredCollections(result.collections);
        
        // Guardar en cache
        localStorage.setItem(CACHE_KEY, JSON.stringify({
          data: result.collections,
          timestamp: Date.now()
        }));
      }
    } catch (err) {
      console.error('Error cargando colecciones:', err);
    } finally {
      setLoadingCollections(false);
    }
  };

  const handleUrlChange = (e) => {
    const value = e.target.value.trim();
    setThumbnailFailed(false);
    setThumbnailReady(false);
    const embedUrl = getYouTubeEmbedUrl(value);
    setFormData(prev => ({
      ...prev,
      url: embedUrl || value
    }));
  };

  // Manejar cambios en la colección
  const handleCollectionChange = (e) => {
    const value = e.target.value;
    
    const newFormData = {
      ...formData,
      collection: value
    };
    
    setFormData(newFormData);
    
    // Mostrar dropdown al escribir
    if (value.trim() && !showCollectionsDropdown) {
      setShowCollectionsDropdown(true);
    }
  };

  // Manejar focus en el input de colección
  const handleCollectionFocus = () => {
    setCollectionInputFocused(true);
    setShowCollectionsDropdown(true);
  };

  // Manejar blur en el input de colección
  const handleCollectionBlur = () => {
    setCollectionInputFocused(false);
    // Pequeño delay para permitir click en dropdown
    setTimeout(() => {
      if (!collectionInputFocused) {
        setShowCollectionsDropdown(false);
      }
    }, 200);
  };

  // Seleccionar una colección del dropdown
  const selectCollection = (collection) => {
    const newFormData = {
      ...formData,
      collection: collection
    };
    
    setFormData(newFormData);
    if (mode === 'new') {
      rememberNewVideoChoice(null, collection);
    }
    setShowCollectionsDropdown(false);
    
    // Enfocar el input para continuar
    if (collectionInputRef.current) {
      collectionInputRef.current.focus();
    }
  };

  // Manejar cambios en los otros campos
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    const newFormData = {
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    };
    
    if (name === 'music' && !checked) {
      newFormData.album = '';
    }

    if (mode === 'new' && name === 'language') {
      rememberNewVideoChoice(value, null);
    }
    
    setFormData(newFormData);
  };

  // Validación básica del formulario
  const validateForm = () => {
    if (!getYouTubeVideoId(formData.url)) {
      setError('Paste a valid YouTube link');
      return false;
    }
    if (!formData.collection.trim()) {
      setError('Collection is required');
      return false;
    }
    return true;
  };

  // Forzar refresco de colecciones
  const refreshCollections = () => {
    localStorage.removeItem('videokids_collections');
    fetchCollections();
  };

  // Enviar formulario
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (mode === 'new' && (!getYouTubeVideoId(formData.url) || !videoTitle || !thumbnailReady)) {
      return;
    }

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const apiUrl = mode === 'new' 
        ? 'https://videokids.efficientfy.com/backend/new-video.php'
        : 'https://videokids.efficientfy.com/backend/edit-video.php';

      const cover = formData.cover.trim() || generateCoverName(formData.collection);
      const dataToSend = {
        ...formData,
        url: getYouTubeEmbedUrl(formData.url),
        cover,
        album: formData.music ? (formData.album.trim() || generateAlbumName(cover)) : '',
        music: formData.music ? 1 : 0,
        title: videoTitle || null
      };

      console.log(`📤 Enviando datos a ${apiUrl}:`, dataToSend);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dataToSend)
      });

      const result = await response.json();

      if (result.success) {
        console.log('✅ Video guardado exitosamente:', result);
        if (mode === 'new') {
          rememberNewVideoChoice(formData.language, formData.collection);
        }
        setSuccess(true);
        
        // Actualizar cache de colecciones si es nueva colección
        const CACHE_KEY = 'videokids_collections';
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached && mode === 'new') {
          const { data, timestamp } = JSON.parse(cached);
          if (!data.includes(formData.collection)) {
            const updatedCollections = [...data, formData.collection].sort();
            localStorage.setItem(CACHE_KEY, JSON.stringify({
              data: updatedCollections,
              timestamp: timestamp
            }));
          }
        }
        
        setTimeout(() => {
          if (onSave) onSave();
        }, 1500);
      } else {
        setError(result.error || 'Could not save the video');
        console.error('❌ Error en respuesta:', result);
      }
    } catch (err) {
      setError('Connection error: ' + err.message);
      console.error('❌ Error en fetch:', err);
    } finally {
      setLoading(false);
    }
  };

  // Manejar cierre del popup
  const handleClose = () => {
    if (onClose) onClose();
  };

  // Manejar clic fuera del popup
  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  const videoId = getYouTubeVideoId(formData.url);
  const videoRecognized = Boolean(videoId && videoTitle && thumbnailReady);
  const showDetails = mode === 'edit' || videoRecognized;

  const markThumbnail = (event) => {
    const image = event.currentTarget;
    if (image.naturalWidth > 120) {
      setThumbnailReady(true);
      return;
    }
    const fallback = getYouTubeThumbnail(formData.url, 'hqdefault');
    if (fallback && image.dataset.fallback !== 'hq') {
      image.dataset.fallback = 'hq';
      image.src = fallback;
      return;
    }
    setThumbnailFailed(true);
    setThumbnailReady(false);
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[100] p-4"
      onClick={handleOverlayClick}
    >
      <div className="bg-gray-900 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header del popup */}
        <div className="sticky top-0 bg-gray-800 px-6 py-4 border-b border-gray-700 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-white">
              {mode === 'new' ? 'New video' : `Edit video ${formData.id}`}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-white text-2xl"
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-6">
          {/* Mensajes de estado */}
          {error && (
            <div className="mb-4 p-3 bg-red-900 bg-opacity-30 border border-red-700 rounded text-red-300">
              <i className="fa fa-exclamation-triangle mr-2"></i>
              {error}
            </div>
          )}
          
          {success && (
            <div className="mb-4 p-3 bg-green-900 bg-opacity-30 border border-green-700 rounded text-green-300">
              <i className="fa fa-check-circle mr-2"></i>
              Video saved. Closing...
            </div>
          )}

          {/* Campos del formulario */}
          <div className="grid grid-cols-1 gap-4">
            {/* Línea 1: URL del Video */}
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-1">
                Video URL <span className="text-red-500">*</span>
              </label>
              <input
                type="url"
                name="url"
                value={formData.url}
                onChange={handleUrlChange}
                placeholder="Paste the share link"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                required
              />
            </div>

            {videoId && !showDetails && (
              <img
                key={`preload-${videoId}`}
                src={getYouTubeThumbnail(formData.url)}
                alt=""
                className="absolute w-px h-px opacity-0 pointer-events-none"
                onLoad={markThumbnail}
                onError={markThumbnail}
              />
            )}

            {showDetails && (
            <>
            <div className="flex items-center">
              <input
                type="checkbox"
                id="music"
                name="music"
                checked={formData.music}
                onChange={handleInputChange}
                className="w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500"
              />
              <label htmlFor="music" className="ml-2 text-gray-300">
                Music
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              <div className="relative md:col-span-2 min-w-0 flex flex-col" ref={dropdownRef}>
                {videoTitle && (
                  <p className="text-white text-sm font-medium truncate" title={videoTitle}>
                    {videoTitle}
                  </p>
                )}
                <div className="mt-auto pt-4">
                <label className="block text-gray-300 text-sm font-medium mb-1">
                  Collection <span className="text-red-500">*</span>
                  <button
                    type="button"
                    onClick={refreshCollections}
                    className="ml-2 text-xs text-gray-400 hover:text-blue-400"
                    title="Refresh collections"
                  >
                    <i className="fa fa-refresh"></i>
                  </button>
                </label>
                
                <div className="relative">
                  <input
                    ref={collectionInputRef}
                    type="text"
                    name="collection"
                    value={formData.collection}
                    onChange={handleCollectionChange}
                    onFocus={handleCollectionFocus}
                    onBlur={handleCollectionBlur}
                    placeholder="Type or select a collection"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500 pr-10"
                    required
                  />
                  
                  {/* Icono dropdown */}
                  <button
                    type="button"
                    onClick={() => setShowCollectionsDropdown(!showCollectionsDropdown)}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
                  >
                    <i className={`fa fa-chevron-${showCollectionsDropdown ? 'up' : 'down'}`}></i>
                  </button>
                </div>
                
                {/* Dropdown de colecciones */}
                {showCollectionsDropdown && (
                  <div className="absolute z-20 w-full mt-1 bg-gray-800 border border-gray-700 rounded-md shadow-lg max-h-60 overflow-auto">
                    {loadingCollections ? (
                      <div className="p-3 text-center text-gray-400">
                        <i className="fa fa-spinner fa-spin mr-2"></i>
                        Loading collections...
                      </div>
                    ) : filteredCollections.length === 0 ? (
                      <div className="p-3 text-gray-400 text-center">
                        No collections available
                      </div>
                    ) : (
                      <>
                        {filteredCollections.map((collection, index) => (
                          <div
                            key={`${collection}-${index}`}
                            onClick={() => selectCollection(collection)}
                            className="px-3 py-2 hover:bg-gray-700 cursor-pointer text-white border-b border-gray-700 last:border-b-0"
                          >
                            {collection}
                          </div>
                        ))}
                      </>
                    )}
                    
                    {/* Opción para crear nueva colección si no existe */}
                    {formData.collection.trim() && 
                     !collections.includes(formData.collection) && 
                     !filteredCollections.includes(formData.collection) && (
                      <div
                        onClick={() => selectCollection(formData.collection)}
                        className="px-3 py-2 hover:bg-gray-700 cursor-pointer text-green-400 border-t border-gray-700"
                      >
                        <i className="fa fa-plus mr-2"></i>
                        Create "{formData.collection}"
                      </div>
                    )}
                  </div>
                )}
                </div>
              </div>

              <div>
                {getYouTubeThumbnail(formData.url) && !thumbnailFailed ? (
                  <img
                    key={videoId}
                    src={getYouTubeThumbnail(formData.url)}
                    alt=""
                    className="w-full aspect-video object-cover rounded border border-gray-700"
                    onLoad={markThumbnail}
                    onError={markThumbnail}
                  />
                ) : (
                  <div className="w-full aspect-video bg-gray-800 border border-gray-700 rounded" />
                )}
              </div>
            </div>

            {/* Línea 4: Idioma y Descripción */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Idioma */}
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-1">
                  Language
                </label>
                <select
                  name="language"
                  value={formData.language}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="ES">Spanish (Es)</option>
                  <option value="EN">English (En)</option>
                </select>
              </div>

              {/* Descripción */}
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-1">
                  Description
                </label>
                <input
                  type="text"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Short description"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Línea 5: Tags */}
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-1">
                Tags
              </label>
              <input
                type="text"
                name="tags"
                value={formData.tags}
                onChange={handleInputChange}
                placeholder="tag1, tag2, tag3"
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            </>
            )}
          </div>

          {/* Botones de acción */}
          <div className="mt-8 pt-4 border-t border-gray-800 flex justify-end space-x-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || (mode === 'new' && !videoRecognized)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <i className="fa fa-spinner fa-spin"></i>
                  Saving...
                </>
              ) : (
                <>
                  <i className="fa fa-save"></i>
                  {mode === 'new' ? 'Add video' : 'Save changes'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NewEditPopup;