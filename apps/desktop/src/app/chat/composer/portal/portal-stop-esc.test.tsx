// @vitest-environment jsdom
import { AssistantRuntimeProvider, useExternalStoreRuntime } from '@assistant-ui/react'
import type { ThreadMessageLike } from '@assistant-ui/react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/i18n'
import { $shellChoice } from '@/store/shell-variant'

import { ChatBar } from '../index'
import type { ChatBarState } from '../types'

const state: ChatBarState = {
  model: { canSwitch: false, model: '', provider: '' },
  tools: { enabled: false, label: '' },
  voice: { enabled: true, active: false }
}

function Harness({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  const runtime = useExternalStoreRuntime({
    convertMessage: (message: ThreadMessageLike) => message,
    isRunning: false,
    messages: [] as ThreadMessageLike[],
    onNew: async () => {}
  })

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <MemoryRouter>
        <I18nProvider configClient={null} initialLocale="en">
          <ChatBar busy={busy} disabled={false} gateway={null} onCancel={onCancel} onSubmit={vi.fn(async () => true)} state={state} />
        </I18nProvider>
      </MemoryRouter>
    </AssistantRuntimeProvider>
  )
}

const editor = () => screen.getByRole('textbox', { name: 'Message Hermes' })
const announcement = () =>
  window.document.querySelector('[data-slot="portal-composer-live-region"]')?.textContent ?? ''

beforeEach(() => {
  $shellChoice.set(true)
})

afterEach(() => {
  cleanup()
  $shellChoice.set(null)
})

describe('Escape and the running turn', () => {
  it('announces "Stopped" from the shared halt path when Escape cancels a busy turn', () => {
    const onCancel = vi.fn()

    render(<Harness busy onCancel={onCancel} />)
    fireEvent.keyDown(editor(), { key: 'Escape' })

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(announcement()).toBe('Stopped')
  })
})

describe('Portal composer IME placeholder', () => {
  it.each(['cancel', 'commit', 'blur'])('hides the hint during composition followed by %s', async outcome => {
    const { container } = render(<Harness busy={false} onCancel={vi.fn()} />)
    const input = editor()
    const placeholder = () => container.querySelector('[data-slot="portal-composer-placeholder"]')

    expect(placeholder()).toBeTruthy()

    fireEvent.compositionStart(input)
    expect(placeholder()).toBeNull()

    input.textContent = '你好'
    fireEvent.input(input, { isComposing: true })
    expect(placeholder()).toBeNull()

    if (outcome !== 'commit') {
      input.textContent = ''
    }
    if (outcome === 'blur') {
      fireEvent.blur(input)
    } else {
      fireEvent.compositionEnd(input, { data: input.textContent })
    }

    if (outcome === 'commit') {
      expect(input.textContent).toBe('你好')
      await waitFor(() => expect(placeholder()).toBeNull())
    } else {
      expect(placeholder()).toBeTruthy()
    }
  })
})
