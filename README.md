# Morse Trainer

A browser app for practising Morse code, both receiving (copying by ear) and sending (keying it yourself). It is built around the Morse test of the Indian amateur radio licence exam (ASOC, General grade): 8 words per minute, five minutes each of receiving and sending.

Site: https://decoded-cipher.github.io/morse-trainer/

> [!NOTE]
> This is being rebuilt. The original text-to-Morse converter from 2022 is kept in the [v0-legacy release](https://github.com/decoded-cipher/morse-trainer/releases/tag/v0-legacy).

## Planned

- **Learn:** characters introduced a few at a time, by sound (Koch method).
- **Receive:** random characters, words, callsigns, Q codes and QSO lines at adjustable speed with Farnsworth spacing, scored as you type.
- **Send:** straight key (spacebar or touch) and iambic paddles, with live decoding and a timing display.
- **Exam simulator:** a full mock of the ASOC Morse test, scored with its pass rule.
- **Converter:** text to Morse and back, as in the original.

## Development

Needs Node.js 22 or later.

```sh
npm install
npm run dev     # local server
npm test        # unit tests
npm run build   # type check and build into dist/
```

Pushes to `master` deploy to GitHub Pages through `.github/workflows/pages.yml`.

## Licence

[MIT](LICENSE)
