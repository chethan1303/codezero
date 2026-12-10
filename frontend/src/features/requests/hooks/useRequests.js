import { useCallback, useEffect, useState } from 'react'
import {
  createMaintenanceRequest,
  deleteMaintenanceRequest,
  getMaintenanceRequest,
  listMaintenanceRequests,
  updateMaintenanceRequest,
  updateMaintenanceRequestStatus,
} from '../services/maintenanceRequestService.js'

const pageSize = 20

export function useRequests(filters, page) {
  const [requests, setRequests] = useState([])
  const [meta, setMeta] = useState({ page, limit: pageSize, total: 0, pages: 0 })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [refreshVersion, setRefreshVersion] = useState(0)

  const refresh = useCallback(() => {
    setRefreshVersion((version) => version + 1)
  }, [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      setIsLoading(true)
      setError(null)

      listMaintenanceRequests(filters, { page, limit: pageSize })
        .then((result) => {
          if (!active) return
          setRequests(result.requests)
          setMeta(result.meta)
        })
        .catch((requestError) => {
          if (!active) return
          setError(requestError)
        })
        .finally(() => {
          if (active) setIsLoading(false)
        })
    }, filters.query ? 250 : 0)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [filters, page, refreshVersion])

  const create = useCallback(async (values) => {
    const request = await createMaintenanceRequest(values)
    refresh()
    return request
  }, [refresh])

  const update = useCallback(async (id, values) => {
    const request = await updateMaintenanceRequest(id, values)
    refresh()
    return request
  }, [refresh])

  const remove = useCallback(async (id) => {
    await deleteMaintenanceRequest(id)
    refresh()
  }, [refresh])

  const changeStatus = useCallback(async (id, status) => {
    const request = await updateMaintenanceRequestStatus(id, status)
    refresh()
    return request
  }, [refresh])

  const getDetails = useCallback((id) => getMaintenanceRequest(id), [])

  return {
    requests,
    meta,
    isLoading,
    error,
    refresh,
    create,
    update,
    remove,
    changeStatus,
    getDetails,
  }
}