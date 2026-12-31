import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

test('removes a camera selector as soon as Remove is clicked', async () => {
  await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  expect(await screen.findByLabelText('Video Camera 2')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  expect(screen.queryByLabelText('Video Camera 2')).toBeNull()
  expect(screen.getByLabelText('Video Camera 1')).toBeTruthy()
})

test('shows every received chat message as soon as it arrives', async () => {
  const connections: { ondatachannel?: (event: unknown) => void }[] = []
  vi.stubGlobal('RTCPeerConnection', class {
    ondatachannel?: (event: unknown) => void
    constructor() {
      connections.push(this)
    }
  })
  await renderApp()
  const [peer] = peers
  await act(async () => {
    peer.handlers.open(peer.id)
    peer.handlers.connection({ on: vi.fn() })
  })
  const channel: { label: string; onmessage?: (event: unknown) => void } = { label: 'send-1234' }
  connections[0].ondatachannel?.({ channel })

  act(() => channel.onmessage?.({ data: 'first' }))
  expect(screen.getByDisplayValue('first')).toBeTruthy()
  act(() => channel.onmessage?.({ data: 'second' }))
  expect(screen.getByDisplayValue('first')).toBeTruthy()
  expect(screen.getByDisplayValue('second')).toBeTruthy()
})

test('sends each selected camera once a call connects', async () => {
  const sideCamera = { deviceId: 'cam-2', kind: 'videoinput', label: 'Side camera' }
  vi.mocked(navigator.mediaDevices.enumerateDevices).mockResolvedValue([...devices, sideCamera] as MediaDeviceInfo[])
  vi.mocked(navigator.mediaDevices.getUserMedia).mockImplementation(async (constraints) => {
    const { deviceId } = constraints!.video as { deviceId: { exact: string } }
    const track = { kind: 'video', id: deviceId.exact }
    return { id: `stream-${deviceId.exact}`, getTracks: () => [track] } as unknown as MediaStream
  })
  const sent: string[] = []
  const createOffer = vi.fn().mockResolvedValue({})
  vi.stubGlobal('RTCPeerConnection', class {
    createOffer = createOffer
    addTrack = (track: MediaStreamTrack) => sent.push(track.id)
    getTransceivers = () => sent.map(() => ({ receiver: { track: { kind: 'video' } } }))
    addTransceiver = vi.fn()
    createDataChannel = () => ({})
    setLocalDescription = async () => {}
  })
  await renderApp()
  const [peer] = peers
  act(() => peer.handlers.open(peer.id))

  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  const secondCamera = await screen.findByLabelText('Video Camera 2')
  await waitFor(() => expect(secondCamera.textContent).toBe('Front camera'))
  fireEvent.mouseDown(secondCamera)
  fireEvent.click(screen.getByRole('option', { name: 'Side camera' }))

  const connection: Record<string, () => void> = {}
  peer.connect.mockReturnValue({ on: (event: string, handler: () => void) => { connection[event] = handler }, send: vi.fn() })
  fireEvent.change(screen.getByLabelText('Call Peer'), { target: { value: '1234' } })
  fireEvent.click(screen.getByRole('button', { name: 'Call' }))
  await act(async () => connection.open())

  await waitFor(() => expect(createOffer).toHaveBeenCalledTimes(1))
  expect(sent).toEqual(['cam-1', 'cam-2'])
  expect(screen.getByLabelText('Video Camera 2').textContent).toBe('Side camera')
})

test('keeps a removed camera removed when its device list arrives late', async () => {
  await renderApp()
  let finishListing: (list: MediaDeviceInfo[]) => void = () => {}
  vi.mocked(navigator.mediaDevices.enumerateDevices).mockReturnValue(new Promise((resolve) => { finishListing = resolve }))
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))

  await act(async () => finishListing(devices as MediaDeviceInfo[]))
  expect(screen.queryByLabelText('Video Camera 2')).toBeNull()
})

test('can still receive audio and video when the caller has no working camera', async () => {
  const reserved: string[] = []
  const createOffer = vi.fn().mockResolvedValue({})
  vi.stubGlobal('RTCPeerConnection', class {
    createOffer = createOffer
    getTransceivers = () => []
    addTransceiver = (kind: string) => reserved.push(kind)
    createDataChannel = () => ({})
    setLocalDescription = async () => {}
  })
  await renderApp()
  const [peer] = peers
  const connection: Record<string, () => void> = {}
  peer.connect.mockReturnValue({ on: (event: string, handler: () => void) => { connection[event] = handler }, send: vi.fn() })
  act(() => peer.handlers.open(peer.id))
  fireEvent.change(screen.getByLabelText('Call Peer'), { target: { value: '1234' } })
  fireEvent.click(screen.getByRole('button', { name: 'Call' }))
  await act(async () => connection.open())

  await waitFor(() => expect(createOffer).toHaveBeenCalledTimes(1))
  expect(reserved).toEqual(['audio', 'video', 'video', 'video', 'video'])
})
