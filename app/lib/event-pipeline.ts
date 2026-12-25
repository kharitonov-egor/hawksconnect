import { InstagramScraper } from "./apify";
import { CAMPUSES, LLMAnalyzer, type EventInfo } from "./llm";
import { uploadFlyer } from "./flyer-storage";
import { supabaseAdmin } from "./supabase-admin";

export type ScrapedPost = {
    id?: string;
    shortCode?: string;
    displayUrl?: string;
    timestamp?: string;
};

export type InstagramOrganizer = {
    id: number;
    name: string | null;
    location: string | null;
    instagram: string;
};

type Campus = (typeof CAMPUSES)[number];

export async function loadInstagramOrganizers(): Promise<InstagramOrganizer[]> {
    const { data, error } = await supabaseAdmin
        .from("organizers")
        .select("id, name, location, socialLinks")
        .not("socialLinks", "is", null)

    if (error) {
        throw new Error(`Failed to load organizers: ${error.message}`)
    }

    return (data ?? []).flatMap(organizer => {
        const instagram = (organizer.socialLinks as { instagram?: unknown } | null)?.instagram
        return typeof instagram === "string" && instagram
            ? [{ id: organizer.id, name: organizer.name, location: organizer.location, instagram }]
            : []
    })
}

export async function storedShortCodes(organizerId: number): Promise<Set<string>> {
    const { data, error } = await supabaseAdmin
        .from("events")
        .select("instaShortURL")
        .eq("organizer", organizerId)

    if (error) {
        throw new Error(`Failed to load events for organizer ${organizerId}: ${error.message}`)
    }

    return new Set((data ?? []).map(event => event.instaShortURL).filter((code): code is string => !!code))
}

export async function scrapeOrganizer(
    organizer: InstagramOrganizer,
    options: { resultsLimit: number; newerThan: string },
): Promise<ScrapedPost[]> {
    const scraper = new InstagramScraper({
        accountScraped: organizer.instagram,
        resultsLimit: options.resultsLimit,
        onlyPostsNewerThan: options.newerThan,
    })

    return (await scraper.scrape()) as ScrapedPost[]
}

export async function analyzePost(post: ScrapedPost): Promise<EventInfo[]> {
    const llm = new LLMAnalyzer({ passData: post })

    if (!(await llm.eventOrNot())) {
        return []
    }

    return (await llm.extractEvents()).filter(event => event.name && event.startTime)
}

function campusFromOrganizer(location: string | null): Campus | null {
    const normalized = location?.toLowerCase().replace(/[^a-z]/g, "")
    return CAMPUSES.find(campus => campus.replace(/[^a-z]/g, "") === normalized) ?? null
}

const NAME_STOPWORDS = new Set(["the", "and", "for", "with", "club", "event", "meeting"])

function nameTokens(name: string): Set<string> {
    return new Set(
        name.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
            .filter(word => word.length > 2 && !NAME_STOPWORDS.has(word)),
    )
}

// Clubs post a monthly calendar and then a flyer per event, so the same event
// arrives twice under slightly different names ("Chapter Meeting" / "AMSA Chapter Meeting").
export function sameEventName(a: string, b: string): boolean {
    const tokensA = nameTokens(a)
    const tokensB = nameTokens(b)
    if (tokensA.size === 0 || tokensB.size === 0) {
        return a.trim().toLowerCase() === b.trim().toLowerCase()
    }
    const shared = [...tokensA].filter(token => tokensB.has(token)).length
    return shared / Math.min(tokensA.size, tokensB.size) >= 0.75
}

function localDayBounds(startTime: string): [string, string] {
    const offset = startTime.match(/([+-]\d\d:\d\d|Z)$/)?.[1] ?? "-04:00"
    const dayStart = new Date(`${startTime.slice(0, 10)}T00:00:00${offset}`)
    return [dayStart.toISOString(), new Date(dayStart.getTime() + 24 * 60 * 60 * 1000).toISOString()]
}

async function alreadyListed(organizerId: number, event: EventInfo): Promise<boolean> {
    if (!event.startTime || !event.name) {
        return false
    }

    const [dayStart, dayEnd] = localDayBounds(event.startTime)
    const { data } = await supabaseAdmin
        .from("events")
        .select("name, campus")
        .eq("organizer", organizerId)
        .gte("startTime", dayStart)
        .lt("startTime", dayEnd)

    return (data ?? []).some(existing =>
        existing.name &&
        sameEventName(existing.name, event.name ?? "") &&
        sameCampus(existing.campus, event.campus),
    )
}

export function sameCampus(a: string | null, b: string | null): boolean {
    return !a || !b || a === b
}

export async function saveEvents(organizer: InstagramOrganizer, post: ScrapedPost, events: EventInfo[]): Promise<number> {
    if (events.length === 0) {
        return 0
    }

    const shortCode = post.shortCode ?? post.id ?? crypto.randomUUID()
    const flyerPath = post.displayUrl
        ? await uploadFlyer(post.displayUrl, `${organizer.id}/${shortCode}`)
        : null

    let inserted = 0

    for (const [index, event] of events.entries()) {
        if (await alreadyListed(organizer.id, event)) {
            continue
        }

        const { error } = await supabaseAdmin.from("events").insert({
            ...event,
            campus: event.campus ?? campusFromOrganizer(organizer.location),
            organizer: organizer.id,
            instaShortURL: post.shortCode ?? null,
            instagramIDofPost: post.id ?? null,
            flyerURL: flyerPath ?? post.displayUrl ?? null,
            slug: index === 0 ? shortCode : `${shortCode}-${index + 1}`,
        })

        if (error) {
            console.error(`Failed to insert "${event.name}" for organizer ${organizer.id}:`, error.message)
        } else {
            inserted++
        }
    }

    return inserted
}
