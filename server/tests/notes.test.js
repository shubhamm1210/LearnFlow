const test = require("node:test");
const assert = require("node:assert/strict");
const Course = require("../models/Course");
const { saveNote } = require("../controllers/courseController");

function request(note) {
  return {user: {_id:"owner"}, params:{courseId:"course", videoId:"lesson"}, body:{note}};
}
function response() {
  return {code:200, status(n){this.code=n; return this;}, json(data){this.data=data;}};
}
test("notes update only one lesson owned by the signed-in account", async t => {
  const update = t.mock.method(Course,"updateOne",async()=>({matchedCount:1}));
  const res=response();
  await saveNote(request("Map the basis"),res);
  assert.equal(res.code,200);
  const [where, patch]=update.mock.calls[0].arguments;
  assert.deepEqual(where,{user:"owner",_id:"course","videos._id":"lesson"});
  assert.deepEqual(patch,{$set:{"videos.$.note":"Map the basis"}});
});
test("unknown or inaccessible lessons do not report a save",async t=>{
  t.mock.method(Course,"updateOne",async()=>({matchedCount:0}));
  const res=response();
  await saveNote(request(""),res);
  assert.equal(res.code,404);
});
test("rejects oversized and malformed notes before storage",async t=>{
  const update=t.mock.method(Course,"updateOne",async()=>({}));
  for(const note of [null,{}, "x".repeat(3001)]){
    const res=response();
    await saveNote(request(note),res);
    assert.equal(res.code,400);
  }
  assert.equal(update.mock.callCount(),0);
});
