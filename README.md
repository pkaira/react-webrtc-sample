# React WebRTC Sample

A browser-to-browser video call demo built with React, TypeScript and Vite.

- Two people open the page, and one enters the other's peer ID to start a call.
- [PeerJS](https://peerjs.com/) and its public server carry the signaling (offer, answer and ICE candidates). The media uses a separate `RTCPeerConnection` managed in `src/Classes/PeerConnection.ts`.
- Up to four cameras can be published, each with its own resolution, plus one microphone.
- Text messages go over an `RTCDataChannel`.
- Call statistics are reported to [watchRTC](https://www.npmjs.com/package/@testrtc/watchrtc-sdk).

## Configuration

Calls are relay-only (`iceTransportPolicy: 'relay'` in `src/Classes/PeerConnection.ts`), so they need a TURN server with valid credentials to connect.

## Scripts

Requires Node 22.22.2+, 24.15+ or 26+.

| Command | What it does |
| --- | --- |
| `npm start` | Dev server at http://localhost:3000 |
| `npm run build` | Type-check, then build to `build/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the tests in watch mode |
| `npm run lint` | Lint with oxlint |
