import { registerNotifyExportSubscriber } from './use-cases/notify-export/notify-export.subscriber'

export function registerExportSubscribers(): void {
  registerNotifyExportSubscriber()
}
