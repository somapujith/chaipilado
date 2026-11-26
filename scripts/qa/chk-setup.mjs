import { makeCreator } from './chk-lib.mjs';
const c = await makeCreator();
console.log(JSON.stringify({ handle: c.handle, cookie: c.cookie }));
