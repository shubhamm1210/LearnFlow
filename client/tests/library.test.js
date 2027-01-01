import test, {beforeEach} from "node:test";
import assert from "node:assert/strict";
import {addCourse, library, updateLesson, dayKey, studyLog} from "../src/services/library.js";

beforeEach(()=>{
  const storage = new Map();
  Object.defineProperty(globalThis, "localStorage", {configurable:true, value:{
    getItem:key=>storage.get(key), setItem:(key,value)=>storage.set(key,value)
  }});
});

test("notes survive completion and undo",()=>{
  const course=library()[0];
  const lesson=course.videos[0]._id;
  updateLesson(course._id,lesson,{note:"basis"});
  assert.equal(updateLesson(course._id,lesson).progress,17);
  updateLesson(course._id,lesson);
  const [saved]=library();
  assert.equal(saved.progress,0);
  assert.equal(saved.videos[0].note,"basis");
  assert.equal(saved.videos[0].watchedAt,null);
});

test("reimport preserves work and repeated videos have separate progress",()=>{
  const course={playlistId:"example",videos:[{videoId:"a"},{videoId:"a"}]};
  const id=addCourse(course);
  updateLesson(id,"0");
  addCourse(course);
  assert.equal(library().length,2);
  assert.equal(library()[0].progress,50);
  assert.equal(library()[1].progress,0);
});

test("calendar uses local midnight",()=>{
  assert.equal(dayKey(new Date(2026,0,1,0,1).toISOString()),"2026-1-1");
});

test("study log contains lesson links, completion and personal notes",()=>{
  const course=library()[0];
  const lesson=course.videos[0];
  updateLesson(course._id,lesson._id,{note:"vector spaces"});
  const text=studyLog(updateLesson(course._id,lesson._id));
  assert.match(text,/\[x\] Vectors/);
  assert.match(text,/vector spaces/);
  assert.ok(text.includes("watch?v="+lesson.videoId));
});
