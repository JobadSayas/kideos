import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { getYouTubeVideoId } from '../youtube';

const MIN_WATCH_BEFORE_SKIP_BREAK_MS = 60 * 1000;

const VideoPlayer = ({
  url,
  videoId,
  videoCover,
  durationMinutes = null,
  autoPlay,
  autoplayEnabled,
  liveMode,
  onNext,
  onBack,
  timeLeft,
  setIsTimerRunning,
  filterMode,
  breakEnabled,
  breakEveryMinutes,
  breakDurationSeconds,
  pauseAfterBreak = true,
  onPlaybackSample,
  forceBreak = false,
  onForceBreakHandled,
  onControlsVisibility,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [playedRatio, setPlayedRatio] = useState(0);
  const [barSeconds, setBarSeconds] = useState(0);
  const controlsTimerRef = useRef(null);
  const [breakLeft, setBreakLeft] = useState(null);
  const playerRef = useRef(null);
  const [apiCalled, setApiCalled] = useState(false);
  const playbackRef = useRef({});
  const ignoreEndRef = useRef(false);
  const inBreakRef = useRef(false);
  const wantsAutoPlayRef = useRef(false);
  const playerReadyRef = useRef(false);
  const videoStartedAtRef = useRef(Date.now());
  const playedSecondsRef = useRef(0);
  const loadedVideoIdRef = useRef(null);
  const activeUrlRef = useRef(null);
  const registerRef = useRef(() => {});
  const finishBreakRef = useRef(() => {});
  const pendingAfterBreakRef = useRef(null);

  const getLayerOpacity = () => {
    if (timeLeft > 60) return 0;
    if (timeLeft <= 0) return 1;
    return 1 - (timeLeft / 60);
  };

  const getVolume = () => {
    if (timeLeft > 60) return 100;
    if (timeLeft <= 0) return 0;
    return Math.max(0, Math.min(100, (timeLeft / 60) * 100));
  };

  const layerOpacity = getLayerOpacity();
  const volume = getVolume();
  const showLayer = layerOpacity > 0;

  const registerVideoPlay = async () => {
    if (!videoCover) {
      console.error('No se recibió videoCover');
      return;
    }

    if (apiCalled) return;

    console.log('Registrando cover en API:', videoCover);

    try {
      const response = await axios.post(
        'https://videokids.efficientfy.com/backend/insert-history.php',
        { videoName: videoCover, videoId },
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('Respuesta API:', response.data);
      setApiCalled(true);
    } catch (error) {
      console.error('Error al registrar:', {
        message: error.message,
        response: error.response?.data
      });
    }
  };

  registerRef.current = registerVideoPlay;

  const startBreak = (action) => {
    if (inBreakRef.current) return false;
    if (playbackRef.current.timeLeft <= 0) return false;

    inBreakRef.current = true;
    wantsAutoPlayRef.current = false;
    playbackRef.current.breakAction = action;
    const duration = playbackRef.current.breakDurationSeconds > 0
      ? playbackRef.current.breakDurationSeconds
      : 60;
    setBreakLeft(duration);
    setIsPlaying(false);
    setIsTimerRunning(true);

    try {
      playerRef.current?.pauseVideo();
    } catch (error) {
      console.error('Error al pausar para el descanso:', error);
    }
    return true;
  };

  const finishBreak = () => {
    if (!inBreakRef.current) return;

    const action = playbackRef.current.breakAction;
    const shouldPlay = playbackRef.current.pauseAfterBreak === false;
    inBreakRef.current = false;
    playbackRef.current.breakAction = null;
    setBreakLeft(null);
    playedSecondsRef.current = 0;

    if (playbackRef.current.timeLeft <= 0) return;

    if (action === 'resume') {
      if (shouldPlay) {
        wantsAutoPlayRef.current = true;
        try {
          playerRef.current?.playVideo();
        } catch (error) {
          console.error('Error al reanudar el video:', error);
        }
      } else {
        wantsAutoPlayRef.current = false;
        pendingAfterBreakRef.current = null;
        try {
          playerRef.current?.pauseVideo();
        } catch (error) {
          console.error('Error al dejar el video en pausa:', error);
        }
        setIsPlaying(false);
      }
    } else if (action === 'next') {
      if (shouldPlay) {
        pendingAfterBreakRef.current = null;
        playbackRef.current.onNext();
      } else {
        wantsAutoPlayRef.current = false;
        pendingAfterBreakRef.current = 'next';
        try {
          playerRef.current?.pauseVideo();
        } catch (error) {
          console.error('Error al dejar el video en pausa:', error);
        }
        setIsPlaying(false);
      }
    } else if (action === 'catalog') {
      pendingAfterBreakRef.current = null;
      playbackRef.current.onBack();
    }
  };

  finishBreakRef.current = finishBreak;
  const startBreakRef = useRef(startBreak);
  startBreakRef.current = startBreak;

  useEffect(() => {
    if (!forceBreak) return;
    playedSecondsRef.current = 0;
    startBreakRef.current('resume');
    onForceBreakHandled?.();
  }, [forceBreak, onForceBreakHandled]);

  useEffect(() => {
    if (!onPlaybackSample) return undefined;
    const send = () => {
      let positionSeconds = 0;
      try {
        positionSeconds = Math.max(0, Math.floor(playerRef.current?.getCurrentTime?.() || 0));
      } catch (error) {
        positionSeconds = 0;
      }
      onPlaybackSample({
        positionSeconds,
        isPlaying,
        inBreak: inBreakRef.current
      });
    };
    send();
    const interval = setInterval(send, 1000);
    return () => clearInterval(interval);
  }, [onPlaybackSample, isPlaying]);

  playbackRef.current = {
    url,
    autoPlay,
    autoplayEnabled,
    timeLeft,
    onNext,
    onBack,
    breakEnabled,
    breakEveryMinutes,
    breakDurationSeconds,
    pauseAfterBreak,
    liveMode,
    volume,
    startBreak,
    breakAction: playbackRef.current.breakAction,
  };

  const seekForward = () => {
    if (!playerRef.current || timeLeft <= 0 || inBreakRef.current) return;

    try {
      const currentTime = playerRef.current.getCurrentTime();
      playerRef.current.seekTo(currentTime + 15, true);
    } catch (error) {
      console.error('Error al adelantar:', error);
    }
  };

  const seekBackward = () => {
    if (!playerRef.current || timeLeft <= 0 || inBreakRef.current) return;

    try {
      const currentTime = playerRef.current.getCurrentTime();
      const newTime = Math.max(0, currentTime - 15);
      playerRef.current.seekTo(newTime, true);
    } catch (error) {
      console.error('Error al retroceder:', error);
    }
  };

  const handleNext = () => {
    if (timeLeft <= 0 || inBreakRef.current) return;

    if (pendingAfterBreakRef.current === 'next') {
      pendingAfterBreakRef.current = null;
      onNext();
      return;
    }

    const elapsed = Date.now() - videoStartedAtRef.current;
    if (breakEnabled && elapsed >= MIN_WATCH_BEFORE_SKIP_BREAK_MS) {
      startBreak('next');
      return;
    }

    onNext();
  };

  useEffect(() => {
    if (playerRef.current && playerRef.current.setVolume) {
      playerRef.current.setVolume(volume);
    }
  }, [volume]);

  useEffect(() => {
    if (timeLeft <= 0 && isPlaying && playerRef.current) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
      setIsTimerRunning(false);
    }
  }, [timeLeft, isPlaying, setIsTimerRunning]);

  useEffect(() => {
    if (breakLeft == null) return;

    if (timeLeft <= 0) {
      inBreakRef.current = false;
      playbackRef.current.breakAction = null;
      setBreakLeft(null);
      return;
    }

    if (breakLeft <= 0) {
      finishBreakRef.current();
      return;
    }

    const timeout = setTimeout(() => {
      setBreakLeft((current) => (current == null ? null : current - 1));
    }, 1000);

    return () => clearTimeout(timeout);
  }, [breakLeft, timeLeft]);

  useEffect(() => {
    if (!breakEnabled || !isPlaying || breakLeft != null) return;

    const interval = setInterval(() => {
      if (inBreakRef.current) return;
      playedSecondsRef.current += 1;
      const every = playbackRef.current.breakEveryMinutes * 60;
      if (every > 0 && playedSecondsRef.current >= every) {
        playedSecondsRef.current = 0;
        playbackRef.current.startBreak('resume');
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [breakEnabled, isPlaying, breakLeft, breakEveryMinutes]);

  useEffect(() => {
    let cancelled = false;

    const handleStateChange = (event) => {
      if (cancelled || !window.YT?.PlayerState) return;

      const playing = event.data === window.YT.PlayerState.PLAYING;
      const ended = event.data === window.YT.PlayerState.ENDED;
      const cued = event.data === window.YT.PlayerState.CUED;
      const paused = event.data === window.YT.PlayerState.PAUSED;

      if ((cued || paused) && wantsAutoPlayRef.current && !inBreakRef.current) {
        wantsAutoPlayRef.current = false;
        event.target.playVideo();
      }

      if (playing) {
        ignoreEndRef.current = false;
        wantsAutoPlayRef.current = false;
        turnCaptionsOff(event.target);
        setIsPlaying(true);
        setIsTimerRunning(true);
        registerRef.current();
      } else if (!inBreakRef.current) {
        setIsPlaying(false);
        setIsTimerRunning(false);
      } else {
        setIsPlaying(false);
        setIsTimerRunning(true);
      }

      if (ended && !ignoreEndRef.current) {
        ignoreEndRef.current = true;
        const playback = playbackRef.current;
        if (playback.timeLeft <= 0) return;
        const continuePlaying = playback.liveMode || playback.autoplayEnabled;
        if (playback.breakEnabled) {
          if (continuePlaying && playback.startBreak('resume')) {
            playback.onNext({ autoPlay: false });
          } else if (!continuePlaying) {
            playback.startBreak('catalog');
          }
        } else if (continuePlaying) {
          playback.onNext();
        }
      }
    };

    const turnCaptionsOff = (player) => {
      if (!player?.getOptions) return;
      try {
        const modules = player.getOptions() || [];
        if (modules.indexOf('captions') !== -1) {
          player.setOption('captions', 'track', {});
        }
      } catch (error) {
        // El módulo de subtítulos todavía no está listo.
      }
      try {
        player.unloadModule('captions');
      } catch (error) {
        // Ya estaba descargado.
      }
    };

    const initPlayer = () => {
      if (cancelled || playerRef.current) return;

      const playback = playbackRef.current;
      const videoId = getYouTubeVideoId(playback.url);
      loadedVideoIdRef.current = videoId;
      wantsAutoPlayRef.current = !!playback.autoPlay;

      playerRef.current = new window.YT.Player('player', {
        videoId,
        playerVars: {
          autoplay: playback.autoPlay ? 1 : 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          fs: 0,
          cc_load_policy: 0,
          cc_lang_pref: 'en',
          iv_load_policy: 3,
          rel: 0,
          hl: 'en',
          playsinline: 1,
        },
        events: {
          onReady: (event) => {
            if (cancelled) return;
            playerReadyRef.current = true;
            const latest = playbackRef.current;
            event.target.setVolume(latest.volume);
            turnCaptionsOff(event.target);

            const latestId = getYouTubeVideoId(latest.url);
            if (latestId && latestId !== loadedVideoIdRef.current) {
              ignoreEndRef.current = true;
              videoStartedAtRef.current = Date.now();
              playedSecondsRef.current = 0;
              loadedVideoIdRef.current = latestId;
              wantsAutoPlayRef.current = !!latest.autoPlay;
              if (latest.autoPlay) event.target.loadVideoById(latestId);
              else event.target.cueVideoById(latestId);
            } else if (latest.autoPlay) {
              wantsAutoPlayRef.current = true;
              event.target.playVideo();
            }
          },
          onStateChange: handleStateChange,
          onApiChange: (event) => {
            if (cancelled) return;
            turnCaptionsOff(event.target);
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const previousReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof previousReady === 'function') previousReady();
        initPlayer();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
    }

    return () => {
      cancelled = true;
      playerReadyRef.current = false;
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [setIsTimerRunning]);

  useEffect(() => {
    setApiCalled(false);
    pendingAfterBreakRef.current = null;

    const isNewUrl = activeUrlRef.current !== url;
    activeUrlRef.current = url;

    if (isNewUrl) {
      videoStartedAtRef.current = Date.now();
      playedSecondsRef.current = 0;
      ignoreEndRef.current = true;
    }

    if (!playerReadyRef.current || !playerRef.current?.loadVideoById) return;

    const videoId = getYouTubeVideoId(url);
    if (!videoId || videoId === loadedVideoIdRef.current) return;

    loadedVideoIdRef.current = videoId;
    wantsAutoPlayRef.current = !!autoPlay;
    if (autoPlay) playerRef.current.loadVideoById(videoId);
    else playerRef.current.cueVideoById(videoId);
  }, [url, autoPlay]);

  const togglePlay = () => {
    if (!playerRef.current || inBreakRef.current) return;

    if (pendingAfterBreakRef.current === 'next') {
      pendingAfterBreakRef.current = null;
      onNext();
      return;
    }

    if (isPlaying) {
      wantsAutoPlayRef.current = false;
      playerRef.current.pauseVideo();
    } else if (timeLeft > 0) {
      wantsAutoPlayRef.current = false;
      playerRef.current.playVideo();
    }
  };

  const isVideoHidden = filterMode === 'r' || filterMode === 'm';
  const showBreak = breakLeft != null && timeLeft > 0;
  const durationSeconds = Number(durationMinutes) > 0 ? Number(durationMinutes) * 60 : 0;

  const showControls = () => {
    setControlsVisible(true);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => setControlsVisible(false), 5000);
  };

  useEffect(() => {
    setControlsVisible(false);
    setPlayedRatio(0);
    setBarSeconds(0);
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
  }, [url]);

  useEffect(() => {
    onControlsVisibility?.(controlsVisible);
  }, [controlsVisible, onControlsVisibility]);

  useEffect(() => () => {
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    onControlsVisibility?.(false);
  }, [onControlsVisibility]);

  useEffect(() => {
    const tick = () => {
      try {
        const player = playerRef.current;
        const reported = Number(player?.getDuration?.());
        const total = reported > 0 ? reported : durationSeconds;
        if (!(total > 0)) {
          setBarSeconds(0);
          return;
        }
        setBarSeconds((previous) => (previous === total ? previous : total));
        const current = Number(player?.getCurrentTime?.());
        if (!Number.isFinite(current)) return;
        const nextRatio = Math.min(1, Math.max(0, current / total));
        setPlayedRatio((previous) => (Math.abs(previous - nextRatio) < 0.001 ? previous : nextRatio));
      } catch (error) {
        console.error('Error al leer el progreso:', error);
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [durationSeconds, url]);

  const chromeClass = `transition-opacity duration-300 ${
    controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
  }`;

  return (
    <div className="relative w-full h-full bg-black">
      {showLayer && (
        <div
          className="fixed inset-0 bg-black z-50 flex flex-col items-center justify-center transition-opacity duration-1000"
          style={{ opacity: layerOpacity }}
        >
          <i className="fa-solid fa-clock text-white text-8xl mb-4"></i>
        </div>
      )}

      <div className="w-full h-full relative">
        {isVideoHidden && (
          <div className="absolute inset-0 bg-black z-10 flex items-center justify-center">
            <div className="text-white text-center">
              {filterMode === 'r' ? (
                <>
                  <i className="fa-solid fa-radio text-6xl mb-4 text-purple-500"></i>
                  <p className="text-xl">Radio</p>
                  <p className="text-sm text-gray-400 mt-2">Playing audio</p>
                </>
              ) : (
                <img
                  src={`/covers/${videoCover}a.png`}
                  alt="Album"
                  className="w-[300px] h-[300px] rounded-lg mx-auto mb-4 object-cover"
                  onError={(e) => {
                    e.target.src = `/covers/${videoCover}.png`;
                  }}
                />
              )}
            </div>
          </div>
        )}

        <div
          id="player"
          className={`w-full h-full bg-black pointer-events-none ${
            isVideoHidden ? 'opacity-0' : 'opacity-100'
          }`}
        />
      </div>

      <button
        type="button"
        className="absolute inset-0 z-30 cursor-default"
        aria-label="Show controls"
        onClick={showControls}
      />

      {!liveMode && (
        <button
          onClick={() => { showControls(); handleNext(); }}
          disabled={timeLeft <= 0}
          title="Next video"
          className={`fixed top-6 right-6 z-[60] px-6 py-2 text-white rounded-full w-[60px] h-[60px] flex justify-center items-center border-[3px] border-white bg-black bg-opacity-70 hover:bg-opacity-90 transition-all disabled:opacity-50 ${chromeClass}`}
        >
          <i className="fa-solid fa-arrow-right text-2xl" />
        </button>
      )}

      <div className={`fixed bottom-6 left-6 z-40 flex items-center gap-3 ${chromeClass}`}>
        <button
          onClick={() => { showControls(); togglePlay(); }}
          className="px-6 py-2 text-white rounded-full w-[60px] h-[60px] flex justify-center items-center border-[3px] border-white bg-black bg-opacity-70 hover:bg-opacity-90 transition-all"
          disabled={timeLeft <= 0}
        >
          <i className={`text-2xl fa-solid ${isPlaying ? 'fa-pause' : 'fa-play ml-1'}`} />
        </button>

        {!liveMode && (
          <>
            <button
              onClick={() => { showControls(); seekBackward(); }}
              className="px-4 py-2 text-white rounded-full w-[50px] h-[50px] flex justify-center items-center border-2 border-white bg-black bg-opacity-70 hover:bg-opacity-90 transition-all"
              disabled={timeLeft <= 0}
              title="Back 15 seconds"
            >
              <i className="fa-solid fa-angles-left text-xl"></i>
            </button>

            <button
              onClick={() => { showControls(); seekForward(); }}
              className="px-4 py-2 text-white rounded-full w-[50px] h-[50px] flex justify-center items-center border-2 border-white bg-black bg-opacity-70 hover:bg-opacity-90 transition-all"
              disabled={timeLeft <= 0}
              title="Forward 15 seconds"
            >
              <i className="fa-solid fa-angles-right text-xl"></i>
            </button>
          </>
        )}
      </div>

      {!liveMode && (
        <div className={`fixed bottom-6 right-6 z-40 ${chromeClass}`}>
          <button
            onClick={() => { showControls(); onBack(); }}
            className="px-6 py-2 text-white rounded-full w-[60px] h-[60px] flex justify-center items-center border-[3px] border-white bg-black bg-opacity-70 hover:bg-opacity-90 transition-all"
          >
            <i className="fa-solid fa-table text-2xl" />
          </button>
        </div>
      )}

      {barSeconds > 0 && (
        <div className={`absolute bottom-0 inset-x-0 z-40 h-5 bg-neutral-500 pointer-events-none transition-opacity duration-300 ${controlsVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div className="h-full bg-blue-500" style={{ width: `${playedRatio * 100}%` }} />
        </div>
      )}

      {showBreak && (
        <div className="fixed inset-0 bg-black z-[70] flex flex-col items-center justify-center">
          <i className="fa-solid fa-pause text-white text-8xl mb-4"></i>
          <p className="text-white text-3xl">Time to resume: {breakLeft}</p>
        </div>
      )}
    </div>
  );
};

export default VideoPlayer;
