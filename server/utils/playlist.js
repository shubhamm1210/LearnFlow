const axios = require("axios");
const { classifyTitle } = require("./topicClassifier");
const extract = require("./extractPlaylistID");

const cache = new Map();
const requests = [];
function reject(status, message) {
  throw Object.assign(new Error(message), { statusCode: status });
}

async function readPlaylist(url) {
  const playlistId = extract(url);
  if (!playlistId) reject(400, "Paste a YouTube URL that includes a playlist.");
  const now = Date.now();
  const hit = cache.get(playlistId);
  if (hit?.expires > now) return hit.data;
  while (requests.length && requests[0] < now - 60000) requests.shift();
  if (requests.length >= 15) reject(429, "Too many imports. Try again in a minute.");
  requests.push(now);

  const get = async (resource, params) => {
    try {
      const response = await axios.get("https://www.googleapis.com/youtube/v3/" + resource, {
        timeout: 10000, params: { part: "snippet,status", ...params, key: process.env.YOUTUBE_API_KEY },
      });
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) reject(404, "Playlist unavailable. Check the link and visibility.");
      reject(503, "YouTube is unavailable. Try again later or use the starter course.");
    }
  };
  const [playlist] = (await get("playlists", { id: playlistId })).items || [];
  if (playlist?.status?.privacyStatus !== "public") reject(404, "Choose a public YouTube playlist.");
  const videos = [];
  let pageToken;
  for (let page = 0; page < 10; page++) {
    const result = await get("playlistItems", { playlistId, maxResults: 50, pageToken });
    for (const { snippet, status } of result.items || []) {
      const videoId = snippet?.resourceId?.videoId;
      if (!videoId || status?.privacyStatus === "private" ||
          ["Private video", "Deleted video"].includes(snippet.title)) continue;
      videos.push({ title: snippet.title, videoId, position: snippet.position,
        thumbnail: snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url,
        ...classifyTitle(snippet.title) });
    }
    pageToken = result.nextPageToken;
    if (!pageToken) break;
  }
  if (pageToken) reject(413, "Choose a playlist with at most 500 lessons.");
  if (!videos.length) reject(422, "No visible lessons in this playlist.");
  const data = { playlistId, playlistTitle: playlist.snippet.title,
    thumbnail: playlist.snippet.thumbnails?.high?.url || videos[0].thumbnail,
    videos, totalVideos: videos.length, progress: 0 };
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(playlistId, { data, expires: now + 600000 });
  return data;
}

function sendError(res, error) {
  return res.status(error.statusCode || 500).json({
    message: error.statusCode ? error.message : "Could not import this playlist.",
  });
}

module.exports = { readPlaylist, sendError };
