"use client"
import { CalendarDays, CalendarX2, Search, X } from 'lucide-react'
import NavBar from "../NavBar"
import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import CampusChoice, { campuses } from "./campusChoice"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import UpcomingPastChoice from "./UpcomingPastChoice"
import Footer from "../Footer"
import posthog from "posthog-js"
import Event, { EventCardSkeleton } from "./event"
import { EVENT_SELECT, organizerName, startOfToday, type EventRow } from "../lib/events"

interface EventsResult {
    key: string
    events: EventRow[]
    failed: boolean
}

async function fetchEvents(selectedCampuses: string[], timeframe: string): Promise<Omit<EventsResult, "key">> {
    if (selectedCampuses.length === 0) {
        return { events: [], failed: false }
    }

    let query = supabase.from("events").select(EVENT_SELECT)

    if (selectedCampuses.length < campuses.length) {
        query = query.in("campus", selectedCampuses)
    }

    const today = startOfToday()
    const { data, error } = timeframe === "upcoming"
        ? await query.gte("startTime", today).order("startTime", { ascending: true })
        : await query.lt("startTime", today).order("startTime", { ascending: false })

    if (error) {
        console.error("Error fetching events:", error)
        return { events: [], failed: true }
    }

    return { events: (data ?? []) as EventRow[], failed: false }
}

export default function App() {

    const [selectedCampuses, setSelectedCampuses] = useState<string[]>(campuses.map(campus => campus.value));
    const [selectedUpcoming, setSelectedUpcoming] = useState<string>("upcoming");
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [result, setResult] = useState<EventsResult | null>(null);
    const [retryCount, setRetryCount] = useState(0);

    const requestKey = `${selectedCampuses.join(",")}|${selectedUpcoming}|${retryCount}`
    const loading = result?.key !== requestKey

    useEffect(() => {
        let ignore = false

        fetchEvents(selectedCampuses, selectedUpcoming).then(({ events, failed }) => {
            if (ignore) return
            setResult({ key: requestKey, events, failed })
            posthog.capture("event_searched", {
                campuses: selectedCampuses,
                time_filter: selectedUpcoming,
                results_count: events.length,
            })
        })

        return () => { ignore = true }
    }, [selectedCampuses, selectedUpcoming, requestKey]);

    const filteredEvents = useMemo(() => {
        const events = result?.events ?? []
        const query = searchQuery.trim().toLowerCase()
        if (!query) return events

        return events.filter(event =>
            event.name?.toLowerCase().includes(query) ||
            organizerName(event)?.toLowerCase().includes(query) ||
            event.location?.toLowerCase().includes(query)
        )
    }, [result, searchQuery])

    const timeframeLabel = selectedUpcoming === "upcoming" ? "upcoming" : "past"

    return (
        <div className="flex flex-col min-h-screen w-full bg-zinc-50 text-black">
            <NavBar useCase="events"/>
            <div className="flex-1 flex justify-center p-3 pb-20 md:p-0 md:pb-24">
                <div className="flex flex-col w-full max-w-[1200px] mt-15 px-4 md:px-0">

                    <div className='flex flex-col gap-1 mb-6 md:mb-8'>
                        <div className='flex flex-row gap-2 items-center'>
                            <CalendarDays color="#06357A" size={30} className="md:w-[35px] md:h-[35px]"/>
                            <h2 className="text-2xl md:text-3xl lg:text-4xl font-semibold">Events</h2>
                        </div>
                        <p className="text-gray-500">
                            Every club event across Hillsborough College, pulled from club Instagram posts.
                        </p>
                    </div>

                    <div className='flex flex-col md:flex-row gap-3 mb-6'>
                        <div className='relative flex-1'>
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by event, club, or room..."
                                className="pl-9 h-9 bg-white"
                            />
                        </div>

                        <div className='flex flex-col sm:flex-row gap-3'>
                            <CampusChoice
                                selectedValues={selectedCampuses}
                                onSelectedValuesChange={setSelectedCampuses}
                            />

                            <UpcomingPastChoice
                                selectedValues={selectedUpcoming}
                                onSelectedValuesChangeUpcoming={setSelectedUpcoming}
                            />
                        </div>
                    </div>

                    {!loading && !result?.failed && filteredEvents.length > 0 ? (
                        <p className="text-sm text-gray-500 mb-4">
                            {filteredEvents.length} {timeframeLabel} {filteredEvents.length === 1 ? "event" : "events"}
                        </p>
                    ) : null}

                    {loading ? (
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'>
                            {Array.from({ length: 6 }, (_, i) => <EventCardSkeleton key={i}/>)}
                        </div>
                    ) : result?.failed ? (
                        <EmptyState
                            title="Couldn't load events"
                            message="Something went wrong on our end. Give it another try."
                            action={<Button onClick={() => setRetryCount(count => count + 1)} className="bg-[#001E60] hover:bg-[#06357A]">Try again</Button>}
                        />
                    ) : selectedCampuses.length === 0 ? (
                        <EmptyState
                            title="No campus selected"
                            message="Pick at least one campus to see its events."
                        />
                    ) : filteredEvents.length === 0 && searchQuery.trim() ? (
                        <EmptyState
                            title={`Nothing matches "${searchQuery.trim()}"`}
                            message={`Try a different search, or clear it to see all ${timeframeLabel} events.`}
                            action={
                                <Button variant="outline" onClick={() => setSearchQuery("")}>
                                    <X/> Clear search
                                </Button>
                            }
                        />
                    ) : filteredEvents.length === 0 ? (
                        <EmptyState
                            title={`No ${timeframeLabel} events here yet`}
                            message={selectedUpcoming === "upcoming"
                                ? "Clubs haven't announced anything new for these campuses. New flyers show up here as soon as they're posted."
                                : "Nothing has happened on these campuses yet."}
                            action={selectedUpcoming === "upcoming" ? (
                                <Button variant="outline" onClick={() => setSelectedUpcoming("past")}>See past events</Button>
                            ) : null}
                        />
                    ) : (
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'>
                            {filteredEvents.map(event => <Event key={event.id} event={event}/>)}
                        </div>
                    )}

                </div>
            </div>
            <Footer/>
        </div>
    )
}

function EmptyState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
    return (
        <div className="flex flex-col items-center text-center gap-3 py-16 px-6 bg-white rounded-xl border border-dashed border-gray-300">
            <CalendarX2 size={36} className="text-[#06357A]/60"/>
            <h3 className="text-lg font-semibold text-[#06357A]">{title}</h3>
            <p className="text-gray-500 max-w-[420px]">{message}</p>
            {action ? <div className="mt-2">{action}</div> : null}
        </div>
    )
}
