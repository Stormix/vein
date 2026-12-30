# Third-party notices

Vein is licensed under the [GNU Affero General Public License, version 3 only](LICENSE).
Third-party work keeps its own terms. The full license texts are in [licenses/](licenses).
Each was copied from the pinned upstream revision named here.

- [Blood](#blood)
- [tree-sitter](#tree-sitter)
- [Grammars](#grammars)
- [QuickJS-NG](#quickjs-ng)
- [Cache plugin](#cache-plugin)
- [Not bundled](#not-bundled)

## Blood

Both programs are compiled with [Blood](https://github.com/anomalyco/blood) 0.0.22, commit
`0d07ddcf89721ce27cff19f8a346029fc0f28937`, and contain parts of its runtime and standard library.
The background service also contains packages from the same commit.

| Package | Used by |
| --- | --- |
| Runtime and standard library | `vein`, `vein-service` |
| `bsqlite` 0.1.0, a SQLite-compatible engine written in Blood | `vein-service` |
| `watch` 0.1.0 and `walk` 0.1.0 | `vein-service` |

Blood is MIT licensed, copyright Anomaly. It includes work by others under their own terms.

- [MIT license](licenses/blood/LICENSE)
- [Blood's third-party notices](licenses/blood/THIRD-PARTY-NOTICES.md)
- [Unicode license](licenses/blood/UNICODE-LICENSE.txt)

## tree-sitter

[tree-sitter](https://github.com/tree-sitter/tree-sitter) v0.25.10. MIT license,
copyright Max Brunsfeld: [text](licenses/tree-sitter/LICENSE).

It includes Unicode headers from ICU ([text](licenses/tree-sitter/ICU-LICENSE)) and
`portable/endian.h` by Mathias Panzenböck, which the author placed in the public domain.

## Grammars

All are MIT licensed. `veindev` downloads them when building. They are not committed.

| Grammar | Pinned revision | License |
| --- | --- | --- |
| [typescript](https://github.com/tree-sitter/tree-sitter-typescript) | `v0.23.2` | [Copyright (c) 2017 Max Brunsfeld](licenses/grammars/typescript.txt) |
| [rust](https://github.com/tree-sitter/tree-sitter-rust) | `v0.24.0` | [Copyright (c) 2017 Maxim Sokolov](licenses/grammars/rust.txt) |
| [javascript](https://github.com/tree-sitter/tree-sitter-javascript) | `v0.25.0` | [Copyright (c) 2014 Max Brunsfeld](licenses/grammars/javascript.txt) |
| [python](https://github.com/tree-sitter/tree-sitter-python) | `v0.25.0` | [Copyright (c) 2016 Max Brunsfeld](licenses/grammars/python.txt) |
| [go](https://github.com/tree-sitter/tree-sitter-go) | `v0.25.0` | [Copyright (c) 2014 Max Brunsfeld](licenses/grammars/go.txt) |
| [c](https://github.com/tree-sitter/tree-sitter-c) | `v0.24.1` | [Copyright (c) 2014 Max Brunsfeld](licenses/grammars/c.txt) |
| [cpp](https://github.com/tree-sitter/tree-sitter-cpp) | `v0.23.4` | [Copyright (c) 2014 Max Brunsfeld](licenses/grammars/cpp.txt) |
| [c-sharp](https://github.com/tree-sitter/tree-sitter-c-sharp) | `v0.23.1` | [Copyright (c) 2014-2023 Max Brunsfeld, Damien Guard, Amaan Qureshi, and contributors.](licenses/grammars/c-sharp.txt) |
| [java](https://github.com/tree-sitter/tree-sitter-java) | `v0.23.5` | [Copyright (c) 2017 Ayman Nadeem](licenses/grammars/java.txt) |
| [kotlin](https://github.com/fwcd/tree-sitter-kotlin) | `0.3.8` | [Copyright (c) 2019 fwcd](licenses/grammars/kotlin.txt) |
| [swift](https://github.com/alex-pinkus/tree-sitter-swift) | `0.7.1-with-generated-files` | [Copyright (c) 2021 alex-pinkus](licenses/grammars/swift.txt) |
| [php](https://github.com/tree-sitter/tree-sitter-php) | `v0.24.2` | [Copyright (c) 2017 Josh Vera, GitHub; Copyright (c) 2019 Max Brunsfeld, Amaan Qureshi, Christian Frøystad, Caleb White](licenses/grammars/php.txt) |
| [ruby](https://github.com/tree-sitter/tree-sitter-ruby) | `v0.23.1` | [Copyright (c) 2016 Rob Rix](licenses/grammars/ruby.txt) |
| [lua](https://github.com/tree-sitter-grammars/tree-sitter-lua) | `v0.4.0` | [Copyright (c) 2021 Munif Tanjim](licenses/grammars/lua.txt) |
| [bash](https://github.com/tree-sitter/tree-sitter-bash) | `v0.25.0` | [Copyright (c) 2017 Max Brunsfeld](licenses/grammars/bash.txt) |
| [sql](https://github.com/DerekStride/tree-sitter-sql) | `df94628d6880d4850573bd8e632959b118c457de` | [Copyright (c) 2021 Derek Stride](licenses/grammars/sql.txt) |
| [html](https://github.com/tree-sitter/tree-sitter-html) | `v0.23.2` | [Copyright (c) 2014 Max Brunsfeld](licenses/grammars/html.txt) |
| [css](https://github.com/tree-sitter/tree-sitter-css) | `v0.23.2` | [Copyright (c) 2018 Max Brunsfeld](licenses/grammars/css.txt) |
| [json](https://github.com/tree-sitter/tree-sitter-json) | `v0.24.8` | [Copyright (c) 2014 Max Brunsfeld](licenses/grammars/json.txt) |
| [yaml](https://github.com/tree-sitter-grammars/tree-sitter-yaml) | `v0.7.1` | [Copyright (c) 2024 tree-sitter-grammars contributors; Copyright (c) 2019-2021 Ika](licenses/grammars/yaml.txt) |
| [toml](https://github.com/tree-sitter-grammars/tree-sitter-toml) | `v0.7.0` | [Copyright (c) Ika](licenses/grammars/toml.txt) |

The TypeScript grammar also covers TSX. It is built on the JavaScript grammar, and the C++ grammar
is built on the C grammar. Their notices are listed above.

## QuickJS-NG

[QuickJS-NG](https://github.com/quickjs-ng/quickjs) v0.19.0. It runs scripts inside `vein-service`. Vein adds a time limit check to four
functions in `quickjs.c` when it downloads the source.

MIT license: [text](licenses/quickjs-ng/LICENSE). Copyright:

- 2017-2026 Fabrice Bellard
- 2017-2025 Charlie Gordon
- 2023-2026 Ben Noordhuis
- 2023-2026 Saúl Ibarra Corretgé
- 2023 Marcin Kolny (`quickjs-c-atomics.h`)

Its Unicode tables are under the [Unicode license](licenses/quickjs-ng/UNICODE-LICENSE).

## Cache plugin

The optional [CLIProxyAPI plugin](plugins/cliproxy-cache) is a separate download with
[its own notices](plugins/cliproxy-cache/THIRD-PARTY-NOTICES.md).

## Not bundled

- **SQLite.** No SQLite source or library is built into Vein. `bsqlite`, above, reads and writes
  the same file format.
- **C libraries of the system.** On Linux and macOS the programs use the system's own.
- **Microsoft C runtime.** On Windows the programs use `VCRUNTIME140.dll` and the Universal C Runtime from
  Windows. Vein does not ship them.
- **Language servers.** Vein starts the ones already on your computer. `vein install` downloads the TypeScript one from npm; it is not in the archive.
