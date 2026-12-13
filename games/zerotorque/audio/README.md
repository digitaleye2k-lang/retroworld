# ZEROTORQUE — Custom Radio Audio Directory

Place your own original or AI-generated music files inside the matching station folder below:

- `rush-fm/` — Aggressive racing anthems & phonk
- `night-drive/` — Synthwave & retro electronic
- `drift-radio/` — Brazilian phonk & drift music
- `speedline/` — Drum and bass & high-energy electronic
- `underground/` — Dark techno & electronic
- `coastline/` — Chill house & relaxed driving
- `rock-revolt/` — Electronic rock & alternative rock
- `neon-radio/` — Cyberpunk & futuristic electronic

## Supported Formats
- **MP3** (`.mp3`) — recommended for wide compatibility and small streaming size
- **OGG** (`.ogg`) — Vorbis / Opus where supported by the browser
- **WAV** (`.wav`) — uncompressed audio

## How to Register New Songs
1. Copy your audio file into the target folder, e.g.:
   `/public/audio/rush-fm/apex-surge.mp3`
2. Open `src/data/radioCatalog.ts` and either replace a placeholder entry (`isPlaceholder: false`) or add a new track object pointing to `/audio/rush-fm/apex-surge.mp3`.
3. Alternatively, use the in-game **Import Songs** button inside the expanded Radio Player to load local `.mp3`, `.ogg`, or `.wav` tracks directly into any station for the current session.

*(Do not expect placeholder entries marked `isPlaceholder: true` to play until a real audio file is placed at their path.)*
