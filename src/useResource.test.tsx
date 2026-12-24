import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useResource } from './useResource'

describe('useResource', () => {
  it('ignores an answer that arrives after a newer question was asked', async () => {
    let answerFirst: (value: string) => void = () => {}
    const first = () => new Promise<string>((resolve) => { answerFirst = resolve })
    const second = () => Promise.resolve('this week')
    const onAuthLost = vi.fn()
    const { result, rerender } = renderHook(({ loader }) => useResource(loader, onAuthLost), {
      initialProps: { loader: first },
    })

    rerender({ loader: second })
    await waitFor(() => expect(result.current.data).toBe('this week'))
    await act(async () => answerFirst('today'))

    expect(result.current.data).toBe('this week')
    expect(result.current.loading).toBe(false)
  })
})
