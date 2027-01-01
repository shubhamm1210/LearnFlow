module.exports = function extractPlaylistID(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) ||
        !/^(?:(?:www\.|m\.|music\.)?youtube\.com|youtu\.be)$/.test(url.hostname)) return null;
    const id = url.searchParams.get("list");
    return /^[\w-]{10,80}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
};
