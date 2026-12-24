# `modern-git-log-parser`

Based on original [`git-log-parser` by @bendrucker](https://github.com/bendrucker/git-log-parser)

## Example

Get all commits from earlier than an hour ago and stream them to `stdout` as pretty-printed JSON

```js
import { Transform } from "node:stream";

import log from "modern-git-log-parser";

log
  .parse({
    before: new Date(Date.now() - 60 * 60 * 1000),
  })
  .pipe(
    new Transform({
      objectMode: true,
      transform(chunk, enc, callback) {
        callback(null, JSON.stringify(chunk, undefined, 2));
      },
    }),
  )
  .pipe(process.stdout);
```
