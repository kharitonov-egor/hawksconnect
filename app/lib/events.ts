import moment from "moment"

export interface EventRow {
    id: number
    name: string | null
    description: string | null
    startTime: string | null
    endTime: string | null
    campus: string | null
    location: string | null
    flyerURL: string | null
    instaShortURL: string | null
    slug: string | null
    organizer: number | null
    organizers: { id: number; name: string | null } | null
}

export const EVENT_SELECT = "*, organizers(id, name)"

export function eventHref(event: EventRow): string {
    return `/events/${event.slug ?? event.instaShortURL ?? event.id}`
}

export function organizerName(event: EventRow): string | null {
    return event.organizers?.name?.trim() || null
}

export function startOfToday(): string {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return today.toISOString()
}

// Flyers with a date but no time are stored at local midnight with no end time.
export function hasTimeOfDay(startTime: string, endTime?: string | null): boolean {
    return !!endTime || moment(startTime).format("HH:mm") !== "00:00"
}

export function formatTimeRange(startTime: string, endTime?: string | null): string | null {
    if (!hasTimeOfDay(startTime, endTime)) {
        return null
    }

    const start = moment(startTime)
    const startLabel = start.minutes() === 0 ? start.format("h A") : start.format("h:mm A")

    if (!endTime) {
        return startLabel
    }

    const end = moment(endTime)
    const endLabel = end.minutes() === 0 ? end.format("h A") : end.format("h:mm A")
    const sameMeridiem = start.format("A") === end.format("A")

    return sameMeridiem
        ? `${startLabel.replace(/ [AP]M$/, "")} - ${endLabel}`
        : `${startLabel} - ${endLabel}`
}
