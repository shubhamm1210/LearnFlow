const key = "learnflow.library.v1";
const chapters = [
  ["fNk_zzaMoSs", "Vectors"],
  ["k7RM-ot2NWY", "Linear combinations, span and basis vectors"],
  ["kYB8IZa5AuE", "Linear transformations and matrices"],
  ["XkY2DOUCWMU", "Matrix multiplication as composition"],
  ["rHLEWRxRGiM", "Three-dimensional linear transformations"],
  ["Ip3X9LOh2dk", "The determinant"],
];
const starter = {
  _id: "starter", playlistTitle: "Essence of linear algebra · Chapters 1–6",
  thumbnail: "https://i.ytimg.com/vi/fNk_zzaMoSs/hqdefault.jpg",
  totalVideos: chapters.length, progress: 0,
  videos: chapters.map(([videoId, title], position) => ({
    _id: videoId, videoId, title, position, topics: ["Mathematics"],
    thumbnail: "https://i.ytimg.com/vi/" + videoId + "/mqdefault.jpg",
  })),
};

export function library() {
  return JSON.parse(localStorage.getItem(key) || "null") ?? [starter];
}

function save(courses) {
  try { localStorage.setItem(key, JSON.stringify(courses)); }
  catch { throw new Error("Browser storage is full or disabled. Changes were not saved."); }
}

export function addCourse(course) {
  const courses = library();
  const id = "yt-" + course.playlistId;
  if (!courses.some(c => c._id === id)) {
    save([{ ...course, _id: id, videos: course.videos.map((v,i) => ({ ...v, _id: String(i) })) }, ...courses]);
  }
  return id;
}

export function updateLesson(id, lessonId, changes) {
  const courses = library();
  const course = courses.find(c => c._id === id);
  if (!course) throw new Error("Course not found on this device.");
  const videos = course.videos.map(v => {
    if (v._id !== lessonId) return v;
    return changes ? { ...v, ...changes } : {
      ...v, completed: !v.completed, watchedAt: v.completed ? null : new Date().toISOString()
    };
  });
  const updated = { ...course, videos,
    progress: Math.round(100 * videos.filter(v => v.completed).length / videos.length) };
  save(courses.map(c => c._id === id ? updated : c));
  return updated;
}

export function dayKey(date) {
  const d = new Date(date);
  return [d.getFullYear(), d.getMonth()+1, d.getDate()].join("-");
}

export function studyLog(course) {
  const lines = course.videos.map(v => [
    (v.completed ? "[x] " : "[ ] ") + v.title,
    "https://www.youtube.com/watch?v=" + v.videoId,
    v.note || "",
  ].join("\n"));
  return [course.playlistTitle, course.progress + "% complete", ...lines].join("\n\n");
}

export function downloadLog(course) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([studyLog(course)], {type:"text/plain;charset=utf-8"}));
  link.download = "learnflow-" + course._id + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
