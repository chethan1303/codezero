import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftIcon, ArrowUpRightIcon, RefreshCwIcon, SearchIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AdminLayout } from '@/features/admin/components/AdminLayout'
import { getAdminRooms } from '@/features/admin/services/adminService'

function ErrorMessage({ children }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {children}
    </p>
  )
}

function RoomCard({ room, onSelectRoom }) {
  const totalCount = room.totalCount ?? 0

  return (
    <button
      type="button"
      onClick={() => onSelectRoom(room.roomNumber)}
      aria-label={`View all ${totalCount} problems in room ${room.roomNumber}`}
      className="group w-full rounded-2xl border bg-card p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Room</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight">{room.roomNumber}</h3>
        </div>
        <ArrowUpRightIcon
          aria-hidden="true"
          className="size-4 text-muted-foreground transition group-hover:text-foreground"
        />
      </div>
      <div className="mt-5 flex items-end gap-2">
        <span className="text-3xl font-semibold tabular-nums">{totalCount}</span>
        <span className="pb-1 text-sm text-muted-foreground">
          {totalCount === 1 ? 'request' : 'requests'}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        <span>{room.countsByStatus?.Open ?? 0} open</span>
        <span>{room.countsByStatus?.['In Progress'] ?? 0} in progress</span>
        <span>{room.countsByStatus?.Resolved ?? 0} resolved</span>
        <span>{room.countsByStatus?.Closed ?? 0} closed</span>
      </div>
    </button>
  )
}

export function AdminRoomsPage() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('total')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [rooms, setRooms] = useState([])
  const roomsRequestKey = JSON.stringify([filter, search, sort, refreshVersion])
  const [roomsLoadedKey, setRoomsLoadedKey] = useState(null)
  const roomsLoading = roomsLoadedKey !== roomsRequestKey
  const [roomsError, setRoomsError] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let active = true
    getAdminRooms({ filter, search, sort })
      .then((result) => {
        if (active) {
          setRooms(result.rooms ?? [])
          setRoomsError('')
        }
      })
      .catch((error) => {
        if (active) setRoomsError(error.message)
      })
      .finally(() => {
        if (active) setRoomsLoadedKey(roomsRequestKey)
      })
    return () => {
      active = false
    }
  }, [filter, search, sort, refreshVersion, roomsRequestKey])

  return (
    <AdminLayout title="Room reports">
      <main className="flex flex-1 flex-col gap-6 p-4 py-6 lg:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Button
              variant="ghost"
              className="-ml-2 mb-3"
              onClick={() => navigate('/admin')}
            >
              <ArrowLeftIcon className="mr-2 size-4" />
              Dashboard overview
            </Button>
            <h2 className="text-2xl font-semibold tracking-tight">Room reports</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a room to review all problems reported there.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setRefreshVersion((version) => version + 1)}
            aria-label="Refresh room reports"
          >
            <RefreshCwIcon className="mr-2 size-4" />
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="room-search">
              Search room number
            </label>
            <div className="relative w-full sm:w-56">
              <SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="room-search"
                className="pl-9"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search rooms"
              />
            </div>
            <label className="sr-only" htmlFor="room-filter">
              Room activity filter
            </label>
            <select
              id="room-filter"
              className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All rooms</option>
              <option value="active">Rooms with active problems</option>
            </select>
            <label className="sr-only" htmlFor="room-sort">
              Sort rooms
            </label>
            <select
              id="room-sort"
              className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="total">Most requests</option>
              <option value="urgent">Most urgent</option>
              <option value="recent">Most recent</option>
            </select>
          </div>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {roomsLoading ? 'Loading rooms...' : `${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}`}
          </p>
        </div>

        <ErrorMessage>{roomsError}</ErrorMessage>

        {roomsLoading ? (
          <div className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground" role="status">
            Loading room reports...
          </div>
        ) : rooms.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {rooms.map((room) => (
              <RoomCard
                key={room.roomNumber}
                room={room}
                onSelectRoom={(roomNumber) =>
                  navigate(`/admin/rooms/${encodeURIComponent(roomNumber)}`)
                }
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
            No rooms match these filters.
          </div>
        )}
      </main>
    </AdminLayout>
  )
}
