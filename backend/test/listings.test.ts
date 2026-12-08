import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { createPublishedListing, createUser, listingInput, request, resetDatabase, startTestServer, stopTestServer, type TestUser } from "./helpers.ts";

before(startTestServer);
after(stopTestServer);

let townshipId: number;
let owner: TestUser;
let otherOwner: TestUser;
let admin: TestUser;
let guest: TestUser;

beforeEach(async () => {
  ({ townshipId } = await resetDatabase());
  [owner, otherOwner, admin, guest] = await Promise.all([createUser("OWNER", "Thiri Aung"), createUser("OWNER"), createUser("ADMIN"), createUser("GUEST")]);
});

describe("listing create", () => {
  test("an owner creates a draft listing", async () => {
    const res = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    assert.equal(res.status, 201);
    assert.equal(res.body.status, "DRAFT");
    assert.equal(res.body.ownerId, owner.id);
    assert.equal(res.body.amenities, "parking,lift");
    assert.equal(res.body.township.city.slug, "yangon");
  });

  test("guests and anonymous users cannot create listings", async () => {
    assert.equal((await request("POST", "/listings", { body: listingInput(townshipId) })).status, 401);
    assert.equal((await request("POST", "/listings", { token: guest.accessToken, body: listingInput(townshipId) })).status, 403);
  });

  test("invalid listing data is rejected", async () => {
    const res = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId, { title: "Short", price: -5 }) });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  });

  test("an owner cannot create a listing that is already published", async () => {
    const res = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId, { status: "PUBLISHED" }) });
    assert.equal(res.status, 400);
  });

  test("drafts are hidden from the public and from other owners", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    const id = created.body.id;
    assert.equal((await request("GET", `/listings/${id}`)).status, 404);
    assert.equal((await request("GET", `/listings/${id}`, { token: otherOwner.accessToken })).status, 404);
    assert.equal((await request("GET", `/listings/${id}`, { token: owner.accessToken })).status, 200);
    assert.equal((await request("GET", `/listings/${id}`, { token: admin.accessToken })).status, 200);
    assert.equal((await request("GET", "/listings")).body.meta.total, 0);
  });

  test("only the owner or an admin can edit a listing", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    const id = created.body.id;
    assert.equal((await request("PATCH", `/listings/${id}`, { token: otherOwner.accessToken, body: { price: 1 } })).status, 403);
    const edited = await request("PATCH", `/listings/${id}`, { token: owner.accessToken, body: { price: 2000000 } });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.price, 2000000);
  });
});

describe("listing submit and approve", () => {
  test("a draft goes from submit to admin approval to the public search", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    const id = created.body.id;

    const submitted = await request("POST", `/listings/${id}/submit`, { token: owner.accessToken });
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.status, "PENDING");

    const pending = await request("GET", "/admin/listings?status=pending", { token: admin.accessToken });
    assert.deepEqual(pending.body.map((row: { id: string }) => row.id), [id]);

    const approved = await request("POST", `/admin/listings/${id}/approve`, { token: admin.accessToken });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.status, "PUBLISHED");
    assert.ok(approved.body.publishedAt);

    const search = await request("GET", "/listings?city=yangon&purpose=rent");
    assert.equal(search.body.meta.total, 1);
    assert.equal(search.body.data[0].id, id);
  });

  test("a listing that is already pending cannot be submitted again", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    await request("POST", `/listings/${created.body.id}/submit`, { token: owner.accessToken });
    const again = await request("POST", `/listings/${created.body.id}/submit`, { token: owner.accessToken });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, "INVALID_STATUS");
  });

  test("another owner cannot submit someone else's listing", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    const res = await request("POST", `/listings/${created.body.id}/submit`, { token: otherOwner.accessToken });
    assert.equal(res.status, 403);
  });

  test("only admins can approve or reject", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    await request("POST", `/listings/${created.body.id}/submit`, { token: owner.accessToken });
    assert.equal((await request("POST", `/admin/listings/${created.body.id}/approve`, { token: owner.accessToken })).status, 403);
    assert.equal((await request("POST", `/admin/listings/${created.body.id}/reject`, { token: guest.accessToken, body: { reason: "Missing photos" } })).status, 403);
  });

  test("a rejected listing keeps the reason and can be resubmitted", async () => {
    const created = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    const id = created.body.id;
    await request("POST", `/listings/${id}/submit`, { token: owner.accessToken });

    const rejected = await request("POST", `/admin/listings/${id}/reject`, { token: admin.accessToken, body: { reason: "Add photos of the kitchen" } });
    assert.equal(rejected.body.status, "REJECTED");
    assert.equal(rejected.body.rejectReason, "Add photos of the kitchen");

    const resubmitted = await request("POST", `/listings/${id}/submit`, { token: owner.accessToken });
    assert.equal(resubmitted.body.status, "PENDING");
    assert.equal(resubmitted.body.rejectReason, null);
  });

  test("public listings hide owner contact details from anonymous visitors", async () => {
    const id = await createPublishedListing(owner, admin, townshipId);
    const anonymous = await request("GET", `/listings/${id}`);
    assert.equal(anonymous.body.owner.name, "Thiri Aung");
    assert.equal(anonymous.body.owner.phone, undefined);

    const signedIn = await request("GET", `/listings/${id}`, { token: guest.accessToken });
    assert.equal(signedIn.body.owner.phone, "+95 9 0000 0000");
  });

  test("search filters by purpose, type and price", async () => {
    await createPublishedListing(owner, admin, townshipId, { title: "Family house for sale", purpose: "SALE", type: "HOUSE", price: 500000000, rentPeriod: null });
    await createPublishedListing(owner, admin, townshipId, { title: "Small rental apartment", type: "APARTMENT", price: 600000 });
    await createPublishedListing(owner, admin, townshipId, { title: "Large rental condo unit", price: 3000000 });

    assert.equal((await request("GET", "/listings?purpose=sale")).body.meta.total, 1);
    assert.equal((await request("GET", "/listings?type=apartment")).body.meta.total, 1);
    const cheapRentals = await request("GET", "/listings?purpose=rent&maxPrice=1000000");
    assert.deepEqual(cheapRentals.body.data.map((row: { title: string }) => row.title), ["Small rental apartment"]);
  });
});
