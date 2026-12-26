# Libraries by other people

ThemeForge itself is MIT-0 and needs nothing in here. Each folder is one library, copied byte for byte, that one
optional part can use. It keeps its own license, so an app that ships it ships its `LICENSE` file too.

| Folder | What | License | Used by |
|---|---|---|---|
| `headaudio/` | HeadAudio 1.1.0 by Mika Suominen: mouth shapes from speech, in the browser | MIT | [lips](../docs/parts/lips.md) |

`SOURCE.json` in each folder names the origin, the commit and the checksum of every file; `tests/test_tools.py`
compares them. Do not edit a file here. To update one, copy the new files whole and write the new `SOURCE.json`.
