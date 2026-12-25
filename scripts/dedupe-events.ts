// Removes near-duplicate events: npx tsx scripts/dedupe-events.ts [--apply]
// Same club, same Eastern day, same campus, and matching names. Keeps the row from the
// post that announced the fewest events (a single flyer beats a monthly calendar).
import { parseArgs } from "node:util"
import { loadEnvConfig } from "@next/env"

loadEnvConfig(process.cwd())

const { values } = parseArgs({ options: { apply: { type: "boolean", default: false } } })

interface Row {
    id: number
    name: string | null
    organizer: number | null
    campus: string | null
    startTime: string | null
    endTime: string | null
    instaShortURL: string | null
    created_at: string
}

const easternDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" })

async function main() {
    const { supabaseAdmin } = await import("../app/lib/supabase-admin")
    const { sameCampus, sameEventName } = await import("../app/lib/event-pipeline")

    const { data, error } = await supabaseAdmin
        .from("events")
        .select("id, name, organizer, campus, startTime, endTime, instaShortURL, created_at")
    if (error) throw new Error(error.message)

    const rows = (data ?? []) as Row[]
    const eventsPerPost = new Map<string, number>()
    for (const row of rows) {
        if (row.instaShortURL) {
            eventsPerPost.set(row.instaShortURL, (eventsPerPost.get(row.instaShortURL) ?? 0) + 1)
        }
    }

    const rank = (row: Row) => [
        row.instaShortURL ? eventsPerPost.get(row.instaShortURL) ?? 1 : 99,
        row.endTime ? 0 : 1,
        new Date(row.created_at).getTime(),
    ]
    const better = (a: Row, b: Row) => {
        const [ra, rb] = [rank(a), rank(b)]
        for (let i = 0; i < ra.length; i++) {
            if (ra[i] !== rb[i]) return ra[i] < rb[i]
        }
        return a.id < b.id
    }

    const groups = new Map<string, Row[]>()
    for (const row of rows) {
        if (!row.organizer || !row.startTime || !row.name) continue
        const key = `${row.organizer}|${easternDay.format(new Date(row.startTime))}`
        groups.set(key, [...(groups.get(key) ?? []), row])
    }

    const toDelete: { drop: Row; keep: Row }[] = []
    for (const group of groups.values()) {
        const kept: Row[] = []
        for (const row of [...group].sort((a, b) => (better(a, b) ? -1 : 1))) {
            const keeper = kept.find(k => sameEventName(k.name ?? "", row.name ?? "") && sameCampus(k.campus, row.campus))
            if (keeper) {
                toDelete.push({ drop: row, keep: keeper })
            } else {
                kept.push(row)
            }
        }
    }

    for (const { drop, keep } of toDelete) {
        console.log(`drop #${drop.id} "${drop.name}" (${drop.instaShortURL})  keep #${keep.id} "${keep.name}" (${keep.instaShortURL})`)
    }
    console.log(`${toDelete.length} duplicates of ${rows.length} events`)

    if (!values.apply || toDelete.length === 0) return

    const { error: deleteError } = await supabaseAdmin
        .from("events")
        .delete()
        .in("id", toDelete.map(({ drop }) => drop.id))
    if (deleteError) throw new Error(deleteError.message)
    console.log(`deleted ${toDelete.length}`)
}

main().catch(e => {
    console.error(e)
    process.exit(1)
})
