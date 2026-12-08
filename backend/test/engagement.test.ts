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
let listingId: string;

beforeEach(async () => {
  ({ townshipId } = await resetDatabase());
  [owner, otherOwner, admin, guest] = await Promise.all([createUser("OWNER"), createUser("OWNER"), createUser("ADMIN"), createUser("GUEST", "Ko Zaw")]);
  listingId = await createPublishedListing(owner, admin, townshipId);
});

describe("favorites", () => {
  test("a user can save, list and remove a favorite", async () => {
    assert.equal((await request("PUT", `/listings/${listingId}/favorite`, { token: guest.accessToken })).status, 204);
    // Saving twice is idempotent.
    assert.equal((await request("PUT", `/listings/${listingId}/favorite`, { token: guest.accessToken })).status, 204);

    const favorites = await request("GET", "/me/favorites", { token: guest.accessToken });
    assert.equal(favorites.status, 200);
    assert.deepEqual(favorites.body.map((row: { listingId: string }) => row.listingId), [listingId]);

    const detail = await request("GET", `/listings/${listingId}`, { token: guest.accessToken });
    assert.equal(detail.body.isFavorite, true);
    const search = await request("GET", "/listings", { token: guest.accessToken });
    assert.equal(search.body.data[0].isFavorite, true);

    assert.equal((await request("DELETE", `/listings/${listingId}/favorite`, { token: guest.accessToken })).status, 204);
    assert.deepEqual((await request("GET", "/me/favorites", { token: guest.accessToken })).body, []);
  });

  test("favorites are private to each user", async () => {
    await request("PUT", `/listings/${listingId}/favorite`, { token: guest.accessToken });
    assert.deepEqual((await request("GET", "/me/favorites", { token: otherOwner.accessToken })).body, []);
  });

  test("favoriting requires sign-in", async () => {
    assert.equal((await request("PUT", `/listings/${listingId}/favorite`)).status, 401);
  });

  test("unpublished listings cannot be favorited", async () => {
    const draft = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    const res = await request("PUT", `/listings/${draft.body.id}/favorite`, { token: guest.accessToken });
    assert.equal(res.status, 404);
  });
});

describe("inquiries", () => {
  const message = "Is this condo still available next month?";

  test("a user sends an inquiry and the owner receives it", async () => {
    const sent = await request("POST", `/listings/${listingId}/inquiries`, { token: guest.accessToken, body: { message } });
    assert.equal(sent.status, 201);
    assert.equal(sent.body.name, "Ko Zaw");
    assert.equal(sent.body.senderId, guest.id);
    assert.equal(sent.body.isRead, false);

    const mine = await request("GET", "/me/inquiries/sent", { token: guest.accessToken });
    assert.deepEqual(mine.body.map((row: { id: string }) => row.id), [sent.body.id]);

    const received = await request("GET", "/me/inquiries/received", { token: owner.accessToken });
    assert.deepEqual(received.body.map((row: { id: string }) => row.id), [sent.body.id]);
    assert.deepEqual((await request("GET", "/me/inquiries/received", { token: otherOwner.accessToken })).body, []);
  });

  test("the owner can mark an inquiry read, but other users cannot", async () => {
    const sent = await request("POST", `/listings/${listingId}/inquiries`, { token: guest.accessToken, body: { message } });
    assert.equal((await request("PATCH", `/inquiries/${sent.body.id}/read`, { token: otherOwner.accessToken, body: {} })).status, 403);
    const read = await request("PATCH", `/inquiries/${sent.body.id}/read`, { token: owner.accessToken, body: {} });
    assert.equal(read.status, 200);
    assert.equal(read.body.isRead, true);
    const unread = await request("PATCH", `/inquiries/${sent.body.id}/read`, { token: owner.accessToken, body: { isRead: false } });
    assert.equal(unread.body.isRead, false);
  });

  test("owners cannot inquire about their own listing", async () => {
    const res = await request("POST", `/listings/${listingId}/inquiries`, { token: owner.accessToken, body: { message } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "SELF_INQUIRY");
  });

  test("inquiries need sign-in, a published listing and a real message", async () => {
    assert.equal((await request("POST", `/listings/${listingId}/inquiries`, { body: { message } })).status, 401);
    assert.equal((await request("POST", `/listings/${listingId}/inquiries`, { token: guest.accessToken, body: { message: "Hi" } })).status, 400);

    const draft = await request("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId) });
    assert.equal((await request("POST", `/listings/${draft.body.id}/inquiries`, { token: guest.accessToken, body: { message } })).status, 404);
  });

  test("guests cannot read the received-inquiries inbox", async () => {
    assert.equal((await request("GET", "/me/inquiries/received", { token: guest.accessToken })).status, 403);
  });
});
