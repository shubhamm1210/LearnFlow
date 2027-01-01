const test = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const { readPlaylist } = require("../utils/playlist");
const app = require("../app");

test("guest imports work during storage outages and filter inaccessible lessons", async t => {
  const responses = [
    { items: [{ snippet: { title: "Study" }, status: { privacyStatus: "public" } }] },
    { items: [{ snippet: { title: "Private video", resourceId: {videoId:"private"} } }], nextPageToken:"next" },
    { items: [{ snippet: { title:"Binary search", resourceId: {videoId:"lesson"} } }] }
  ];
  const get = t.mock.method(axios, "get", async () => ({ data: responses.shift() }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const playlistUrl = "https://youtube.com/playlist?list=PLtest123456";
  const response = await fetch(base + "/api/preview", {method:"POST",
    headers:{"Content-Type":"application/json"}, body:JSON.stringify({playlistUrl})});
  assert.equal(response.status, 200);
  const course = await response.json();
  assert.equal(course.totalVideos, 1);
  assert.ok(course.videos[0].topics.length);
  assert.equal((await readPlaylist(playlistUrl)).playlistTitle, "Study");
  assert.equal(get.mock.callCount(), 3);
  assert.equal((await fetch(base + "/api/course")).status, 503);
});

test("rejects non-YouTube links before calling upstream", async () => {
  await assert.rejects(readPlaylist("https://example.com/?list=PLtest123456"), {statusCode:400});
});
