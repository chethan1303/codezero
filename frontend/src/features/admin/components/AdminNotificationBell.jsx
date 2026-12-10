import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellIcon } from 'lucide-react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import {
  listAdminNotifications,
  markAdminNotificationRead,
} from '@/features/admin/services/adminService'

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

export function AdminNotificationBell() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function refreshNotifications() {
      try {
        const result = await listAdminNotifications()
        if (active) {
          setNotifications(result.notifications ?? [])
          setUnreadCount(result.unreadCount ?? 0)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }

    refreshNotifications()
    const interval = window.setInterval(refreshNotifications, 30_000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  async function openNotification(notification) {
    setError('')
    try {
      await markAdminNotificationRead(notification.id)
      setNotifications((current) => current.map((item) => (
        item.id === notification.id ? { ...item, unread: false } : item
      )))
      if (notification.unread) {
        setUnreadCount((current) => Math.max(0, current - 1))
      }
      navigate(
        `/admin/rooms/${encodeURIComponent(notification.roomNumber)}?requestId=${encodeURIComponent(notification.requestId)}`,
      )
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={`Admin notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
          />
        }
      >
        <BellIcon />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 text-destructive-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Problem reminders</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {error && (
          <p role="alert" className="px-2 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
        {notifications.length ? (
          notifications.map((notification) => (
            <DropdownMenuItem
              key={notification.id}
              onClick={() => openNotification(notification)}
              className="items-start whitespace-normal py-2"
            >
              <span
                aria-hidden="true"
                className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.unread ? 'bg-primary' : 'bg-muted-foreground/30'}`}
              />
              <span className="grid gap-1">
                <span className="font-medium">
                  Room {notification.roomNumber}: {notification.requestTitle}
                </span>
                <span className="text-xs text-muted-foreground">
                  Still {notification.status.toLowerCase()} · reminded after {notification.reminderAfterHours}h
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(notification.createdAt)}
                </span>
              </span>
            </DropdownMenuItem>
          ))
        ) : (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            No problem reminders yet.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
