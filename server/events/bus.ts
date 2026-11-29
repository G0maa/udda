import { useEventBus } from '~~/layers/platform/server/lib/events/bus'

/** The app's single bus, shared with feature layers. Event definitions live next to their use case. */
export const events = useEventBus()
