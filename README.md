# YT-DLP Command Builder

An Android app that builds **yt-dlp commands for Instagram links** and prepares them to run in Termux.

**The app does not download media.** yt-dlp and FFmpeg do the actual work in Termux. The app does not log in to Instagram or check link availability.

[Download the latest APK](https://github.com/BlackWare-AI/YT-DLP-Command-Builder/releases/latest)

## Quick start

<details>
<summary>Show setup and usage</summary>

1. Install the APK on Android 10 or later and install [Termux](https://termux.dev/).
2. Make sure yt-dlp works in Termux. Install FFmpeg for merging, cutting, and frame extraction.
3. Add Instagram Story, Reels, or post links.
4. Choose an engine:
   - **Normal:** uses yt-dlp from Termux PATH.
   - **Experimental:** uses [0xvd/yt-dlp-exp](https://github.com/0xvd/yt-dlp-exp), a fork of [yt-dlp](https://github.com/yt-dlp/yt-dlp) maintained by **0xvd**. Installed at `$HOME/yt-dlp-0xvd/bin/yt-dlp`.
5. Choose a download mode; adjust item positions or video cuts if needed.
6. Check the download folder and optional `cookies.txt` path in **Advanced settings**.
7. Tap **Copy**, paste the command into Termux, and run it.

The app stores the cookies path only; it never reads the file contents. Successfully copied commands appear in History.

</details>

## Download modes

<details>
<summary>Show available modes</summary>

| Mode | Result |
| --- | --- |
| **Full Video** | Video with audio |
| **Video Only** | Video stream only |
| **Audio Only** | Audio extraction |
| **Clip Only** | First second as a silent clip |
| **Single Frame** | One JPG frame |
| **Clip + Frame** | First-second clip and a JPG from the same download |

Clips are saved in `SClip/`; JPG frames are saved in `Frame/`. Frame modes require FFmpeg.

</details>

## Features

- Batch Instagram links, clean supported URLs, and remove duplicates offline.
- Optional item selection, multiple video cuts, and configurable download settings.
- Link Notes, copied-command history, daily notes, and TXT / JSON export.
- AMOLED-friendly interface and optional GitHub release updater.

## Notes and backups

<details>
<summary>Show details</summary>

Link Notes and History are stored locally. TXT export includes commands and notes; JSON export backs up settings, drafts, selections, notes, and history. Cookies file contents are never included.

</details>

## Requirements

- Android 10 or newer and [Termux](https://termux.dev/).
- A working [yt-dlp](https://github.com/yt-dlp/yt-dlp) installation or the configured experimental fork.
- [FFmpeg](https://ffmpeg.org/) for merging, cutting, and frame extraction.

## Build from source

<details>
<summary>Show build commands</summary>

Requirements: JDK 17, Android SDK 35, and Node.js.

```sh
npm ci
node --test tests/engine.test.cjs
npm run web
npm test
gradle :app:assembleDebug :app:lintDebug
```

Package: `com.blackware.ytdlpcommandbuilder`. Release builds use the GitHub Actions signing workflow.

</details>

## Important notes

Download availability depends on Instagram, the link, the selected yt-dlp engine, and your cookies/session. Commands must be run manually in Termux. This independent project is not affiliated with Instagram or the yt-dlp maintainers; only download content you are authorized to access.
