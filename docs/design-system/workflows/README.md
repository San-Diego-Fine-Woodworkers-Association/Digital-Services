# Workflows to install

`release.yml` (changesets → npm) and `storybook.yml` (Storybook → GitHub Pages)
came over from the Design-System repo. They live here because the automation
that opened this PR isn't allowed to create files under `.github/workflows/`.

To activate them, a maintainer moves both into `.github/workflows/`:

```bash
git mv docs/design-system/workflows/release.yml .github/workflows/release.yml
git mv docs/design-system/workflows/storybook.yml .github/workflows/storybook.yml
```

Before relying on `release.yml`, finish the setup in
[../publishing.md](../publishing.md#authentication): repoint each package's npm
trusted publisher to this repo and create the `npm-publish` environment.
`storybook.yml` needs GitHub Pages enabled (Settings → Pages → Source: GitHub
Actions).
