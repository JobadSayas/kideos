import { useCallback, useEffect, useRef, useState } from 'react';
import { getYouTubeThumbnail, getYouTubeVideoId } from '../youtube';

const API = 'https://videokids.efficientfy.com/backend';

const formatClock = (totalSeconds) => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const formatHistoryWhen = (playedAt) => {
  if (!playedAt) return { primary: '', secondary: null };
  const [datePart, timePart = '00:00:00'] = String(playedAt).split(' ');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const played = new Date(year, (month || 1) - 1, day || 1, hour || 0, minute || 0);
  const timeLabel = played.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startPlayed = new Date(played.getFullYear(), played.getMonth(), played.getDate());
  const dayDiff = Math.round((startToday - startPlayed) / 86400000);
  if (dayDiff <= 0) return { primary: timeLabel, secondary: null };
  if (dayDiff === 1) return { primary: 'Yesterday', secondary: timeLabel };
  const monthDay = played.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { primary: monthDay, secondary: timeLabel };
};

const ControlScreen = ({
  version,
  sideOpen,
  onToggleSide,
  languageMode,
  filterMode,
  autoplay,
  liveMode,
  breakEnabled,
  pauseAfterBreak,
  getLanguageColor,
  getLanguageText,
  getFilterColor,
  getFilterText
}) => {
  const [live, setLive] = useState(null);
  const [history, setHistory] = useState([]);
  const holdUntilRef = useRef(0);

  const applyStatus = useCallback((status) => {
    if (!status) return;
    if (status.reportedAt && status.reportedAt < holdUntilRef.current) return;
    holdUntilRef.current = 0;
    setLive({
      videoId: status.videoId,
      positionSeconds: status.positionSeconds || 0,
      timeLeftSeconds: status.timeLeftSeconds || 0,
      isPlaying: !!status.isPlaying,
      inBreak: !!status.inBreak,
      reportedAt: status.reportedAt || 0,
      video: status.video || null
    });
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch(`${API}/get-status.php`);
      const data = await response.json();
      if (data.success) applyStatus(data.status);
    } catch (error) {
      console.error('No se pudo leer el estado del niño:', error);
    }
  }, [applyStatus]);

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch(`${API}/get-history.php`);
      const data = await response.json();
      if (data.success) setHistory(data.history || []);
    } catch (error) {
      console.error('No se pudo leer el historial:', error);
    }
  }, []);

  useEffect(() => {
    loadStatus();
    loadHistory();
    const interval = setInterval(() => {
      loadStatus();
      loadHistory();
    }, 60000);
    return () => clearInterval(interval);
  }, [loadStatus, loadHistory]);

  useEffect(() => {
    const interval = setInterval(() => {
      setLive((current) => {
        if (!current || !current.isPlaying || current.inBreak || current.timeLeftSeconds <= 0) return current;
        return {
          ...current,
          timeLeftSeconds: current.timeLeftSeconds - 1,
          positionSeconds: current.positionSeconds + 1
        };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const sendCommand = async (command, minutes) => {
    try {
      const response = await fetch(`${API}/save-command.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, minutes })
      });
      const data = await response.json();
      if (!data.success) return;
      holdUntilRef.current = Number(data.commandAt) || Math.floor(Date.now() / 1000);
      setLive((current) => {
        if (!current) return current;
        if (command === 'add') {
          return { ...current, timeLeftSeconds: current.timeLeftSeconds + minutes * 60, isPlaying: current.isPlaying };
        }
        if (command === 'block') {
          return { ...current, timeLeftSeconds: 0, isPlaying: false };
        }
        if (command === 'break') {
          return { ...current, inBreak: true, isPlaying: false };
        }
        return current;
      });
    } catch (error) {
      console.error('No se pudo enviar la orden:', error);
    }
  };

  const timeLeft = live?.timeLeftSeconds || 0;
  const timerColor = timeLeft <= 5 * 60 ? 'text-red-500' : 'text-white';
  const video = live?.video;
  const durationSeconds = video?.durationMinutes ? Math.round(video.durationMinutes * 60) : 0;
  const positionSeconds = live?.positionSeconds || 0;
  const progress = durationSeconds > 0 ? Math.min(100, (positionSeconds / durationSeconds) * 100) : 0;
  const thumbnail = video?.url ? getYouTubeThumbnail(video.url) : null;

  const meta = [
    ['Id', video?.id ?? null],
    ['Title', video?.title ?? null],
    ['Collection', video?.collection ?? null],
    ['Language', video?.language ?? null],
    ['Description', video?.description ?? null],
    ['Tags', video?.tags ?? null],
    ['Music', video ? (video.music ? 'True' : 'False') : null],
    ['Ethan', video?.ethan ?? null]
  ];

  const commandButtonClass = 'shrink-0 px-3 py-1 rounded-full border border-white text-sm whitespace-nowrap';
  const renderAddButtons = () => [10, 20, 30].map((minutes) => (
    <button
      key={minutes}
      type="button"
      onClick={() => sendCommand('add', minutes)}
      className={commandButtonClass}
    >
      +{minutes}
    </button>
  ));
  const renderBreak = () => (
    <button type="button" onClick={() => sendCommand('break')} className={commandButtonClass}>
      Break
    </button>
  );
  const renderBlock = () => (
    <button type="button" onClick={() => sendCommand('block')} className={commandButtonClass}>
      Block
    </button>
  );
  const renderIsland = () => (
    <div className="shrink-0 text-white text-lg font-bold bg-black bg-opacity-70 px-4 py-1 rounded-full flex items-center gap-2">
            <i className="fa-solid fa-clock"></i>
            <span className={timerColor}>{formatClock(timeLeft)}</span>
            <span className={`${getLanguageColor(languageMode)} px-2 py-1 rounded text-xs font-bold`}>
              {getLanguageText(languageMode)}
            </span>
            <span className={`${getFilterColor(filterMode)} px-2 py-1 rounded text-xs font-bold`}>
              {getFilterText(filterMode)}
            </span>
            <span className="bg-yellow-500 text-black px-2 py-1 rounded text-xs font-bold">Parent</span>
            {autoplay && <i className="fa-solid fa-rotate" title="Autoplay"></i>}
            {liveMode && <i className="fa-brands fa-chromecast" title="Live mode"></i>}
            {breakEnabled && <i className="fa-solid fa-scissors" title="Break"></i>}
            {pauseAfterBreak && <i className="fa-solid fa-pause" title="Pause after break"></i>}
          </div>
  );

  return (
    <div className="h-full bg-neutral-950 text-white flex flex-col">
      <header className="flex items-center gap-3 px-4 py-3 shrink-0">
        {!sideOpen && (
          <button
            type="button"
            onClick={() => onToggleSide(true)}
            className="w-10 h-10 rounded-full bg-black/70 flex items-center justify-center"
            aria-label="Menu"
          >
            <i className="fa-solid fa-bars text-xl"></i>
          </button>
        )}
        <div className="hidden md:flex flex-1 min-w-0 items-center justify-center gap-2">
          {renderAddButtons()}
          {renderIsland()}
          {renderBreak()}
          {renderBlock()}
        </div>
        <div className="flex md:hidden flex-1 min-w-0 flex-col items-center gap-2">
          {renderIsland()}
          <div className="flex items-center justify-center gap-2">
            {renderAddButtons()}
            {renderBreak()}
            {renderBlock()}
          </div>
        </div>
        <span className="text-sm text-white shrink-0">{version}</span>
      </header>

      <div className="flex-1 overflow-auto grid lg:grid-cols-2 gap-8 px-6 pb-6">
        <section>
          <h2 className="text-2xl font-semibold mb-4">Currently playing</h2>
          <div className="bg-black rounded-lg overflow-hidden aspect-video flex items-center justify-center">
            {thumbnail ? (
              <img src={thumbnail} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-neutral-500">Nothing playing</span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-3">
            <span className="w-8 text-right">{Math.floor(positionSeconds / 60)}</span>
            <div className="flex-1 h-2 bg-neutral-700 rounded-full overflow-hidden">
              <div className="h-full bg-red-500" style={{ width: `${progress}%` }}></div>
            </div>
            <span className="w-8">{durationSeconds ? Math.round(durationSeconds / 60) : 0}</span>
          </div>
          <div className="mt-4 bg-neutral-900 rounded-lg p-4 text-sm space-y-1">
            {meta.map(([label, value]) => (
              <div key={label}>
                <span className="text-neutral-400">{label}: </span>
                <span className={value === null || value === undefined || value === '' ? 'text-neutral-500' : 'text-yellow-300'}>
                  {value === null || value === undefined || value === '' ? 'null' : String(value)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold mb-4">History</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-300">
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Id</th>
                <th className="py-2 pr-3 font-medium">Title</th>
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="py-2 font-medium">Link</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => {
                const when = formatHistoryWhen(item.playedAt);
                const watchId = getYouTubeVideoId(item.url);
                return (
                  <tr key={item.id} className="border-t border-neutral-800">
                    <td className="py-3 pr-3 align-top whitespace-nowrap">
                      <div>{when.primary}</div>
                      {when.secondary && <div>{when.secondary}</div>}
                    </td>
                    <td className="py-3 pr-3 align-top">{item.videoId ?? ''}</td>
                    <td className="py-3 pr-3 align-top max-w-[140px] truncate">{item.title || 'null'}</td>
                    <td className="py-3 pr-3 align-top max-w-[140px] truncate">{item.description || ''}</td>
                    <td className="py-3 align-top">
                      {watchId && (
                        <a
                          href={`https://www.youtube.com/watch?v=${watchId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex"
                          aria-label="Open on YouTube"
                        >
                          <i className="fa-solid fa-arrow-up-right-from-square"></i>
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
};

export default ControlScreen;
