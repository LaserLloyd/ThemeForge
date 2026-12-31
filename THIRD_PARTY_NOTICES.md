# Work by other people

ThemeForge itself, everything in `ui-theme/`, is MIT-0 and asks nothing of you. These libraries are in this repository for
optional parts, unchanged, each in a folder of its own with its license. An app that ships one ships its `LICENSE` file too.
`SOURCE.json` in each folder names the version, the origin and the checksum of every file.

The Python package carries the first three, as `forgeui/libraries/`, so that `forgeui new` and `forgeui refresh` give an app the same files
without this repository.

| Folder | Library | License | For the part |
|---|---|---|---|
| `vendor/marked/` | [marked](https://github.com/markedjs/marked) 18.4.5, Christopher Jeffrey and contributors | MIT | [markdown](docs/parts/markdown.md) |
| `vendor/dompurify/` | [DOMPurify](https://github.com/cure53/DOMPurify) 3.5.2, Cure53 and contributors | Apache-2.0 (or MPL-2.0) | [markdown](docs/parts/markdown.md) |
| `vendor/highlight/` | [highlight.js](https://github.com/highlightjs/highlight.js) 11.13.0, Ivan Sagalaev and contributors | BSD-3-Clause | [markdown](docs/parts/markdown.md), optional |
| `vendor/temml/` | [Temml](https://github.com/ronkok/Temml) 0.14.1, Ron Kok, its script and one style sheet; and the font [STIX Two Math](https://github.com/stipub/stixfonts) 2.13 b171, The STIX Fonts Project Authors | MIT; the font OFL-1.1, in `OFL.txt` | [maths](docs/parts/maths.md) |
| `vendor/headaudio/` | [HeadAudio](https://github.com/met4citizen/HeadAudio) 1.1.0, Mika Suominen | MIT | [lips](docs/parts/lips.md) |
| `vendor/viseme-model/` (its `network.js` is rewritten from theirs) | [talking-avatar](https://github.com/interviewflowai/talking-avatar), commit 489c0b8, InterviewFlowAI; trained on LibriTTS-R (CC BY 4.0) | MIT | [hearing](docs/parts/hearing.md) |
| `vendor/face-finder/` | [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) models, Google: face detector, face landmarks, selfie segmenter, pose landmarks. The models only; the code that runs them is ThemeForge's own | Apache-2.0 | [finder](docs/parts/finder.md) |

| `vendor/pet-finder/` | [frederic](https://github.com/zylamarek/frederic) models, Marek Żyła: a cat's eyes, mouth and ears, rewritten into a smaller form | MIT | [finder](docs/parts/finder.md) |

`forgeui/between/rife_net.py` is the network code of [RIFE 4.25](https://github.com/hzwer/Practical-RIFE) by hzwer, shortened; MIT, its license stands in the file. The
trained networks that [`forgeui between`](docs/BETWEEN.md) uses, RIFE's (MIT) and [FILM](https://github.com/dajes/frame-interpolation-pytorch)'s (Apache-2.0, Google Research), are not here: they
are fetched by whoever uses it, after their licenses were shown.

The pictures of the characters in the part [faces](docs/parts/faces.md) were drawn for ThemeForge with MiniMax-H3-Image, whose terms
leave what it draws to the person who asked for it; `pip` and `yuki` with Qwen-Image-Edit-2511 (Apache-2.0). They show nobody who exists.
