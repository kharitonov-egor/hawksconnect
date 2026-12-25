"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarCheck } from 'lucide-react'
import NavBar from "../NavBar"
import Footer from "../Footer"
import { UnavailableState } from "../EmptyState"
import { Button } from "@/components/ui/button"
import { supabase } from "../lib/supabase"
import { isAuthUnavailable } from "../lib/auth-errors"
import Event, { EventCardSkeleton } from "../events/event"
import { EVENT_SELECT, type EventRow } from "../lib/events"

const LOAD_TIMEOUT_MS = 8000

interface RSVPRow {
    event_id: number
    events: EventRow | null
}

export default function MyEventsPage() {
    const router = useRouter()
    const [events, setEvents] = useState<EventRow[] | null>(null)
    const [failed, setFailed] = useState(false)
    const [retryCount, setRetryCount] = useState(0)

    useEffect(() => {
        const timeout = setTimeout(() => setFailed(true), LOAD_TIMEOUT_MS)

        const load = async () => {
            const { data: { user }, error: authError } = await supabase.auth.getUser()

            if (isAuthUnavailable(authError)) {
                setFailed(true)
                return
            }

            if (!user) {
                router.push("/login")
                return
            }

            const { data, error } = await supabase
                .from("rsvps")
                .select(`event_id, events(${EVENT_SELECT})`)
                .eq("user_id", user.id)

            if (error) {
                console.error("Error fetching RSVPs:", error)
                setFailed(true)
                return
            }

            const rsvpEvents = ((data ?? []) as unknown as RSVPRow[])
                .map(row => row.events)
                .filter((event): event is EventRow => event !== null)
                .sort((a, b) => new Date(a.startTime ?? 0).getTime() - new Date(b.startTime ?? 0).getTime())

            setFailed(false)
            setEvents(rsvpEvents)
        }
        load().finally(() => clearTimeout(timeout))

        return () => clearTimeout(timeout)
    }, [router, retryCount])

    return (
        <div className="flex flex-col min-h-screen w-full bg-zinc-50 text-black">
            <NavBar useCase="my-events"/>
            <div className="flex-1 flex justify-center px-3 pt-3 pb-20 md:px-0 md:pt-0 md:pb-24">
                <div className="flex flex-col w-full max-w-[1200px] mt-15 px-4 md:px-0">

                    <div className='flex flex-row gap-2 items-center mb-6 md:mb-10'>
                        <CalendarCheck color="#06357A" size={30} className="md:w-[35px] md:h-[35px]"/>
                        <h2 className="text-2xl md:text-3xl lg:text-4xl font-semibold">My Events</h2>
                    </div>

                    {failed ? (
                        <UnavailableState title="Your events are unavailable right now" onRetry={() => setRetryCount(count => count + 1)}/>
                    ) : events === null ? (
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'>
                            {Array.from({ length: 3 }, (_, i) => <EventCardSkeleton key={i}/>)}
                        </div>
                    ) : events.length === 0 ? (
                        <div className='flex flex-col items-center gap-4 py-16 bg-white rounded-xl border border-dashed border-gray-300'>
                            <h2 className='text-center text-gray-500'>You haven&apos;t RSVP&apos;d to any events yet.</h2>
                            <Button
                                onClick={() => router.push("/events")}
                                className="bg-[#001E60] hover:bg-[#06357A]"
                            >
                                Browse Events
                            </Button>
                        </div>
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
