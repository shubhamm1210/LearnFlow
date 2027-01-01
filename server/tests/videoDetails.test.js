const test=require("node:test");
const assert=require("node:assert/strict");
const axios=require("axios");
const details=require("../utils/videoDetails");
test("video details expose only public descriptions and reuse cached requests",async t=>{
 const mock=t.mock.method(axios,"get",async()=>({data:{items:[{status:{privacyStatus:"public"},snippet:{description:"A lesson",extra:"hidden"}}]}}));
 const res={sendStatus:n=>n,json:data=>data};
 const get=id=>details({params:{id}},res);
 assert.equal(await get("bad"),400);
 assert.deepEqual(await get("12345678901"),{description:"A lesson"});
 await get("12345678901");
 assert.equal(mock.mock.callCount(),1);
 mock.mock.mockImplementation(async()=>({data:{items:[{status:{privacyStatus:"private"}}]}}));
 assert.equal(await get("12345678902"),404);
});
