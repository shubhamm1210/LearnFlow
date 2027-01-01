const axios = require("axios");
const cache = new Map();
const calls = [];

module.exports = async function videoDetails(req,res) {
  const id=req.params.id;
  if(!/^[A-Za-z0-9_-]{11}$/.test(id))return res.sendStatus(400);
  const now=Date.now();
  const prior=cache.get(id);
  if(prior?.expires>now)return res.json(prior.data);
  while(calls.length && calls[0]<now-60000)calls.shift();
  if(calls.length>=30)return res.sendStatus(429);
  calls.push(now);
  try {
    const {data}=await axios.get("https://www.googleapis.com/youtube/v3/videos",{
      timeout:10000,params:{id,part:"snippet,status",fields:"items(snippet(description),status(privacyStatus))",key:process.env.YOUTUBE_API_KEY}
    });
    const video=data.items?.[0];
    if(video?.status?.privacyStatus!=="public")return res.sendStatus(404);
    const result={description:video.snippet?.description||""};
    if(cache.size>=300)cache.delete(cache.keys().next().value);
    cache.set(id,{expires:now+3600000,data:result});
    return res.json(result);
  } catch {return res.sendStatus(503);}
};
