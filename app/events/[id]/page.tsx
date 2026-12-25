"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import posthog from "posthog-js"

import Navbar from "../../NavBar"
import Footer from "../../Footer"
import EmptyState, { UnavailableState } from "../../EmptyState"
import { Button } from "../../../components/ui/button"
import EventStuff from "../eventStuff"
import RSVPButton from "../RSVPButton"
import AddToCalendarButton from "../AddToCalendarButton"
import InstagramLinkButton from "../InstagramLinkButton"

import { publicSupabase } from "../../lib/supabase"
import { flyerSrc } from "../../lib/flyer-url"
import { campusLabel } from "../../lib/campus"
import { EVENT_SELECT, organizerName, type EventRow } from "../../lib/events"

type LoadState =
    | { status: "loading" }
    | { status: "missing" }
    | { status: "unavailable" }
    | { status: "loaded"; event: EventRow }

async function fetchEvent(slug: string): Promise<LoadState> {
    const bySlug = await publicSupabase.from("events").select(EVENT_SELECT).eq("slug", slug).maybeSingle()

    if (bySlug.data) {
        return { status: "loaded", event: bySlug.data as EventRow }
    }

    const byShortCode = await publicSupabase
        .from("events")
        .select(EVENT_SELECT)
        .eq("instaShortURL", slug)
        .order("slug", { ascending: true })
        .limit(1)

    if (bySlug.error || byShortCode.error) {
        console.error("Error fetching event:", bySlug.error ?? byShortCode.error)
    }

    const event = byShortCode.data?.[0] as EventRow | undefined

    if (event) {
        return { status: "loaded", event }
    }

    return { status: bySlug.error || byShortCode.error ? "unavailable" : "missing" }
}

export default function EventPage() {

    const params = useParams()
    const slug = params.id as string
    const router = useRouter()

    const [retryCount, setRetryCount] = useState(0)
    const requestKey = `${slug}|${retryCount}`
    const [state, setState] = useState<LoadState & { key: string } | null>(null)
    const current: LoadState = state?.key === requestKey ? state : { status: "loading" }

    useEffect(() => {
        let ignore = false

        fetchEvent(slug).then(next => {
            if (ignore) return
            setState({ ...next, key: requestKey })

            if (next.status === "loaded") {
                const { event } = next
                posthog.capture("event_detail_viewed", {
                    event_id: event.id,
                    event_name: event.name,
                    campus: event.campus,
                    club: organizerName(event),
                })
            }
        })

        return () => { ignore = true }
    }, [slug, requestKey])

    return (

        <div className="flex flex-col min-h-screen w-full bg-zinc-50 text-black">
            <Navbar useCase="non-landing"/>
            <div className="flex-1 flex justify-center p-3 pb-20 md:p-0 md:pb-24">
                <div className="flex flex-col w-full max-w-[1200px] mt-15 px-4 md:px-0">

                    <div className="mb-8">
                        <Button className="bg-[#001E60] hover:bg-[#06357A]" onClick={() => router.push("/events")}>
                            <ArrowLeft/> Back to events
                        </Button>
                    </div>

                    {current.status === "loading" ? (
                        <DetailSkeleton/>
                    ) : current.status === "missing" ? (
                        <EmptyState
                            title="We couldn't find that event"
                            message="The link may be old, or the club took the post down."
                            action={<Button variant="outline" onClick={() => router.push("/events")}>Browse all events</Button>}
                        />
                    ) : current.status === "unavailable" ? (
                        <UnavailableState title="This event is unavailable right now" onRetry={() => setRetryCount(count => count + 1)}/>
                    ) : (
                        <EventDetail event={current.event}/>
                    )}

                </div>
            </div>
            <Footer/>
        </div>

    )
}

function EventDetail({ event }: { event: EventRow }) {
    const displayCampus = campusLabel(event.campus)
    const flyerImageSrc = flyerSrc(event.flyerURL)
    const club = organizerName(event)

    return (
        <div className="flex flex-col md:flex-row gap-6 md:gap-10">

            <div className="w-full max-w-[380px] mx-auto md:mx-0 shrink-0">
                {flyerImageSrc ? (
                    <Image
                        src={flyerImageSrc}
                        alt={`Flyer for ${event.name ?? "this event"}`}
                        width={380}
                        height={475}
                        priority
                        className="w-full h-auto rounded-xl shadow-sm border border-gray-200"
                    />
                ) : (
                    <div className="aspect-[4/5] w-full rounded-xl bg-[#06357A] flex items-center justify-center">
                        <div className="hawk-mark hawk-mark-lg"/>
                    </div>
                )}
            </div>

            <div className="flex flex-col gap-5 min-w-0">
                {club ? (
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#B99C5F]">{club}</span>
                ) : null}
                <h1 className="-mt-3 text-3xl md:text-4xl font-bold text-[#06357A] wrap-break-word">{event.name}</h1>

                {event.description ? (
                    <p className="max-w-[700px] text-gray-700 leading-relaxed">{event.description}</p>
                ) : null}

                {event.startTime ? (
                    <EventStuff
                        startTime={event.startTime}
                        endTime={event.endTime ?? undefined}
                        displayCampus={displayCampus}
                        location={event.location ?? ""}
                        club={club ?? ""}
                        clubId={event.organizers?.id ? String(event.organizers.id) : undefined}
                    />
                ) : null}

                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-center">
                    <RSVPButton eventId={event.id}/>
                    {event.startTime ? (
                        <AddToCalendarButton
                            title={event.name ?? "HawksConnect event"}
                            description={event.description ?? undefined}
                            location={event.location ?? undefined}
                            startTime={event.startTime}
                            endTime={event.endTime ?? undefined}
                        />
                    ) : null}
                    {event.instaShortURL ? (
                        <InstagramLinkButton
                            instaShortURL={event.instaShortURL}
                            club={club ?? undefined}
                            campus={displayCampus}
                        />
                    ) : null}
                </div>
            </div>

        </div>
    )
}

function DetailSkeleton() {
    return (
        <div className="flex flex-col md:flex-row gap-6 md:gap-10 animate-pulse">
            <div className="w-full max-w-[380px] mx-auto md:mx-0 aspect-[4/5] rounded-xl bg-gray-200"/>
            <div className="flex flex-col gap-4 flex-1">
                <div className="h-3 w-40 rounded bg-gray-200"/>
                <div className="h-9 w-3/4 rounded bg-gray-200"/>
                <div className="h-4 w-full max-w-[600px] rounded bg-gray-200"/>
                <div className="h-4 w-2/3 max-w-[500px] rounded bg-gray-200"/>
                <div className="h-10 w-72 rounded bg-gray-200 mt-4"/>
            </div>
        </div>
    )
}
