import { describe, expect, it, vi } from 'vitest'
import { EventBus } from './EventBus'

describe('transaction notification batches', () => {
  it('discards failed nested notifications while preserving the enclosing batch', () => {
    const bus = new EventBus()
    const listener = vi.fn()
    bus.on('shopUpdated', listener)
    bus.batch(() => {
      bus.emit('shopUpdated', { isOpen: true })
      expect(() =>
        bus.batch(
          () => {
            bus.emit('shopUpdated', { isOpen: false })
            bus.batch(() => bus.emit('shopUpdated', { isOpen: false }))
            throw new Error('rollback')
          },
          { discardOnError: true }
        )
      ).toThrow('rollback')
      expect(listener).not.toHaveBeenCalled()
      bus.emit('shopUpdated', { isOpen: true })
    })
    expect(listener.mock.calls).toEqual([
      [{ isOpen: true }],
      [{ isOpen: true }],
    ])
    expect(bus.isBusy).toBe(false)
  })

  it('publishes a successful transactional batch once after settlement', () => {
    const bus = new EventBus()
    const listener = vi.fn()
    bus.on('shopUpdated', listener)
    const result = bus.batch(
      () => {
        bus.emit('shopUpdated', { isOpen: true })
        expect(listener).not.toHaveBeenCalled()
        return 'settled'
      },
      { discardOnError: true }
    )
    expect(result).toBe('settled')
    expect(listener).toHaveBeenCalledExactlyOnceWith({ isOpen: true })
    expect(bus.isBusy).toBe(false)
  })
})
