import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const { peers } = vi.hoisted(() => ({
  peers: [] as { id: string; handlers: Record<string, (arg: unknown) => void>; connect: ReturnType<typeof vi.fn> }[],
}))

vi.mock('peerjs', () => ({
  Peer: class {
    handlers: Record<string, (arg: unknown) => void> = {}
    connect = vi.fn(() => ({ on: vi.fn() }))
    constructor(public id: string) {
      peers.push(this)
    }
    on(event: string, handler: (arg: unknown) => void) {
      this.handlers[event] = handler
    }
  },
}))

vi.mock('@testrtc/watchrtc-sdk', () => ({ default: { init: vi.fn(), setConfig: vi.fn() } }))

const devices = [
  { deviceId: 'cam-1', kind: 'videoinput', label: 'Front camera' },
  { deviceId: 'mic-1', kind: 'audioinput', label: 'Built-in microphone' },
  { deviceId: 'spk-1', kind: 'audiooutput', label: 'Built-in speaker' },
]

beforeEach(() => {
  peers.length = 0
  vi.resetModules()
  vi.stubGlobal('navigator', {
    ...window.navigator,
    userAgent: window.navigator.userAgent,
    mediaDevices: {
      enumerateDevices: vi.fn().mockResolvedValue(devices),
      getUserMedia: vi.fn().mockRejectedValue(new Error('no camera in tests')),
    },
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const renderApp = async () => {
  const { default: App } = await import('./App')
  render(<App />)
  await screen.findByText('Front camera')
}

test('lists the available camera, microphone and speaker', async () => {
  await renderApp()
  expect(screen.getByText('Front camera')).toBeTruthy()
  expect(await screen.findByText('Built-in microphone')).toBeTruthy()
  expect(await screen.findByText('Built-in speaker')).toBeTruthy()
})

test('shows the short peer id and calls the full id of the peer entered', async () => {
  await renderApp()
  const [peer] = peers
  const [prefix, suffix] = peer.id.split('-')
  const callButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Call' })
  expect(callButton.disabled).toBe(true)

  act(() => peer.handlers.open(peer.id))
  expect(screen.getByLabelText<HTMLInputElement>('Peer ID').value).toBe(prefix)

  fireEvent.change(screen.getByLabelText('Call Peer'), { target: { value: '1234' } })
  expect(callButton.disabled).toBe(false)
  await act(async () => fireEvent.click(callButton))
  expect(peer.connect).toHaveBeenCalledWith(`1234-${suffix}`)
})
