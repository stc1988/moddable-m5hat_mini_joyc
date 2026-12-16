# moddable-unit_hmi

## Architecture

Follow [the driver architecture](docs/architecture.md) and the Moddable SDK's `guides/implement419`.
Reuse the shared lifecycle and IO adapters in `src/hmi`. Keep product protocols in `src/drivers`.
Preserve constructor injection and persistent device settings such as MiniJoyC calibration.

## Implementation and validation

- Refactors and breaking API changes are acceptable. Update documentation with code changes.
- Test behavior against independent expected values. See [Development](README.md#development) for the test layout.
- For implementation changes, run `npm run format` and `npm run lint`. Run `npx biome check .`, fix findings,
  then repeat the check and run `npm run check`.

## Hardware Verification

`examples` から Host を書き込み、対象製品の example ディレクトリから mod を実行します。

```sh
mcconfig -d -m -p <device> -t deploy
mcrun -dl -m -p <device>
```

Unit は `esp32/m5stack_cores3`、HAT は `esp32/m5stick_cplus` を指定します。
動作しない場合は xsdb と一時ログで初期化、バス通信、レジスタ操作、通知の順に切り分けます。

## Commits and Pull Requests

- Commit each coherent change separately. Run the relevant validation before committing, and report the commit
  hash together with the checks that passed and any hardware or behavior that was not verified.
- Do not include a package version bump in an ordinary feature or fix commit. Release version changes are created by
  the release workflow described below.
- Pull requests should summarize user-visible behavior, list validation performed, and call out breaking changes or
  unverified hardware behavior explicitly.
- Give each pull request one primary release-note label. Prefer `breaking-change`, `driver`, `enhancement`, `bug`,
  `documentation`, `dependencies`, or `maintenance`; `.github/release.yml` defines the accepted aliases and category
  order. Use `no-release-notes` or `skip-changelog` only when the merged change should be omitted from the generated
  release notes. Unlabeled pull requests appear under `Other Changes`.

## Releases

- Create releases only from the default branch after the intended changes are merged and their required validation has
  passed. The repository Actions settings must allow `GITHUB_TOKEN` write access, and branch protection must allow the
  release workflow to push its version commit and tag.
- Use the `Create GitHub Release` workflow in `.github/workflows/release.yml` through the Actions UI or a
  `workflow_dispatch` API client. With GitHub CLI, run `gh workflow run release.yml --ref main -f version=1.2.3`.
  Supply an explicit npm-compatible version without the `v` prefix; the workflow creates the `v<version>` tag.
- Do not manually edit `package.json` or `package-lock.json`, create the release commit or tag, or publish the GitHub
  Release unless recovery from a failed workflow has been explicitly authorized. The workflow performs these steps,
  verifies both version files, confirms the tagged commit contains the requested package version, and atomically pushes
  the default branch and annotated tag before publishing the release.
- The workflow uses GitHub's generated Release Notes with `.github/release.yml`. After dispatch, wait for the workflow
  to complete and verify that the release tag, the `package.json` version at that tag, and the published release version
  all match before reporting success.
- The current workflow publishes a normal release. Do not use it for a prerelease or draft release without first
  updating the workflow to represent that release type explicitly.
