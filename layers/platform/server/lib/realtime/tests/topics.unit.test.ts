import { describe, expect, it } from 'vitest'
import type { UserUuid } from '../../../../shared/user.uuid'
import { addRealtimeTopics, useRealtimeTopics } from '../topics'

const user = { uuid: 'u1' as UserUuid, sub: 's1', email: null, permissions: ['a'] }

describe('realtime topics', () => {
  it('merges the topics of every resolver without duplicates', () => {
    addRealtimeTopics(value => [`user.${value.uuid}.one`, 'shared'])
    addRealtimeTopics(value => (value.permissions.includes('a') ? [`user.${value.uuid}.two`, 'shared'] : []))

    expect(useRealtimeTopics()(user)).toEqual(['user.u1.one', 'shared', 'user.u1.two'])
  })
})
