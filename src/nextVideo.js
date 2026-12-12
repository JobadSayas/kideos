const pickRandom = (videos) => videos[Math.floor(Math.random() * videos.length)];

export const pickLiveVideo = (videos, currentId) => {
  if (!videos?.length) return null;
  const others = videos.filter((video) => video.id !== currentId);
  const pool = others.length ? others : videos;
  return pickRandom(pool);
};

export const pickNextVideo = (current, videos, playedIds) => {
  if (!current || !videos?.length) return null;

  const played = new Set(playedIds);
  if (current.id != null) played.add(current.id);

  const unseenInCategory = videos.filter(
    (video) => video.collection === current.collection && !played.has(video.id)
  );
  if (unseenInCategory.length) {
    return { video: pickRandom(unseenInCategory), exhausted: false };
  }

  const unseenElsewhere = videos.filter(
    (video) => video.collection !== current.collection && !played.has(video.id)
  );
  if (unseenElsewhere.length) {
    return { video: pickRandom(unseenElsewhere), exhausted: false };
  }

  const anyOther = videos.filter((video) => video.id !== current.id);
  if (!anyOther.length) return null;
  return { video: pickRandom(anyOther), exhausted: true };
};
