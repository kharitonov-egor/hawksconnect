"use client"

import { useParams, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowLeft, Instagram, MapPin } from "lucide-react"
import NavBar from "../../NavBar"
import Footer from "../../Footer"
import EmptyState, { UnavailableState } from "../../EmptyState"
import { Button } from "@/components/ui/button"
import { publicSupabase } from "../../lib/supabase"
import { campusLabel } from "../../lib/campus"
import { EVENT_SELECT, type EventRow } from "../../lib/events"
import Event, { EventCardSkeleton } from "../../events/event"
import FollowButton from "../FollowButton"

interface Club {
    id: number
    name: string | null
    description: string | null
    type: string | null
    location: string | null
    socialLinks: { instagram?: string } | null
}

const POSTGRES_INVALID_ID = "22P02"

function instagramHandle(url: string): string {
    const handle = url.replace(/\/+$/, "").split("/").pop()
    return handle ? `@${handle}` : "Instagram"
}

export default function ClubDetailPage() {
    const params = useParams()
    const router = useRouter()
    const clubId = params.id as string

    const [club, setClub] = useState<Club | null>(null)
    const [events, setEvents] = useState<EventRow[] | null>(null)
    const [problem, setProblem] = useState<"missing" | "unavailable" | null>(null)
    const [eventsFailed, setEventsFailed] = useState(false)
    const [retryCount, setRetryCount] = useState(0)
    const retry = () => setRetryCount(count => count + 1)

    useEffect(() => {
        const load = async () => {
            const { data: clubData, error: clubError } = await publicSupabase
                .from("organizers")
                .select("*")
                .eq("id", clubId)
                .maybeSingle()

            if (clubError || !clubData) {
                const unavailable = clubError !== null && clubError.code !== POSTGRES_INVALID_ID
                if (unavailable) console.error("Error fetching club:", clubError)
                setProblem(unavailable ? "unavailable" : "missing")
                return
            }
            setProblem(null)
            setClub(clubData as Club)

            const { data: eventData, error: eventError } = await publicSupabase
                .from("events")
                .select(EVENT_SELECT)
                .eq("organizer", clubId)
                .order("startTime", { ascending: false, nullsFirst: false })

            if (eventError) {
                console.error("Error fetching club events:", eventError)
            }
            setEventsFailed(!!eventError)
            setEvents((eventData ?? []) as EventRow[])
        }
        load()
    }, [clubId, retryCount])

    if (!club) {
        return (
            <div className="flex flex-col min-h-screen w-full bg-zinc-50 text-black">
                <NavBar useCase="clubs"/>
                <div className="flex-1 flex items-center justify-center p-4">
                    {problem === "unavailable" ? (
                        <UnavailableState title="This club is unavailable right now" onRetry={retry}/>
                    ) : problem === "missing" ? (
                        <EmptyState
                            title="We couldn't find that club"
                            message="The link may be old, or the club is no longer listed."
                            action={<Button variant="outline" onClick={() => router.push("/clubs")}>Browse all clubs</Button>}
                        />
                    ) : (
                        <h2 className="text-gray-500">Loading club...</h2>
                    )}
                </div>
                <Footer/>
            </div>
        )
    }

    const instagram = club.socialLinks?.instagram
    const campus = campusLabel(club.location)

    return (
        <div className="flex flex-col min-h-screen w-full bg-zinc-50 text-black">
            <NavBar useCase="clubs"/>
            <div className="flex-1 flex justify-center px-3 pt-3 pb-20 md:px-0 md:pt-0 md:pb-24">
                <div className="flex flex-col w-full max-w-[1200px] mt-15 px-4 md:px-0">

                    <div className="mb-8">
                        <Button className="bg-[#001E60] hover:bg-[#06357A]" onClick={() => router.back()}>
                            <ArrowLeft/> Back
                        </Button>
                    </div>

                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 md:p-8 mb-8">
                        <span className="text-xs font-medium text-[#B99C5F] uppercase tracking-wide">
                            {club.type?.trim().replace("_", " ") || "Organization"}
                        </span>
                        <h1 className="text-3xl md:text-4xl font-bold text-[#06357A] mt-1 mb-3">{club.name?.trim()}</h1>
                        {club.description ? (
                            <p className="text-gray-600 max-w-[700px] mb-4">{club.description}</p>
                        ) : null}

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 text-sm text-gray-600">
                            {campus ? (
                                <span className="flex items-center gap-1.5">
                                    <MapPin size={16} color="#06357A"/> {campus}
                                </span>
                            ) : null}
                            {instagram ? (
                                <a
                                    href={instagram}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 font-medium text-[#06357A] hover:underline underline-offset-4 w-fit"
                                >
                                    <Instagram size={16}/> {instagramHandle(instagram)}
                                </a>
                            ) : null}
                        </div>

                        <div className="mt-5">
                            <FollowButton organizerId={club.id}/>
                        </div>
                    </div>

                    <h2 className="text-xl font-semibold text-[#06357A] mb-4">Events by {club.name?.trim()}</h2>

                    {events === null ? (
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'>
                            {Array.from({ length: 3 }, (_, i) => <EventCardSkeleton key={i}/>)}
                        </div>
                    ) : eventsFailed ? (
                        <UnavailableState title="This club's events are unavailable right now" onRetry={retry}/>
                    ) : events.length === 0 ? (
                        <h2 className='text-center text-gray-500 py-10'>No events from this club yet.</h2>
                    ) : (
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'>
                            {events.map(event => <Event key={event.id} event={event}/>)}
                        </div>
                    )}

                </div>
            </div>
            <Footer/>
        </div>
    )
}
