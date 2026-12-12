const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const asVideoId = (value) => {
  if (!value) return '';
  const id = String(value).split(/[/?&#]/)[0];
  return VIDEO_ID_PATTERN.test(id) ? id : '';
};

const youtubeHost = (hostname) => hostname.replace(/^www\./, '').replace(/^m\./, '');

export const getYouTubeVideoId = (url) => {
  if (!url) return '';

  try {
    const parsed = new URL(String(url).trim());
    const host = youtubeHost(parsed.hostname);
    const isYouTube = host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com';
    if (!isYouTube) return '';

    if (host === 'youtu.be') {
      return asVideoId(parsed.pathname.split('/').filter(Boolean)[0]);
    }

    if (parsed.pathname.includes('/embed/')) {
      return asVideoId(parsed.pathname.split('/embed/')[1]?.split('/')[0]);
    }

    if (parsed.pathname.includes('/shorts/')) {
      return asVideoId(parsed.pathname.split('/shorts/')[1]?.split('/')[0]);
    }

    return asVideoId(parsed.searchParams.get('v'));
  } catch (error) {
    return asVideoId(String(url).split('/embed/')[1]);
  }
};

export const getYouTubeEmbedUrl = (url) => {
  const videoId = getYouTubeVideoId(url);
  if (!videoId) return '';
  return `https://www.youtube.com/embed/${videoId}`;
};

export const getYouTubeThumbnail = (url, quality = 'maxresdefault') => {
  const videoId = getYouTubeVideoId(url);
  if (!videoId) return null;
  return `https://img.youtube.com/vi/${videoId}/${quality}.jpg`;
};
