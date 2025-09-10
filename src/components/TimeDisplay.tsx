import React from 'react'
import { formatTime } from '@/utils/timeUtils'

interface TimeDisplayProps {
  totalTime: number
  isActive: boolean
  currentSessionStart: number | null
}

export const TimeDisplay: React.FC<TimeDisplayProps> = ({
  totalTime,
  isActive,
  currentSessionStart
}) => {
  const [currentTime, setCurrentTime] = React.useState(0)

  React.useEffect(() => {
    let interval: NodeJS.Timeout | null = null

    if (isActive && currentSessionStart) {
      interval = setInterval(() => {
        const now = Date.now()
        const sessionTime = now - currentSessionStart
        setCurrentTime(totalTime + sessionTime)
      }, 100) // Update every 100ms for smooth display
    } else {
      setCurrentTime(totalTime)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isActive, currentSessionStart, totalTime])

  return (
    <div className={`text-2xl font-mono font-bold px-2 py-1 rounded ${
      isActive ? 'text-green-600 bg-green-100' : 'text-gray-600 bg-gray-100'
    }`}>
      {formatTime(currentTime)}
    </div>
  )
}