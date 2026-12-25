import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/fetch/route";
import { serviceCalls } from "./fakes";

const SECRET = "test-secret";

function callRoute(authorization?: string, query = "") {
    return GET(new NextRequest(`http://localhost/api/fetch${query}`, {
        headers: authorization === undefined ? {} : { authorization },
    }));
}

beforeEach(() => {
    serviceCalls.length = 0;
    process.env.CRON_SECRET = SECRET;
    process.env.APIFY_KEY = "fake";
    process.env.OPENROUTER_API_KEY = "fake";
});

const strangers: [string, string | undefined, string?][] = [
    ["no credentials", undefined],
    ["an empty header", ""],
    ["the wrong secret", "Bearer wrong-secret"],
    ["the secret without the Bearer scheme", SECRET],
    ["the secret in the URL", undefined, `?secret=${SECRET}&CRON_SECRET=${SECRET}`],
];

for (const [name, authorization, query] of strangers) {
    test(`refuses a caller with ${name}`, async () => {
        const response = await callRoute(authorization, query);

        assert.equal(response.status, 401);
        assert.deepEqual(serviceCalls, []);
    });
}

for (const unset of [undefined, ""]) {
    test(`refuses everyone when CRON_SECRET is ${unset === undefined ? "missing" : "empty"}`, async () => {
        if (unset === undefined) {
            delete process.env.CRON_SECRET;
        } else {
            process.env.CRON_SECRET = unset;
        }

        for (const authorization of [undefined, "Bearer", "Bearer ", "Bearer undefined"]) {
            assert.equal((await callRoute(authorization)).status, 401);
        }
        assert.deepEqual(serviceCalls, []);
    });
}

test("starts the scrape for a caller with the secret", async () => {
    const response = await callRoute(`Bearer ${SECRET}`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { inserted: 0 });

    const scrapes = serviceCalls.filter(call => call.service === "apify");
    assert.equal(scrapes.length, 1);
    assert.deepEqual((scrapes[0].input as { username: string[] }).username, ["https://www.instagram.com/chess"]);
});
