/** Shows the API's own message (JSON:API `detail`) or a generic one. */
export function useApiErrorToast(): (error: unknown) => void {
  const toast = useToast()
  const { t } = useI18n()

  return (error: unknown) => {
    toast.add({ title: apiErrorMessage(error) ?? t('error.generic'), color: 'error' })
  }
}
