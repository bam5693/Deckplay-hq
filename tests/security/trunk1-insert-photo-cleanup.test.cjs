"use strict";
// Focused T1 seller publication cleanup regression. No real storage/database calls.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8");
const start = source.indexOf("async function uploadPhotos(");
const end = source.indexOf("async function sendCollectorEmailForSource(", start);
assert.ok(start > 0 && end > start, "T1 photo helpers must be present");
const helpers = source.slice(start, end);

function fixture({failUploadAt = 0, failRemove = false} = {}) {
 const calls = {uploads: [], removes: []};
 let uuid = 0;
 const context = {
  currentUser: {id: "seller-a"}, listingAccountVersion: 7,
  crypto: {randomUUID: () => "photo-" + (++uuid)},
  prepareListingPhoto: async file => file,
  console: {warn() {}},
  supabaseClient: {storage: {from: bucket => {
   assert.equal(bucket, "listing-images");
   return {
    upload: async key => {
     calls.uploads.push(key);
     return {error: failUploadAt === calls.uploads.length ? new Error("upload failed") : null};
    },
    getPublicUrl: key => ({data: {publicUrl: "https://images.example/" + key}}),
    remove: async keys => {
     calls.removes.push([...keys]);
     return {error: failRemove ? new Error("cleanup denied") : null};
    }
   };
  }}}
 };
 vm.createContext(context);
 vm.runInContext(helpers + "\nthis.actions={uploadPhotos,cleanupRejectedListingPhotos}", context);
 return {calls, context, ...context.actions};
}

const photos = [{name: "front.jpg", type: "image/jpeg"}, {name: "back.jpg", type: "image/jpeg"}];

test("successful upload returns only generated owner paths and URLs, no cleanup", async () => {
 const f = fixture();
 const result = await f.uploadPhotos(photos, "seller-a");
 assert.equal(result.urls.length, 2);
 assert.deepEqual(Array.from(result.paths), ["seller-a/photo-1.jpg", "seller-a/photo-2.jpg"]);
 assert.equal(f.calls.removes.length, 0);
});

test("definitive insert rejection cleans only this attempt's exact photos", async () => {
 const f = fixture();
 const uploaded = await f.uploadPhotos(photos, "seller-a");
 await f.cleanupRejectedListingPhotos(uploaded.paths, "seller-a", 7);
 assert.deepEqual(f.calls.removes, [["seller-a/photo-1.jpg", "seller-a/photo-2.jpg"]]);
});

test("failed second upload still rolls back the first successful object", async () => {
 const f = fixture({failUploadAt: 2});
 await assert.rejects(f.uploadPhotos(photos, "seller-a"), /upload failed/);
 assert.deepEqual(f.calls.removes, [["seller-a/photo-1.jpg"]]);
});

test("account change blocks cleanup instead of touching another seller's storage", async () => {
 const f = fixture();
 f.context.currentUser = {id: "seller-b"};
 await assert.rejects(f.cleanupRejectedListingPhotos(["seller-a/photo-1.jpg"], "seller-a", 7), /Account changed/);
 assert.equal(f.calls.removes.length, 0);
});

test("cleanup failure gives a support action rather than false success", async () => {
 const f = fixture({failRemove: true});
 await assert.rejects(f.cleanupRejectedListingPhotos(["seller-a/photo-1.jpg"], "seller-a", 7), /Contact support/);
 assert.equal(f.calls.removes.length, 1);
});

test("unknown insert/transport outcome is fail-closed and never cleans potentially published photos", () => {
 assert.match(source, /if\(!\/\^\(\?:\[0-9A-Z\]\{5\}\|PGRST\\d\{3\}\)\$\/\.test\(String\(error\.code\|\|""\)\)\)/);
 assert.match(source, /insertAttempted&&!serverRejected/);
 assert.match(source, /insertAcknowledged\?"Your listing was published, but the marketplace could not refresh/);
 assert.match(source, /uploaded photos were not deleted/);
 assert.match(source, /await cleanupRejectedListingPhotos\(uploaded\.paths,userId,accountVersion\)/);
});
