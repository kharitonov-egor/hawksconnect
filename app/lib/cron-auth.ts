import { createHash, timingSafeEqual } from "node:crypto";

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export function hasCronSecret(request: Request): boolean {
    const secret = process.env.CRON_SECRET;

    if (!secret) {
        console.error("CRON_SECRET is not set, so every scrape request is refused");
        return false;
    }

    return timingSafeEqual(
        sha256(request.headers.get("authorization") ?? ""),
        sha256(`Bearer ${secret}`),
    );
}
