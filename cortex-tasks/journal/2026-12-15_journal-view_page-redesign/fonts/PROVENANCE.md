# Font files staged for FE_01

Both are OFL 1.1; each licence text sits beside its file. Staged 2026-12-15. FE_01 moves them to `src/view/fonts/`.

| File | From | sha256 |
|---|---|---|
| `bricolage-grotesque-latin-wght-normal.woff2` (41,344 bytes; weight axis only, Latin) | npm `@fontsource-variable/bricolage-grotesque` 5.2.10, `files/` of its tarball; the tarball's sha512 matched the registry's `sha512-5EDsCqgGpKVcJWE4sg9ydli+t5WM97mISYw5lla/Ev4z71FwXh1oN0YUU8xjkRW9+wBCGD9R+ntAvI8G4bUFJg==`. Downloaded directly, never installed; the package has no scripts and no dependencies. | `a97804dc9fbe5fc972a08018c5eda4dab7ef2346f64c57e61419d05e6de4ea1c` |
| `figtree-variable.woff2` (27,676 bytes) | Copied from nclite's vendored board plugin, `plugins/vision-board/view/fonts/figtree-variable.woff2` | `6b96ce6d4783658f09e2b92d468da8e542d57aa6e4bc461ab2e7ae71565fdc64` |

Checked: each file's WOFF2 header length equals its size, and each loaded and drew in a browser. The font tables
themselves were not decoded by hand.
