import type { ReactNode } from "react"
import { CalendarX2 } from "lucide-react"
import { Button } from "@/components/ui/button"

interface EmptyStateProps {
    title: string
    message: string
    action?: ReactNode
}

export default function EmptyState({ title, message, action }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center text-center gap-3 py-16 px-6 bg-white rounded-xl border border-dashed border-gray-300">
            <CalendarX2 size={36} className="text-[#06357A]/60"/>
            <h2 className="text-lg font-semibold text-[#06357A]">{title}</h2>
            <p className="text-gray-500 max-w-[420px]">{message}</p>
            {action ? <div className="mt-2">{action}</div> : null}
        </div>
    )
}

export function UnavailableState({ title, onRetry }: { title: string; onRetry: () => void }) {
    return (
        <EmptyState
            title={title}
            message="We can't reach our database. Nothing is lost, so check back in a little while."
            action={<Button variant="outline" onClick={onRetry}>Check again</Button>}
        />
    )
}
