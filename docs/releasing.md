# Changing it, and releasing

1. On a branch: change it, look at it with `npm run demo`, run `npm run check`, and write what changed under `## Next` in
   [CHANGELOG.md](../CHANGELOG.md), above all what an app has to do when it takes the new version.
2. Raise the version: `npm version minor --no-git-tag-version` (or `patch`). It changes `package.json` and
   `package-lock.json`, the version in the README's commands, and `## Next` into the version's own heading; it neither
   commits nor tags. Commit it and push `main`.
3. Release it: `npm run release` (GitHub's *Run workflow* button does the same). CI checks `main` as it is on GitHub, and only
   when every check has passed does it make the tag and the release in one go, with every product's icons (`icons.zip`),
   the small modules (`min.zip`) and the changelog's entry as its notes. Nobody pushes a tag by hand: one can't be there
   before the checks have passed, and a version released once is refused.
4. Move each place that uses it, with its icons in the same step: in North Star `npm run atem-kit -- v0.23.1`, on atem-lab.com
   `scripts/kit.sh v0.23.1` (it also points the pages at the new folder; the folder they had stays for one release, for
   pages a browser has cached, and older ones no page asks for are removed).
