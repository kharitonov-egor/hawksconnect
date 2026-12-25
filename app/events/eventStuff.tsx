"use client"
import moment from 'moment'
import { MapPin, Clock, UserRound, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { formatTimeRange } from '../lib/events'


interface EventStuffProps {
    startTime: string
    endTime?: string
    displayCampus: string
    location: string
    club: string
    clubId?: string
}

export default function EventStuff({startTime, endTime, displayCampus, location, club, clubId} : EventStuffProps) {
    const timeRange = formatTimeRange(startTime, endTime)

    return (
        <div className='flex flex-col gap-5 text-base'>
            <div className='flex flex-col md:flex-row gap-3 md:gap-10'>

                <div className='md:w-75 flex flex-row items-start gap-2'>
                    <Clock color="#06357A" size={18} className='mt-1 shrink-0' />
                    <div className='flex flex-col'>
                        <span>{moment(startTime).format('dddd, MMMM Do')}</span>
                        <span className='text-gray-600'>{timeRange ?? "Time not listed on the flyer"}</span>
                    </div>
                </div>

                {displayCampus || location ? (
                    <div className='md:w-75 flex flex-row items-start gap-2'>
                        <MapPin color="#06357A" size={18} className='mt-1 shrink-0' />
                        <div className='flex flex-col'>
                            {displayCampus ? <span>{displayCampus}</span> : null}
                            {location ? <span className='text-gray-600'>{location}</span> : null}
                        </div>
                    </div>
                ) : null}

            </div>

            <div className='flex flex-row items-start gap-2'>
                <UserRound color="#06357A" size={18} className='mt-1 shrink-0' />
                {clubId ? (
                    <Link
                        href={`/clubs/${clubId}`}
                        className='group inline-flex items-center gap-1 font-semibold text-[#06357A] underline decoration-[#B99C5F] decoration-2 underline-offset-4 hover:decoration-[#06357A]'
                    >
                        Organized by {club}
                        <ChevronRight size={16} className='transition-transform group-hover:translate-x-0.5'/>
                    </Link>
                ) : (
                    <span>{club ? `Organized by ${club}` : "Organizer not listed"}</span>
                )}
            </div>
        </div>

    )
}
