# Morse Trainer

A browser app for practising Morse code, both receiving (copying by ear) and sending (keying it yourself). It is built around the Morse test of the Indian amateur radio licence exam (ASOC, General grade): a 200-character plain-language passage at 8 words per minute, five minutes each of receiving and sending.

Site: https://decoded-cipher.github.io/morse-trainer/

![Send practice with live decoding and a timing tape](docs/screenshot-send.png)

## What's in it

- **Learn:** one character at a time, both ways: see a letter and key it with dot and dash buttons, or hear it and name it. Hints show until you learn a character; you start with three and a new one joins as you learn them, with progress lights across the top. Letters, figures and exam punctuation.
- **Receive:** random five-character groups (or just the letters you've reached in Learn) at your chosen speed with Farnsworth spacing, checked character by character. Characters you miss come up more often.
- **Send:** straight key (spacebar or touch) or iambic paddles (modes A and B), with sidetone, live decoding and a timing tape against ideal timing.
- **Q codes:** all 30 Q codes in the ASOC syllabus, both ways, learned a few at a time, plus callsign and contact (QSO) copying.
- **Exam:** a mock of the ASOC Morse test, marked with its rule: 5 errors or fewer, or one full minute without an error.
- **Chart:** the text-to-Morse converter from the original app, and a tap-to-hear chart of every character.

It fits on one screen on phones and desktops, works offline once loaded, and can be installed to the home screen. Settings and progress stay in your browser.

A real key can be used through a USB adapter that acts as a keyboard, a game controller or a MIDI device.

<img src="docs/screenshot-learn-mobile.png" alt="Learn on a phone: key each letter with dot and dash" width="260" />

## Development

Needs Node.js 22 or later.

```sh
npm install
npm run dev     # local server
npm test        # unit tests
npm run build   # type check and build into dist/
```

Pushes to `master` deploy to GitHub Pages through `.github/workflows/pages.yml`. The original converter from 2022 is kept in the [v0-legacy release](https://github.com/decoded-cipher/morse-trainer/releases/tag/v0-legacy).
