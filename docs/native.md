# Native experiment

**Compiled only.** No simulator or device run. Native code stays outside the web package and the root workspace.

The [trip editor](../examples/native/src/editor.ts) saves a name in memory. Reset restores the last save. Its [native views](../examples/native/src/views.ts) use Effect UI Native 4.2.1, a [local palette and radius](../examples/native/src/theme.ts), a controlled field, and 48-point minimum touch targets.

## Compile

Run from the repository root. Skip the first two commands if the main packages are built.

```sh
pnpm install --frozen-lockfile
node scripts/build.mjs --packages
pnpm --dir examples/native --ignore-workspace install --frozen-lockfile
pnpm --dir examples/native --ignore-workspace run build
node -e "import('./examples/native/dist/editor.js')"
```

The last command loads the editor without mounting it. Only this example allows the React Native peer to be absent.

## Verify on a device

Use a React Native app with Fabric and Hermes. Follow the [Effect UI Native setup](https://unpkg.com/@effect/ui-native@4.2.1/README.md) to wrap Metro with `NativeMetro.withEffectUi`. Use the compiled [entry](../examples/native/src/main.ts) at `dist/main.js` in that host.

Check keyboard submission, disabled buttons, Reset, safe areas, large text, screen reader labels and light/dark changes. Record the platform and device before claiming support.
