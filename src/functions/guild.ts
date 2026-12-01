import { createServerFn } from '@tanstack/react-start'
import { getRoster, refreshRoster } from '../server/guild'

export const fetchRoster = createServerFn({ method: 'GET' }).handler(() => getRoster())

export const forceRosterRefresh = createServerFn({ method: 'POST' }).handler(() => refreshRoster())
