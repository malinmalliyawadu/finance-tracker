# Fonts

A self-hosted copy of the one family the app uses, loaded through
`next/font/local` in `src/app/layout.tsx`.

It lives here rather than coming from `next/font/google` because that helper
downloads the file while `next build` runs, which put fonts.gstatic.com on the
critical path of every production build. A blocked or flaky fetch from inside
the Docker builder failed the build outright - there is no fallback to a system
face, the build just stops. Committing the file takes ~24 KB and removes the
network from the build entirely.

The file is the **latin** subset only, in `woff2` only, which every browser the
app supports has handled for years.

| File | Family | Weights |
| --- | --- | --- |
| `manrope-latin-200-800.woff2` | Manrope | variable, 200-800 |

Manrope covers headings, prose and figures alike. Its tabular figures
(`font-variant-numeric: tabular-nums`) keep amounts aligned in columns, so the
app needs no separate monospace face.

Licensing: Manrope is under the SIL Open Font License 1.1, which permits
bundling it like this. See `LICENSE.txt`.

## Refreshing it

Ask the Google Fonts CSS API for the family, with a browser user agent so it
serves `woff2`, then pull the URL from the `/* latin */` block:

```bash
curl -s -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36" \
  "https://fonts.googleapis.com/css2?family=Manrope:wght@200..800"
```

If the app starts using a weight outside the file's range, widen the range here
and update the `weight` string in `layout.tsx` to match - a weight outside the
declared range gets synthesised by the browser and looks wrong.
