import { NextResponse } from "next/server";
import { analyzePost, loadInstagramOrganizers, saveEvents, scrapeOrganizer, storedShortCodes } from "@/app/lib/event-pipeline";

export async function GET() {

    try {

        const organizers = await loadInstagramOrganizers()

        let insertedCount = 0

        for (const organizer of organizers) {

            const stored = await storedShortCodes(organizer.id)
            const firstScrape = stored.size === 0

            const posts = await scrapeOrganizer(organizer, {
                resultsLimit: firstScrape ? 30 : 7,
                newerThan: firstScrape ? "2 months" : "4 hours",
            })

            for (const post of posts) {

                if (post.shortCode && stored.has(post.shortCode)) {
                    continue
                }

                insertedCount += await saveEvents(organizer, post, await analyzePost(post))

            }

        }

        return NextResponse.json({ inserted: insertedCount });

    } catch (e) {
        return NextResponse.json({ error: (e as Error).message }, { status: 500 });

    }
}
