"use client"

import Image from "next/image"
import Link from "next/link"
import moment from "moment"
import { CalendarDays, Clock, MapPin } from "lucide-react"
import posthog from "posthog-js"

import { flyerSrc } from "@/app/lib/flyer-url"
import { campusLabel } from "@/app/lib/campus"
import { eventHref, formatTimeRange, organizerName, type EventRow } from "@/app/lib/events"

interface EventProps {
    event: EventRow
}

export default function Event({ event }: EventProps) {
    const flyerImageSrc = flyerSrc(event.flyerURL)
    const club = organizerName(event)
    const title = event.name ?? "Untitled event"
    const where = [campusLabel(event.campus), event.location].filter(Boolean).join(" · ")
    const start = event.startTime ? moment(event.startTime) : null
    const timeRange = event.startTime ? formatTimeRange(event.startTime, event.endTime) : null

    return (
        <Link
            href={eventHref(event)}
            onClick={() => posthog.capture("event_find_out_more_clicked", {
                event_title: title,
                campus: event.campus,
                club,
            })}
            className="group flex flex-row sm:flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden transition-all duration-150 hover:shadow-md hover:-translate-y-0.5"
        >
            <div className="relative w-28 shrink-0 self-start sm:w-full aspect-[4/5] bg-[#06357A] overflow-hidden">
                {flyerImageSrc ? (
                    <Image
                        src={flyerImageSrc}
                        alt={`Flyer for ${title}`}
                        fill
                        sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 112px"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/50">
                        <CalendarDays className="size-8 sm:size-12"/>
                        <div className="hawk-mark"/>
                    </div>
                )}

                {start ? (
                    <div className="hidden sm:block absolute top-3 left-3 bg-white rounded-lg px-2.5 py-1 text-center shadow-md leading-tight">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[#B99C5F]">{start.format("MMM")}</div>
                        <div className="text-xl font-bold text-[#06357A]">{start.format("D")}</div>
                    </div>
                ) : null}
            </div>

            <div className="flex flex-col gap-1.5 sm:gap-2 p-3 sm:p-4 flex-1 min-w-0">
                {club ? (
                    <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-[#B99C5F] line-clamp-1">{club}</span>
                ) : null}

                <h3 className="font-semibold text-base sm:text-lg leading-snug text-[#06357A] line-clamp-2">{title}</h3>

                <div className="mt-auto pt-1 flex flex-col gap-1 sm:gap-1.5 text-[13px] sm:text-sm text-gray-600">
                    {start ? (
                        <span className="flex items-center gap-1.5">
                            <Clock size={14} className="shrink-0 text-[#06357A]"/>
                            {start.format("ddd, MMM D")}{timeRange ? ` · ${timeRange}` : ""}
                        </span>
                    ) : null}
                    {where ? (
                        <span className="flex items-center gap-1.5">
                            <MapPin size={14} className="shrink-0 text-[#06357A]"/>
                            <span className="line-clamp-1">{where}</span>
                        </span>
                    ) : null}
                </div>
            </div>
        </Link>
    )
}

export function EventCardSkeleton() {
    return (
        <div className="flex flex-row sm:flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse">
            <div className="w-28 shrink-0 sm:w-full aspect-[4/5] bg-gray-200"/>
            <div className="flex flex-col gap-2.5 p-3 sm:p-4 flex-1">
                <div className="h-3 w-1/3 rounded bg-gray-200"/>
                <div className="h-5 w-3/4 rounded bg-gray-200"/>
                <div className="h-3.5 w-1/2 rounded bg-gray-200"/>
            </div>
        </div>
    )
}
