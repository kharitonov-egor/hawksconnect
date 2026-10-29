// One-off backfill: npx tsx scripts/backfill-events.ts --since 2026-10-01 [--limit 15] [--budget 3] [--dry-run]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { parseArgs } from "node:util"
import { loadEnvConfig } from "@next/env"

loadEnvConfig(process.cwd())

const { values } = parseArgs({
    options: {
        since: { type: "string" },
        limit: { type: "string", default: "15" },
        budget: { type: "string", default: "3" },
        cache: { type: "string", default: "/tmp/hawksconnect-backfill/posts.json" },
        concurrency: { type: "string", default: "4" },
        "dry-run": { type: "boolean", default: false },
    },
})

if (!values.since) {
    throw new Error("--since YYYY-MM-DD is required")
}

const since = values.since
const resultsLimit = Number(values.limit)
const budgetUsd = Number(values.budget)
const concurrency = Number(values.concurrency)

async function openRouterUsage(): Promise<number> {
    const response = await fetch("https://openrouter.ai/api/v1/key", {
        headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    })
    const body = (await response.json()) as { data?: { usage?: number } }
    return body.data?.usage ?? 0
}

async function runPool<T>(items: T[], worker: (item: T) => Promise<void>): Promise<void> {
    const queue = [...items]
    await Promise.all(
        Array.from({ length: concurrency }, async () => {
            for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
                await worker(item)
            }
        }),
    )
}

async function main() {
    const pipeline = await import("../app/lib/event-pipeline")
    type ScrapedPost = Awaited<ReturnType<typeof pipeline.scrapeOrganizer>>[number]

    const organizers = await pipeline.loadInstagramOrganizers()
    console.log(`${organizers.length} organizers with Instagram`)

    const postsByOrganizer: Record<string, ScrapedPost[]> = existsSync(values.cache)
        ? JSON.parse(readFileSync(values.cache, "utf8"))
        : {}

    const toScrape = organizers.filter(organizer => !postsByOrganizer[organizer.id])
    await runPool(toScrape, async organizer => {
        try {
            postsByOrganizer[organizer.id] = await pipeline.scrapeOrganizer(organizer, { resultsLimit, newerThan: since })
            console.log(`scraped ${organizer.name?.trim()}: ${postsByOrganizer[organizer.id].length} posts`)
        } catch (e) {
            console.error(`scrape failed for ${organizer.name?.trim()}:`, (e as Error).message)
        }
    })

    mkdirSync(dirname(values.cache), { recursive: true })
    writeFileSync(values.cache, JSON.stringify(postsByOrganizer))

    const sinceTime = new Date(since).getTime()
    const work: { organizer: (typeof organizers)[number]; post: ScrapedPost }[] = []

    for (const organizer of organizers) {
        const stored = await pipeline.storedShortCodes(organizer.id)
        for (const post of postsByOrganizer[organizer.id] ?? []) {
            const postedAt = post.timestamp ? new Date(post.timestamp).getTime() : 0
            if (postedAt >= sinceTime && !(post.shortCode && stored.has(post.shortCode))) {
                work.push({ organizer, post })
            }
        }
    }

    console.log(`${work.length} new posts since ${since}`)

    if (values["dry-run"]) {
        return
    }

    const startUsage = await openRouterUsage()
    let processed = 0
    let inserted = 0
    let overBudget = false

    await runPool(work, async ({ organizer, post }) => {
        if (overBudget) {
            return
        }
        try {
            const events = await pipeline.analyzePost(post)
            const saved = await pipeline.saveEvents(organizer, post, events)
            inserted += saved
            if (saved > 0) {
                console.log(`+${saved} from ${organizer.name?.trim()} (${post.shortCode}): ${events.map(event => event.name).join(", ")}`)
            }
        } catch (e) {
            console.error(`analyze failed for ${post.shortCode}:`, (e as Error).message)
        }

        processed++
        if (processed % 10 === 0) {
            const spent = (await openRouterUsage()) - startUsage
            console.log(`${processed}/${work.length} posts, ${inserted} events, $${spent.toFixed(3)} OpenRouter`)
            if (spent > budgetUsd) {
                overBudget = true
                console.error(`stopping: OpenRouter spend $${spent.toFixed(2)} passed the $${budgetUsd} budget`)
            }
        }
    })

    const spent = (await openRouterUsage()) - startUsage
    console.log(`done: ${processed} posts, ${inserted} events inserted, $${spent.toFixed(3)} OpenRouter`)
}

main().catch(e => {
    console.error(e)
    process.exit(1)
})
