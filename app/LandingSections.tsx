"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, CalendarCheck, Instagram, ScanText } from "lucide-react"

import { publicSupabase } from "./lib/supabase"
import { EVENT_SELECT, startOfToday, type EventRow } from "./lib/events"
import Event from "./events/event"

const steps = [
    {
        Icon: Instagram,
        title: "Clubs post like they always do",
        body: "Student organizations keep announcing events on Instagram. Nobody has to fill out a form or learn a new tool.",
    },
    {
        Icon: ScanText,
        title: "AI reads every flyer",
        body: "New posts are checked automatically. The date, time, campus, and room come straight off the flyer image.",
    },
    {
        Icon: CalendarCheck,
        title: "Students see it all in one place",
        body: "Browse by campus, RSVP, and add events to your calendar, without following thirty different accounts.",
    },
]

export default function LandingSections() {
    const [upcoming, setUpcoming] = useState<EventRow[]>([])

    useEffect(() => {
        publicSupabase
            .from("events")
            .select(EVENT_SELECT)
            .gte("startTime", startOfToday())
            .order("startTime", { ascending: true })
            .limit(3)
            .then(({ data }) => setUpcoming((data ?? []) as EventRow[]))
    }, [])

    return (
        <>
            {upcoming.length > 0 ? (
                <section className="w-full flex justify-center bg-zinc-50 py-16 md:py-24 px-4">
                    <div className="w-full max-w-[1200px] flex flex-col gap-8">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wide text-[#B99C5F]">Coming up</span>
                                <h2 className="text-3xl md:text-4xl font-bold text-[#06357A]">Happening soon</h2>
                            </div>
                            <Link href="/events" className="group inline-flex items-center gap-1.5 font-semibold text-[#06357A] hover:underline underline-offset-4">
                                See all events
                                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5"/>
                            </Link>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {upcoming.map(event => <Event key={event.id} event={event}/>)}
                        </div>
                    </div>
                </section>
            ) : null}

            <section className="w-full flex justify-center bg-white py-16 md:py-24 px-4">
                <div className="w-full max-w-[1200px] flex flex-col gap-10">
                    <div className="flex flex-col gap-2 text-center items-center">
                        <span className="text-xs font-semibold uppercase tracking-wide text-[#B99C5F]">How it works</span>
                        <h2 className="text-3xl md:text-4xl font-bold text-[#06357A]">From flyer to feed, automatically</h2>
                        <div className="hawk-mark hawk-mark-lg mt-2"/>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {steps.map(({ Icon, title, body }, index) => (
                            <div key={title} className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-zinc-50 p-6">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center justify-center size-11 rounded-lg bg-[#06357A] text-white">
                                        <Icon size={22}/>
                                    </div>
                                    <span className="text-3xl font-bold text-[#06357A]/15">0{index + 1}</span>
                                </div>
                                <h3 className="text-lg font-semibold text-[#06357A]">{title}</h3>
                                <p className="text-gray-600 leading-relaxed">{body}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </>
    )
}
