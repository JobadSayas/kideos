import { useState, useEffect, useCallback, useRef } from 'react';
import VideoPlayer from './components/VideoPlayer';
import Catalog from './components/Catalog';
import NewEditPopup from './components/NewEditPopup';
import SettingsPopup from './components/SettingsPopup';
import PasswordPopup from './components/PasswordPopup';
import ParentChooser from './components/ParentChooser';
import SidePanel from './components/SidePanel';
import ControlScreen from './components/ControlScreen';
import { pickLiveVideo, pickNextVideo } from './nextVideo';

const toCurrentVideo = (video, autoPlay) => {
  const minutes = Number(video?.duration_minutes);
  return {
    url: video.url,
    cover: video.cover,
    id: video.id,
    collection: video.collection,
    durationMinutes: Number.isFinite(minutes) && minutes > 0 ? minutes : null,
    autoPlay
  };
};

function App() {
  const version = 'v6.9';
  const [currentView, setCurrentView] = useState('catalog');
  const [currentVideo, setCurrentVideo] = useState({ url: null, cover: null, id: null, collection: null, durationMinutes: null, autoPlay: false });
  const [playerControlsVisible, setPlayerControlsVisible] = useState(false);
  const [catalogVideos, setCatalogVideos] = useState([]);
  const [playedIds, setPlayedIds] = useState([]);
  const [timeLeft, setTimeLeft] = useState(45 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [userType, setUserType] = useState('');
  
  const [filterMode, setFilterMode] = useState(() => localStorage.getItem('filterMode') || 'v');
  const [languageMode, setLanguageMode] = useState(() => localStorage.getItem('languageMode') || 't');
  const [debugMode, setDebugMode] = useState(() => localStorage.getItem('debugMode') === 'true');
  const [autoplay, setAutoplay] = useState(() => localStorage.getItem('autoplay') === 'true');
  const [liveMode, setLiveMode] = useState(() => localStorage.getItem('liveMode') === 'true');
  const [breakEnabled, setBreakEnabled] = useState(() => localStorage.getItem('breakEnabled') === 'true');
  const [pauseAfterBreak, setPauseAfterBreak] = useState(() => {
    const saved = localStorage.getItem('pauseAfterBreak');
    if (saved === 'true' || saved === 'false') return saved === 'true';
    return localStorage.getItem('autoplayAfterBreak') !== 'true';
  });
  const [filtersKey, setFiltersKey] = useState(0);
  const liveSessionRef = useRef(false);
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
  const [showParentMenu, setShowParentMenu] = useState(false);
  const [parentScreen, setParentScreen] = useState(null);
  const [sideOpen, setSideOpen] = useState(false);
  const [forceBreak, setForceBreak] = useState(false);
  const playbackSampleRef = useRef({ positionSeconds: 0, isPlaying: false, inBreak: false });
  const timeLeftRef = useRef(timeLeft);
  const currentVideoRef = useRef(currentVideo);
  const currentViewRef = useRef(currentView);
  const parentScreenRef = useRef(parentScreen);
  timeLeftRef.current = timeLeft;
  currentVideoRef.current = currentVideo;
  currentViewRef.current = currentView;
  parentScreenRef.current = parentScreen;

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
      } else if (e.key === 'breakEnabled' || e.key === 'breakEveryMinutes' || e.key === 'breakDurationSeconds' || e.key === 'pauseAfterBreak' || e.key === 'liveMode') {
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
      const newPauseAfterBreak = localStorage.getItem('pauseAfterBreak') !== 'false';
      const newLiveMode = localStorage.getItem('liveMode') === 'true';
      const newBreakEvery = parseInt(localStorage.getItem('breakEveryMinutes'), 10);
      const newBreakDuration = parseInt(localStorage.getItem('breakDurationSeconds'), 10);
      
      if (newFilterMode !== filterMode) setFilterMode(newFilterMode);
      if (newLanguageMode !== languageMode) setLanguageMode(newLanguageMode);
      if (newDebugMode !== debugMode) setDebugMode(newDebugMode);
      if (newAutoplay !== autoplay) setAutoplay(newAutoplay);
      if (newBreakEnabled !== breakEnabled) setBreakEnabled(newBreakEnabled);
      if (newPauseAfterBreak !== pauseAfterBreak) setPauseAfterBreak(newPauseAfterBreak);
      if (newLiveMode !== liveMode) setLiveMode(newLiveMode);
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
  }, [filterMode, languageMode, debugMode, autoplay, liveMode, breakEnabled, pauseAfterBreak, breakEveryMinutes, breakDurationSeconds]);

  const handleVideosLoaded = useCallback((videos) => {
    setCatalogVideos(videos);
  }, []);

  const handleVideoSelect = (video) => {
    if (timeLeft > 0 && video) {
      setPlayedIds(video.id != null ? [video.id] : []);
      setCurrentVideo(toCurrentVideo(video, true));
      setPlayerControlsVisible(false);
      setCurrentView('player');
    }
  };

  const playNext = useCallback((options = {}) => {
    if (timeLeft <= 0) return;

    const liveVideo = liveMode ? pickLiveVideo(catalogVideos, currentVideo?.id) : null;
    const result = liveMode
      ? (liveVideo ? { video: liveVideo, exhausted: false } : null)
      : pickNextVideo(currentVideo, catalogVideos, playedIds);
    if (!result) return;

    setPlayedIds((previous) => {
      if (result.exhausted) return [result.video.id];
      const nextIds = new Set(previous);
      if (currentVideo.id != null) nextIds.add(currentVideo.id);
      nextIds.add(result.video.id);
      return [...nextIds];
    });
    setCurrentVideo(toCurrentVideo(result.video, options.autoPlay !== false));
    setPlayerControlsVisible(false);
  }, [timeLeft, currentVideo, catalogVideos, playedIds, liveMode]);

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

  const pullRemoteSettings = useCallback(async () => {
    try {
      const response = await fetch('https://videokids.efficientfy.com/backend/get-settings.php');
      const result = await response.json();
      if (!result.success || !result.settings) return;

      const settings = result.settings;
      const updatedAt = Number(settings.updatedAt);
      const appliedAt = Number(localStorage.getItem('settingsUpdatedAt') || 0);
      if (!updatedAt || updatedAt <= appliedAt) return;

      const timeMinutes = Number(settings.timeMinutes) > 0 ? Number(settings.timeMinutes) : 30;
      const timeLeftSeconds = Number(settings.timeLeftSeconds);
      const seconds = Number.isFinite(timeLeftSeconds) && timeLeftSeconds >= 0
        ? timeLeftSeconds
        : timeMinutes * 60;
      const everyMinutes = Number(settings.breakEveryMinutes) > 0 ? Number(settings.breakEveryMinutes) : 10;
      const durationSeconds = Number(settings.breakDurationSeconds) > 0 ? Number(settings.breakDurationSeconds) : 60;
      const collections = Array.isArray(settings.selectedCollections) ? settings.selectedCollections : [];

      localStorage.setItem('timeLimit', String(timeMinutes));
      localStorage.setItem('timeLeft', String(seconds));
      localStorage.setItem('lastResetDate', new Date().toDateString());
      localStorage.setItem('languageMode', settings.languageMode || 't');
      localStorage.setItem('filterMode', settings.filterMode || 'v');
      localStorage.setItem('debugMode', settings.debugMode ? 'true' : 'false');
      localStorage.setItem('autoplay', settings.autoplay ? 'true' : 'false');
      localStorage.setItem('liveMode', settings.liveMode ? 'true' : 'false');
      localStorage.setItem('breakEnabled', settings.breakEnabled ? 'true' : 'false');
      localStorage.setItem('pauseAfterBreak', settings.autoplayAfterBreak ? 'false' : 'true');
      localStorage.setItem('autoplayAfterBreak', settings.autoplayAfterBreak ? 'true' : 'false');
      localStorage.setItem('breakEveryMinutes', String(everyMinutes));
      localStorage.setItem('breakDurationSeconds', String(durationSeconds));
      localStorage.setItem('selectedCollections', JSON.stringify(collections));
      localStorage.setItem('tagsInclude', settings.tagsInclude || '');
      localStorage.setItem('tagsExclude', settings.tagsExclude || '');
      if (Object.prototype.hasOwnProperty.call(settings, 'minDuration')) {
        localStorage.setItem('minDuration', settings.minDuration == null || settings.minDuration === '' ? '' : String(settings.minDuration));
      }
      if (Object.prototype.hasOwnProperty.call(settings, 'maxDuration')) {
        localStorage.setItem('maxDuration', settings.maxDuration == null || settings.maxDuration === '' ? '' : String(settings.maxDuration));
      }
      localStorage.setItem('settingsUpdatedAt', String(updatedAt));

      setTimeLeft(seconds);
      setLanguageMode(settings.languageMode || 't');
      setFilterMode(settings.filterMode || 'v');
      setDebugMode(!!settings.debugMode);
      setAutoplay(!!settings.autoplay);
      setLiveMode(!!settings.liveMode);
      setBreakEnabled(!!settings.breakEnabled);
      setPauseAfterBreak(!settings.autoplayAfterBreak);
      setFiltersKey((key) => key + 1);
      setBreakEveryMinutes(everyMinutes);
      setBreakDurationSeconds(durationSeconds);
      notifyCatalogUpdate();
    } catch (error) {
      console.error('No se pudieron leer los ajustes remotos:', error);
    }
  }, []);

  useEffect(() => {
    pullRemoteSettings();
    const interval = setInterval(pullRemoteSettings, 60000);
    return () => clearInterval(interval);
  }, [pullRemoteSettings]);

  useEffect(() => {
    if (currentView === 'catalog') pullRemoteSettings();
  }, [currentView, pullRemoteSettings]);

  useEffect(() => {
    if (!liveMode) {
      if (liveSessionRef.current) {
        liveSessionRef.current = false;
        setCurrentView('catalog');
        setIsTimerRunning(false);
      }
      return;
    }

    let cancelled = false;
    const loadLiveVideos = async () => {
      try {
        const savedLanguage = localStorage.getItem('languageMode') || 't';
        const savedFilter = localStorage.getItem('filterMode') || 'v';
        const language = savedLanguage === 'es' ? 'ES' : savedLanguage === 'en' ? 'EN' : 'all';
        const music = savedFilter === 'm' ? 'true' : savedFilter === 'r' ? 'false' : null;
        let apiUrl = `https://videokids.efficientfy.com/backend/get-videos.php?language=${language}`;
        if (music !== null) apiUrl += `&music=${music}`;
        const collections = JSON.parse(localStorage.getItem('selectedCollections') || '[]');
        if (Array.isArray(collections) && collections.length > 0) {
          apiUrl += `&collections=${encodeURIComponent(collections.join(','))}`;
        }
        const tagsInclude = localStorage.getItem('tagsInclude') || '';
        const tagsExclude = localStorage.getItem('tagsExclude') || '';
        if (tagsInclude.trim()) apiUrl += `&tags_include=${encodeURIComponent(tagsInclude.trim())}`;
        if (tagsExclude.trim()) apiUrl += `&tags_exclude=${encodeURIComponent(tagsExclude.trim())}`;
        const minDuration = localStorage.getItem('minDuration') || '';
        const maxDuration = localStorage.getItem('maxDuration') || '';
        if (minDuration !== '' && Number.isFinite(Number(minDuration))) {
          apiUrl += `&min_duration=${encodeURIComponent(minDuration)}`;
        }
        if (maxDuration !== '' && Number.isFinite(Number(maxDuration))) {
          apiUrl += `&max_duration=${encodeURIComponent(maxDuration)}`;
        }

        const response = await fetch(apiUrl);
        const data = await response.json();
        if (cancelled || !data.success || !Array.isArray(data.videos) || data.videos.length === 0) return;

        setCatalogVideos(data.videos);
        if (liveSessionRef.current) return;

        const video = pickLiveVideo(data.videos);
        if (!video) return;
        liveSessionRef.current = true;
        setPlayedIds(video.id != null ? [video.id] : []);
        setCurrentVideo(toCurrentVideo(video, true));
        setPlayerControlsVisible(false);
        setCurrentView('player');
      } catch (error) {
        console.error('No se pudo iniciar Live mode:', error);
      }
    };

    loadLiveVideos();
    return () => { cancelled = true; };
  }, [liveMode, filtersKey, languageMode, filterMode]);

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
    setLiveMode(!!settings.liveMode);
    setBreakEnabled(!!settings.breakEnabled);
    setPauseAfterBreak(settings.pauseAfterBreak !== false);
    setFiltersKey((key) => key + 1);
    if (settings.breakEveryMinutes > 0) setBreakEveryMinutes(settings.breakEveryMinutes);
    if (settings.breakDurationSeconds > 0) setBreakDurationSeconds(settings.breakDurationSeconds);
    
    // Actualizar tiempo si viene en settings
    if (settings.timeMinutes && settings.timeMinutes > 0) {
      const newTimeInSeconds = settings.timeMinutes * 60;
      setTimeLeft(newTimeInSeconds);
      // El localStorage ya lo guarda SettingsPopup
    }
  };

  const handlePlaybackSample = useCallback((sample) => {
    playbackSampleRef.current = sample;
  }, []);

  const handleForceBreakHandled = useCallback(() => {
    setForceBreak(false);
  }, []);

  const handleOpenSettings = () => {
    setShowPasswordPopup(true);
  };

  const handlePasswordSuccess = () => {
    setShowPasswordPopup(false);
    setShowParentMenu(true);
  };

  const handleParentSelect = (choice) => {
    setShowParentMenu(false);
    if (choice === 'settings') {
      setShowSettingsPopup(true);
      return;
    }
    if (choice === 'catalog') {
      setParentScreen('catalog');
      setCurrentView('catalog');
      setSideOpen(window.innerWidth >= 768);
    }
    if (choice === 'control') {
      setParentScreen('control');
      setSideOpen(window.innerWidth >= 768);
    }
  };

  const handleSideSelect = (id) => {
    if (id === 'logout') {
      setParentScreen(null);
      setSideOpen(false);
      setShowSettingsPopup(false);
      return;
    }
    if (id === 'settings') {
      setShowSettingsPopup(true);
      return;
    }
    if (id === 'add') {
      openNewVideoPopup();
      return;
    }
    if (id === 'catalog') {
      setParentScreen('catalog');
      setCurrentView('catalog');
      return;
    }
    if (id === 'control') {
      setParentScreen('control');
    }
  };

  useEffect(() => {
    const pullCommands = async () => {
      if (parentScreenRef.current) return;
      try {
        const response = await fetch('https://videokids.efficientfy.com/backend/get-status.php');
        const data = await response.json();
        const command = data.status?.command;
        if (!command?.at) return;
        const seen = Number(localStorage.getItem('lastCommandAt') || 0);
        if (command.at <= seen) return;
        localStorage.setItem('lastCommandAt', String(command.at));
        if (command.name === 'block') {
          setTimeLeft(0);
          localStorage.setItem('timeLeft', '0');
          setIsTimerRunning(false);
        } else if (command.name === 'add') {
          const extra = (Number(command.minutes) || 0) * 60;
          setTimeLeft((prev) => {
            const next = prev + extra;
            localStorage.setItem('timeLeft', String(next));
            return next;
          });
        } else if (command.name === 'break') {
          setForceBreak(true);
        }
      } catch (error) {
        console.error('No se pudieron leer las órdenes:', error);
      }
    };

    const publishStatus = async () => {
      if (parentScreenRef.current) return;
      const sample = playbackSampleRef.current;
      const view = currentViewRef.current;
      const video = currentVideoRef.current;
      try {
        await fetch('https://videokids.efficientfy.com/backend/save-status.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoId: view === 'player' ? video.id : null,
            positionSeconds: view === 'player' ? sample.positionSeconds : 0,
            timeLeftSeconds: timeLeftRef.current,
            isPlaying: view === 'player' && sample.isPlaying && !sample.inBreak,
            inBreak: view === 'player' && !!sample.inBreak
          })
        });
      } catch (error) {
        console.error('No se pudo publicar el estado:', error);
      }
    };

    const tick = () => {
      pullCommands();
      publishStatus();
    };
    const start = setTimeout(tick, 2000);
    const interval = setInterval(tick, 60000);
    return () => {
      clearTimeout(start);
      clearInterval(interval);
    };
  }, []);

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
      case 'v': return 'Video';
      case 'm': return 'Music';
      case 'r': return 'Radio';
      default: return 'Video';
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
      case 'es': return 'Es';
      case 'en': return 'En';
      case 't': return 'All';
      default: return 'All';
    }
  };

  const showControl = parentScreen === 'control';
  const showCatalog = !showControl && (
    parentScreen === 'catalog'
      ? currentView !== 'player'
      : currentView === 'catalog' && !liveMode
  );
  const showPlayer = !showControl && !showCatalog && !!currentVideo.url;

  return (
    <div className="w-full h-full bg-black flex">
      {parentScreen && (
        <SidePanel
          open={sideOpen}
          active={parentScreen}
          onToggle={setSideOpen}
          onSelect={handleSideSelect}
        />
      )}
      <div className="relative flex-1 min-w-0 h-full">
      {!parentScreen && (!showPlayer || playerControlsVisible) && (
        <button 
          onClick={handleOpenSettings}
          className="absolute top-[10px] left-[10px] bg-black bg-opacity-70 hover:bg-opacity-100 text-white z-[60] w-[40px] h-[40px] rounded-full flex items-center justify-center transition-all"
        >
          <i className="fa-solid fa-gear text-xl"></i>
        </button>
      )}
      {parentScreen === 'catalog' && !sideOpen && (!showPlayer || playerControlsVisible) && (
        <button
          type="button"
          onClick={() => setSideOpen(true)}
          className="absolute top-[10px] left-[10px] bg-black bg-opacity-70 hover:bg-opacity-100 text-white z-[60] w-[40px] h-[40px] rounded-full flex items-center justify-center"
          aria-label="Menu"
        >
          <i className="fa-solid fa-bars text-xl"></i>
        </button>
      )}

      {!showControl && (
      <>
      <div className="absolute top-[10px] left-1/2 transform -translate-x-1/2 text-white text-lg font-bold bg-black bg-opacity-70 px-4 py-1 rounded-full z-50 flex items-center gap-2">
        <i className="fa-solid fa-clock"></i>
        <span className={timerColor}>{formatTime(timeLeft)}</span>
        <span className={`${getLanguageColor(languageMode)} px-2 py-1 rounded text-xs font-bold`}>
          {getLanguageText(languageMode)}
        </span>
        <span className={`${getFilterColor(filterMode)} px-2 py-1 rounded text-xs font-bold`}>
          {getFilterText(filterMode)}
        </span>
        {parentScreen && (
          <span className="bg-yellow-500 text-black px-2 py-1 rounded text-xs font-bold">
            Parent
          </span>
        )}
        {autoplay && <i className="fa-solid fa-rotate" title="Autoplay"></i>}
        {liveMode && <i className="fa-brands fa-chromecast" title="Live mode"></i>}
        {breakEnabled && <i className="fa-solid fa-scissors" title="Break"></i>}
        {pauseAfterBreak && <i className="fa-solid fa-pause" title="Pause after break"></i>}
      </div>

      {(!showPlayer || playerControlsVisible) && (
      <div className={`absolute top-[10px] text-white text-sm ${currentView === 'player' && !liveMode ? 'right-[100px]' : 'right-[30px]'}`}>
        {version}
      </div>
      )}
      </>
      )}

      {showControl ? (
        <ControlScreen
          version={version}
          sideOpen={sideOpen}
          onToggleSide={setSideOpen}
          languageMode={languageMode}
          filterMode={filterMode}
          autoplay={autoplay}
          liveMode={liveMode}
          breakEnabled={breakEnabled}
          pauseAfterBreak={pauseAfterBreak}
          getLanguageColor={getLanguageColor}
          getLanguageText={getLanguageText}
          getFilterColor={getFilterColor}
          getFilterText={getFilterText}
        />
      ) : showCatalog ? (
        <Catalog 
          onVideoSelect={handleVideoSelect} 
          userType={userType}
          onEditVideo={openEditVideoPopup}
          onVideosLoaded={handleVideosLoaded}
          recentCollection={currentVideo.collection}
          debugMode={parentScreen === 'catalog'}
        />
      ) : showPlayer ? (
        <VideoPlayer 
          url={currentVideo.url}
          videoId={currentVideo.id}
          videoCover={currentVideo.cover}
          durationMinutes={currentVideo.durationMinutes}
          autoPlay={currentVideo.autoPlay}
          onControlsVisibility={setPlayerControlsVisible}
          autoplayEnabled={autoplay}
          liveMode={liveMode}
          breakEnabled={breakEnabled}
          pauseAfterBreak={pauseAfterBreak}
          breakEveryMinutes={breakEveryMinutes}
          breakDurationSeconds={breakDurationSeconds}
          onNext={playNext}
          onBack={handleBackToCatalog}
          timeLeft={timeLeft}
          setIsTimerRunning={setIsTimerRunning}
          filterMode={filterMode}
          onPlaybackSample={handlePlaybackSample}
          forceBreak={forceBreak}
          onForceBreakHandled={handleForceBreakHandled}
        />
      ) : (
        <div className="w-full h-full bg-black" />
      )}

      {showCatalog && parentScreen === 'catalog' && (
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
      />

      <ParentChooser
        isOpen={showParentMenu}
        onSelect={handleParentSelect}
        onClose={() => setShowParentMenu(false)}
      />

      {timeLeft <= 0 && !showControl && (
        <div className="fixed inset-0 bg-black z-[55] flex items-center justify-center">
          <i className="fa-solid fa-clock text-white text-8xl"></i>
        </div>
      )}
      </div>
    </div>
  );
}

export default App;