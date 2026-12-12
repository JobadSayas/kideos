// components/SettingsPopup.js
import { useState, useEffect } from 'react';

const SettingsPopup = ({ isOpen, onClose, onSettingsChange, onOpenNewVideo }) => {
  // Estados de configuración
  const [timeMinutes, setTimeMinutes] = useState(() => {
    const savedTimeLimit = localStorage.getItem('timeLimit');
    return savedTimeLimit ? parseInt(savedTimeLimit) : 30;
  });
  const [languageMode, setLanguageMode] = useState(() => localStorage.getItem('languageMode') || 't');
  const [filterMode, setFilterMode] = useState(() => localStorage.getItem('filterMode') || 'v');
  const [debugMode, setDebugMode] = useState(() => localStorage.getItem('debugMode') === 'true');
  const [autoplay, setAutoplay] = useState(() => localStorage.getItem('autoplay') === 'true');
  const [liveMode, setLiveMode] = useState(() => localStorage.getItem('liveMode') === 'true');
  const [breakEnabled, setBreakEnabled] = useState(() => localStorage.getItem('breakEnabled') === 'true');
  const [pauseAfterBreak, setPauseAfterBreak] = useState(() => {
    const saved = localStorage.getItem('pauseAfterBreak');
    if (saved === 'true' || saved === 'false') return saved === 'true';
    return localStorage.getItem('autoplayAfterBreak') !== 'true';
  });
  const [breakEveryMinutes, setBreakEveryMinutes] = useState(() => {
    const saved = parseInt(localStorage.getItem('breakEveryMinutes'), 10);
    return Number.isFinite(saved) && saved > 0 ? saved : 10;
  });
  const [breakDurationSeconds, setBreakDurationSeconds] = useState(() => {
    const saved = parseInt(localStorage.getItem('breakDurationSeconds'), 10);
    return Number.isFinite(saved) && saved > 0 ? saved : 60;
  });
  const [selectedCollections, setSelectedCollections] = useState([]);
  const [tagsInclude, setTagsInclude] = useState('');
  const [tagsExclude, setTagsExclude] = useState('');
  const [minDuration, setMinDuration] = useState(() => localStorage.getItem('minDuration') || '');
  const [maxDuration, setMaxDuration] = useState(() => localStorage.getItem('maxDuration') || '');
  
  // Estado para colecciones disponibles
  const [availableCollections, setAvailableCollections] = useState([]);
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);

  // Cargar colecciones disponibles
  useEffect(() => {
    if (isOpen) {
      fetchCollections();
    }
  }, [isOpen]);

  // Cargar filtros guardados
  useEffect(() => {
    if (isOpen) {
      const savedCollections = localStorage.getItem('selectedCollections');
      const savedTagsInclude = localStorage.getItem('tagsInclude');
      const savedTagsExclude = localStorage.getItem('tagsExclude');
      
      if (savedCollections) setSelectedCollections(JSON.parse(savedCollections));
      if (savedTagsInclude) setTagsInclude(savedTagsInclude);
      if (savedTagsExclude) setTagsExclude(savedTagsExclude);
      setMinDuration(localStorage.getItem('minDuration') || '');
      setMaxDuration(localStorage.getItem('maxDuration') || '');
      setAutoplay(localStorage.getItem('autoplay') === 'true');
      setLiveMode(localStorage.getItem('liveMode') === 'true');
      setBreakEnabled(localStorage.getItem('breakEnabled') === 'true');
      const savedPause = localStorage.getItem('pauseAfterBreak');
      setPauseAfterBreak(savedPause === 'true' || savedPause === 'false'
        ? savedPause === 'true'
        : localStorage.getItem('autoplayAfterBreak') !== 'true');
      const savedBreakEvery = parseInt(localStorage.getItem('breakEveryMinutes'), 10);
      const savedBreakDuration = parseInt(localStorage.getItem('breakDurationSeconds'), 10);
      if (Number.isFinite(savedBreakEvery) && savedBreakEvery > 0) setBreakEveryMinutes(savedBreakEvery);
      if (Number.isFinite(savedBreakDuration) && savedBreakDuration > 0) setBreakDurationSeconds(savedBreakDuration);
    }
  }, [isOpen]);

  const fetchCollections = async () => {
    setLoadingCollections(true);
    try {
      const response = await fetch('https://videokids.efficientfy.com/backend/get-collections.php');
      const result = await response.json();
      if (result.success) {
        setAvailableCollections(result.collections);
      }
    } catch (err) {
      console.error('Error cargando colecciones:', err);
    } finally {
      setLoadingCollections(false);
    }
  };

  const handleSaveSettings = async () => {
    const minutes = timeMinutes > 0 ? timeMinutes : 0;
    const everyMinutes = breakEveryMinutes > 0 ? breakEveryMinutes : 10;
    const durationSeconds = breakDurationSeconds > 0 ? breakDurationSeconds : 60;
    const cleanDuration = (value) => {
      const trimmed = String(value ?? '').trim();
      if (trimmed === '' || !Number.isFinite(Number(trimmed)) || Number(trimmed) < 0) return '';
      return trimmed;
    };
    const minDurationValue = cleanDuration(minDuration);
    const maxDurationValue = cleanDuration(maxDuration);
    const payload = {
      timeMinutes: minutes,
      languageMode,
      filterMode,
      debugMode,
      autoplay,
      liveMode,
      breakEnabled,
      pauseAfterBreak,
      autoplayAfterBreak: !pauseAfterBreak,
      breakEveryMinutes: everyMinutes,
      breakDurationSeconds: durationSeconds,
      selectedCollections,
      tagsInclude,
      tagsExclude,
      minDuration: minDurationValue,
      maxDuration: maxDurationValue
    };

    if (minutes > 0) {
      const timeInSeconds = minutes * 60;
      localStorage.setItem('timeLimit', minutes.toString());
      localStorage.setItem('timeLeft', timeInSeconds.toString());
      localStorage.setItem('lastResetDate', new Date().toDateString());
    }

    localStorage.setItem('languageMode', languageMode);
    localStorage.setItem('filterMode', filterMode);
    localStorage.setItem('debugMode', debugMode.toString());
    localStorage.setItem('autoplay', autoplay.toString());
    localStorage.setItem('liveMode', liveMode.toString());
    localStorage.setItem('breakEnabled', breakEnabled.toString());
    localStorage.setItem('pauseAfterBreak', pauseAfterBreak.toString());
    localStorage.setItem('autoplayAfterBreak', (!pauseAfterBreak).toString());
    localStorage.setItem('breakEveryMinutes', String(everyMinutes));
    localStorage.setItem('breakDurationSeconds', String(durationSeconds));
    localStorage.setItem('selectedCollections', JSON.stringify(selectedCollections));
    localStorage.setItem('tagsInclude', tagsInclude);
    localStorage.setItem('tagsExclude', tagsExclude);
    localStorage.setItem('minDuration', minDurationValue);
    localStorage.setItem('maxDuration', maxDurationValue);

    if (onSettingsChange) onSettingsChange(payload);
    window.dispatchEvent(new CustomEvent('localStorageChange'));

    setSaving(true);
    setSaveError(null);
    try {
      const response = await fetch('https://videokids.efficientfy.com/backend/save-settings.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!result.success) {
        setSaveError(result.error || 'No se pudo guardar en el servidor');
        return;
      }
      if (result.updatedAt) {
        localStorage.setItem('settingsUpdatedAt', String(result.updatedAt));
      }
      if (minutes > 0) {
        localStorage.setItem('timeLimit', String(minutes));
        localStorage.setItem('timeLeft', String(minutes * 60));
      }
      if (onSettingsChange) onSettingsChange(payload);
      onClose();
    } catch (err) {
      setSaveError('Error de conexión: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCollectionToggle = (collection) => {
    setSelectedCollections(prev => {
      if (prev.includes(collection)) {
        return prev.filter(c => c !== collection);
      } else {
        return [...prev, collection];
      }
    });
  };

  const handleSelectAllCollections = () => {
    if (selectedCollections.length === availableCollections.length) {
      setSelectedCollections([]);
    } else {
      setSelectedCollections([...availableCollections]);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[100] p-4">
      <div className="bg-gray-900 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        
        {/* Header - z-index fix */}
        <div className="sticky top-0 z-10 bg-gray-800 px-6 py-4 border-b border-gray-700 rounded-t-lg flex justify-between items-center">
          <h2 className="text-xl font-bold text-white">
            <i className="fa fa-cog mr-2"></i>
            Settings
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-2xl leading-none"
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="space-y-5">
            {/* Row 1: Time, Language & Mode */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Time (minutes)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={timeMinutes}
                  onChange={(e) => setTimeMinutes(parseInt(e.target.value) || 0)}
                  min="1"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Language
                </label>
                <select
                  value={languageMode}
                  onChange={(e) => setLanguageMode(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="es">Spanish</option>
                  <option value="en">English</option>
                  <option value="t">All</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Mode
                </label>
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="v">Videos</option>
                  <option value="m">Music</option>
                  <option value="r">Radio</option>
                </select>
              </div>
            </div>

            {/* Row 2: Collections */}
            <div>
              <label className="block text-gray-300 text-sm font-medium mb-2">
                Collections
              </label>
              <div className="bg-gray-800 border border-gray-700 rounded-lg p-2 max-h-40 overflow-y-auto">
                <label className="flex items-center p-2 hover:bg-gray-700 rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedCollections.length === availableCollections.length && availableCollections.length > 0}
                    onChange={handleSelectAllCollections}
                    className="mr-2"
                  />
                  <span className="text-white text-sm">Select All</span>
                </label>
                {loadingCollections ? (
                  <div className="text-gray-400 text-sm p-2">Loading...</div>
                ) : (
                  availableCollections.map(collection => (
                    <label key={collection} className="flex items-center p-2 hover:bg-gray-700 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCollections.includes(collection)}
                        onChange={() => handleCollectionToggle(collection)}
                        className="mr-2"
                      />
                      <span className="text-white text-sm">{collection}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* Row 3: Show Tags & Exclude Tags */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Show Tags
                </label>
                <input
                  type="text"
                  value={tagsInclude}
                  onChange={(e) => setTagsInclude(e.target.value)}
                  placeholder="tag1, tag2, tag3"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Exclude Tags
                </label>
                <input
                  type="text"
                  value={tagsExclude}
                  onChange={(e) => setTagsExclude(e.target.value)}
                  placeholder="tag1, tag2, tag3"
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Min duration
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={minDuration}
                  onChange={(e) => setMinDuration(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-gray-300 text-sm font-medium mb-2">
                  Max duration
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={maxDuration}
                  onChange={(e) => setMaxDuration(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-6 pt-2">
                <div className="flex items-center gap-3">
                  <label className="text-gray-300 text-sm font-medium">
                    Debug
                  </label>
                  <button
                    type="button"
                    onClick={() => setDebugMode(!debugMode)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      debugMode ? 'bg-yellow-500' : 'bg-gray-600'
                    }`}
                    aria-pressed={debugMode}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        debugMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-gray-300 text-sm font-medium flex items-center gap-2">
                    <i className="fa-solid fa-rotate"></i>
                    Autoplay
                  </label>
                  <button
                    type="button"
                    onClick={() => setAutoplay(!autoplay)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      autoplay ? 'bg-blue-500' : 'bg-gray-600'
                    }`}
                    aria-pressed={autoplay}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        autoplay ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-gray-300 text-sm font-medium flex items-center gap-2">
                    <i className="fa-brands fa-chromecast"></i>
                    Live mode
                  </label>
                  <button
                    type="button"
                    onClick={() => setLiveMode(!liveMode)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      liveMode ? 'bg-blue-500' : 'bg-gray-600'
                    }`}
                    aria-pressed={liveMode}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        liveMode ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
            </div>

            <div className="flex items-center gap-6">
                <div className="flex items-center gap-3">
                  <label className="text-gray-300 text-sm font-medium flex items-center gap-2">
                    <i className="fa-solid fa-scissors"></i>
                    Break
                  </label>
                  <button
                    type="button"
                    onClick={() => setBreakEnabled(!breakEnabled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      breakEnabled ? 'bg-blue-500' : 'bg-gray-600'
                    }`}
                    aria-pressed={breakEnabled}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        breakEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-gray-300 text-sm font-medium flex items-center gap-2">
                    <i className="fa-solid fa-pause"></i>
                    Pause after break
                  </label>
                  <button
                    type="button"
                    onClick={() => setPauseAfterBreak(!pauseAfterBreak)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      pauseAfterBreak ? 'bg-blue-500' : 'bg-gray-600'
                    }`}
                    aria-pressed={pauseAfterBreak}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        pauseAfterBreak ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
            </div>

            {breakEnabled && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Break every (minutes)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={breakEveryMinutes}
                    onChange={(e) => setBreakEveryMinutes(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 text-sm font-medium mb-2">
                    Break length (seconds)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={breakDurationSeconds}
                    onChange={(e) => setBreakDurationSeconds(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {saveError && (
              <div className="p-3 bg-red-900 bg-opacity-30 border border-red-700 rounded text-red-300 text-sm">
                {saveError}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-gray-700">
              <button
                type="button"
                onClick={() => {
                  if (onOpenNewVideo) onOpenNewVideo();
                  onClose();
                }}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <i className="fa fa-plus"></i>
                Add Video
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={onClose}
                  className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveSettings}
                  disabled={saving}
                  className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPopup;