import type { ContractInputs, ContractOutputs } from '#shared/app.contract'

export type ContactCreateInput = ContractInputs['contacts']['create']
export type ContactUpdateInput = ContractInputs['contacts']['update']
export type ContactDetailDto = ContractOutputs['contacts']['get']
export type ContactIndexItemDto = ContractOutputs['contacts']['list']['items'][number]
