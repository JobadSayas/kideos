import { useState, useEffect, useCallback } from 'react';
import VideoPlayer from './components/VideoPlayer';
import Catalog from './components/Catalog';
import NewEditPopup from './components/NewEditPopup';
import SettingsPopup from './components/SettingsPopup';
import PasswordPopup from './components/PasswordPopup';
import { pickNextVideo } from './nextVideo';

function App() {
  const version = 'v5.7';
  const [currentView, setCurrentView] = useState('catalog');
  const [currentVideo, setCurrentVideo] = useState({ url: null, cover: null, id: null, collection: null, autoPlay: false });
  const [catalogVideos, setCatalogVideos] = useState([]);
  const [playedIds, setPlayedIds] = useState([]);
  const [timeLeft, setTimeLeft] = useState(45 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [userType, setUserType] = useState('');
  
  const [filterMode, setFilterMode] = useState(() => localStorage.getItem('filterMode') || 'v');
  const [languageMode, setLanguageMode] = useState(() => localStorage.getItem('languageMode') || 't');
  const [debugMode, setDebugMode] = useState(() => localStorage.getItem('debugMode') === 'true');
  const [autoplay, setAutoplay] = useState(() => localStorage.getItem('autoplay') === 'true');
  const [breakEnabled, setBreakEnabled] = useState(() => localStorage.getItem('breakEnabled') === 'true');
  const [autoplayAfterBreak, setAutoplayAfterBreak] = useState(() => localStorage.getItem('autoplayAfterBreak') === 'true');
  const [breakEveryMinutes, setBreakEveryMinutes] = useState(() => {
    const saved = parseInt(localStorage.getItem('breakEveryMinutes'), 10);
    return Number.isFinite(saved) && saved > 0 ? saved : 10;
  });
  const [breakDurationSeconds, setBreakDurationSeconds] = useState(() => {
    const saved = parseInt(localStorage.getItem('breakDurationSeconds'), 10);
    return Number.isFinite(saved) && saved > 0 ? saved : 60;
  });
  
  const [showVideoPopup, setShowVideoPopup] = useState(false);
  const [videoPopupMode, setVideoPopupMode] = useState('new');
  const [videoPopupData, setVideoPopupData] = useState(null);
  
  const [showPasswordPopup, setShowPasswordPopup] = useState(false);
  const [showSettingsPopup, setShowSettingsPopup] = useState(false);

  const checkForNewDayReset = () => {
    const savedTimeLimit = localStorage.getItem('timeLimit');
    const lastResetDate = localStorage.getItem('lastResetDate');
    const savedTimeLeft = localStorage.getItem('timeLeft');
    const savedUserType = localStorage.getItem('userType');
    
    const today = new Date().toDateString();
    
    if (lastResetDate !== today) {
      const newTimeLimit = savedTimeLimit ? parseInt(savedTimeLimit) * 60 : 30 * 60;
      setTimeLeft(newTimeLimit);
      localStorage.setItem('lastResetDate', today);
      localStorage.setItem('timeLeft', newTimeLimit.toString());
    } else if (savedTimeLeft) {
      setTimeLeft(parseInt(savedTimeLeft));
    }

    if (savedUserType) {
      setUserType(savedUserType);
    }
  };

  useEffect(() => {
    checkForNewDayReset();
    const interval = setInterval(checkForNewDayReset, 3600000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkForNewDayReset();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    let interval;
    if (isTimerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(prev => {
          const newTime = prev - 1;
          localStorage.setItem('timeLeft', newTime.toString());
          return newTime;
        });
      }, 1000);
    } else if (timeLeft <= 0) {
      setIsTimerRunning(false);
      localStorage.setItem('timeLeft', '0');
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timeLeft]);

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'filterMode') {
        const newValue = localStorage.getItem('filterMode') || 'v';
        if (newValue !== filterMode) {
          setFilterMode(newValue);
        }
      } else if (e.key === 'languageMode') {
        const newValue = localStorage.getItem('languageMode') || 't';
        if (newValue !== languageMode) {
          setLanguageMode(newValue);
        }
      } else if (e.key === 'debugMode') {
        const newValue = localStorage.getItem('debugMode') === 'true';
        if (newValue !== debugMode) {
          setDebugMode(newValue);
        }
      } else if (e.key === 'autoplay') {
        const newValue = localStorage.getItem('autoplay') === 'true';
        if (newValue !== autoplay) {
          setAutoplay(newValue);
        }
      } else if (e.key === 'breakEnabled' || e.key === 'breakEveryMinutes' || e.key === 'breakDurationSeconds' || e.key === 'autoplayAfterBreak') {
        handleCustomStorageChange();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    
    const handleCustomStorageChange = () => {
      const newFilterMode = localStorage.getItem('filterMode') || 'v';
      const newLanguageMode = localStorage.getItem('languageMode') || 't';
      const newDebugMode = localStorage.getItem('debugMode') === 'true';
      const newAutoplay = localStorage.getItem('autoplay') === 'true';
      const newBreakEnabled = localStorage.getItem('breakEnabled') === 'true';
      const newAutoplayAfterBreak = localStorage.getItem('autoplayAfterBreak') === 'true';
      const newBreakEvery = parseInt(localStorage.getItem('breakEveryMinutes'), 10);
      const newBreakDuration = parseInt(localStorage.getItem('breakDurationSeconds'), 10);
      
      if (newFilterMode !== filterMode) setFilterMode(newFilterMode);
      if (newLanguageMode !== languageMode) setLanguageMode(newLanguageMode);
      if (newDebugMode !== debugMode) setDebugMode(newDebugMode);
      if (newAutoplay !== autoplay) setAutoplay(newAutoplay);
      if (newBreakEnabled !== breakEnabled) setBreakEnabled(newBreakEnabled);
      if (newAutoplayAfterBreak !== autoplayAfterBreak) setAutoplayAfterBreak(newAutoplayAfterBreak);
      if (Number.isFinite(newBreakEvery) && newBreakEvery > 0 && newBreakEvery !== breakEveryMinutes) {
        setBreakEveryMinutes(newBreakEvery);
      }
      if (Number.isFinite(newBreakDuration) && newBreakDuration > 0 && newBreakDuration !== breakDurationSeconds) {
        setBreakDurationSeconds(newBreakDuration);
      }
    };
    
    window.addEventListener('localStorageChange', handleCustomStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('localStorageChange', handleCustomStorageChange);
    };
  }, [filterMode, languageMode, debugMode, autoplay, breakEnabled, autoplayAfterBreak, breakEveryMinutes, breakDurationSeconds]);

  const handleVideosLoaded = useCallback((videos) => {
    setCatalogVideos(videos);
  }, []);

  const handleVideoSelect = (video) => {
    if (timeLeft > 0 && video) {
      setPlayedIds(video.id != null ? [video.id] : []);
      setCurrentVideo({
        url: video.url,
        cover: video.cover,
        id: video.id,
        collection: video.collection,
        autoPlay: true
      });
      setCurrentView('player');
    }
  };

  const playNext = useCallback(() => {
    if (timeLeft <= 0) return;

    const result = pickNextVideo(currentVideo, catalogVideos, playedIds);
    if (!result) return;

    setPlayedIds((previous) => {
      if (result.exhausted) return [result.video.id];
      const nextIds = new Set(previous);
      if (currentVideo.id != null) nextIds.add(currentVideo.id);
      nextIds.add(result.video.id);
      return [...nextIds];
    });
    setCurrentVideo({
      url: result.video.url,
      cover: result.video.cover,
      id: result.video.id,
      collection: result.video.collection,
      autoPlay: true
    });
  }, [timeLeft, currentVideo, catalogVideos, playedIds]);

  const handleBackToCatalog = () => {
    setCurrentView('catalog');
    setIsTimerRunning(false);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const notifyCatalogUpdate = () => {
    console.log('📢 App.js: Disparando evento localStorageChange');
    window.dispatchEvent(new CustomEvent('localStorageChange', {
      detail: {
        timestamp: Date.now(),
        source: 'config'
      }
    }));
  };

  const openNewVideoPopup = () => {
    console.log('🎬 Abriendo popup para nuevo video');
    setVideoPopupMode('new');
    setVideoPopupData(null);
    setShowVideoPopup(true);
  };

  const openEditVideoPopup = (videoData) => {
    console.log('✏️ Abriendo popup para editar video:', videoData?.id);
    setVideoPopupMode('edit');
    setVideoPopupData(videoData);
    setShowVideoPopup(true);
  };

  const closeVideoPopup = () => {
    console.log('❌ Cerrando popup de video');
    setShowVideoPopup(false);
    setVideoPopupData(null);
  };

  const handleVideoSaved = () => {
    console.log('✅ Video guardado exitosamente');
    notifyCatalogUpdate();
    closeVideoPopup();
  };

  const handleSettingsChange = (settings) => {
    console.log('⚙️ Configuración actualizada:', settings);
    setFilterMode(settings.filterMode);
    setLanguageMode(settings.languageMode);
    setDebugMode(settings.debugMode);
    setAutoplay(!!settings.autoplay);
    setBreakEnabled(!!settings.breakEnabled);
    setAutoplayAfterBreak(!!settings.autoplayAfterBreak);
    if (settings.breakEveryMinutes > 0) setBreakEveryMinutes(settings.breakEveryMinutes);
    if (settings.breakDurationSeconds > 0) setBreakDurationSeconds(settings.breakDurationSeconds);
    
    // Actualizar tiempo si viene en settings
    if (settings.timeMinutes && settings.timeMinutes > 0) {
      const newTimeInSeconds = settings.timeMinutes * 60;
      setTimeLeft(newTimeInSeconds);
      // El localStorage ya lo guarda SettingsPopup
    }
  };

  const handleOpenSettings = () => {
    if (debugMode) {
      setShowSettingsPopup(true);
      return;
    }
    setShowPasswordPopup(true);
  };

  const handlePasswordSuccess = () => {
    setShowPasswordPopup(false);
    setShowSettingsPopup(true);
  };

  const timerColor = timeLeft <= 5 * 60 ? 'text-red-500' : 'text-white';

  const getFilterColor = (mode) => {
    switch (mode) {
      case 'v': return 'bg-blue-500 text-white';
      case 'm': return 'bg-orange-500 text-white';
      case 'r': return 'bg-purple-500 text-white';
      default: return 'bg-blue-500 text-white';
    }
  };

  const getFilterText = (mode) => {
    switch (mode) {
      case 'v': return 'VIDEOS';
      case 'm': return 'MÚSICA';
      case 'r': return 'RADIO';
      default: return 'VIDEOS';
    }
  };

  const getLanguageColor = (mode) => {
    switch (mode) {
      case 'es': return 'bg-green-500 text-white';
      case 'en': return 'bg-red-500 text-white';
      case 't': return 'bg-gray-500 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  const getLanguageText = (mode) => {
    switch (mode) {
      case 'es': return 'ES';
      case 'en': return 'EN';
      case 't': return 'TODOS';
      default: return 'TODOS';
    }
  };

  const getDebugColor = () => {
    return debugMode ? 'bg-yellow-500 text-black' : '';
  };

  return (
    <div className="w-full h-full bg-black relative">
      {/* Botón de configuración (engranaje visible) */}
      <button 
        onClick={handleOpenSettings}
        className="absolute top-[10px] left-[10px] bg-black bg-opacity-70 hover:bg-opacity-100 text-white z-[60] w-[40px] h-[40px] rounded-full flex items-center justify-center transition-all"
      >
        <i className="fa-solid fa-gear text-xl"></i>
      </button>

      <div className={`absolute top-[10px] left-1/2 transform -translate-x-1/2 ${timerColor} text-lg font-bold bg-black bg-opacity-70 px-4 py-1 rounded-full z-50 flex items-center gap-2`}>
        <i className="fa-solid fa-clock"></i>
        <span>{formatTime(timeLeft)}</span>
        <span className={`${getLanguageColor(languageMode)} px-2 py-1 rounded text-xs font-bold`}>
          {getLanguageText(languageMode)}
        </span>
        <span className={`${getFilterColor(filterMode)} px-2 py-1 rounded text-xs font-bold`}>
          {getFilterText(filterMode)}
        </span>
        {debugMode && (
          <span className={`${getDebugColor()} px-2 py-1 rounded text-xs font-bold animate-pulse`}>
            DEBUG
          </span>
        )}
        {autoplay && <i className="fa-solid fa-rotate" title="Autoplay"></i>}
        {breakEnabled && <i className="fa-solid fa-pause" title="Break"></i>}
      </div>

      <div className={`absolute top-[10px] text-white text-sm ${currentView === 'player' ? 'right-[100px]' : 'right-[30px]'}`}>
        {version}
      </div>

      {currentView === 'catalog' ? (
        <Catalog 
          onVideoSelect={handleVideoSelect} 
          userType={userType}
          onEditVideo={openEditVideoPopup}
          onVideosLoaded={handleVideosLoaded}
          recentCollection={currentVideo.collection}
        />
      ) : (
        <VideoPlayer 
          url={currentVideo.url}
          videoCover={currentVideo.cover}
          autoPlay={currentVideo.autoPlay}
          autoplayEnabled={autoplay}
          breakEnabled={breakEnabled}
          autoplayAfterBreak={autoplayAfterBreak}
          breakEveryMinutes={breakEveryMinutes}
          breakDurationSeconds={breakDurationSeconds}
          onNext={playNext}
          onBack={handleBackToCatalog}
          timeLeft={timeLeft}
          setIsTimerRunning={setIsTimerRunning}
          filterMode={filterMode}
        />
      )}

      {debugMode && currentView === 'catalog' && (
        <button
          onClick={openNewVideoPopup}
          className="fixed bottom-6 right-6 z-[60] px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-2 shadow-lg"
        >
          <i className="fa fa-plus"></i>
          Add Video
        </button>
      )}

      {showVideoPopup && (
        <NewEditPopup
          mode={videoPopupMode}
          videoData={videoPopupData}
          onSave={handleVideoSaved}
          onClose={closeVideoPopup}
        />
      )}

      <PasswordPopup
        isOpen={showPasswordPopup}
        onSuccess={handlePasswordSuccess}
        onClose={() => setShowPasswordPopup(false)}
      />

      <SettingsPopup
        isOpen={showSettingsPopup}
        onClose={() => setShowSettingsPopup(false)}
        onSettingsChange={handleSettingsChange}
        onOpenNewVideo={openNewVideoPopup}
      />
    </div>
  );
}

export default App;