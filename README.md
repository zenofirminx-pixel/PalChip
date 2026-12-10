# PAL CHIP

PAL CHIP is an offline-first Android application and a native digital-storage engine.

## Technology
- Android UI: Kotlin + Jetpack Compose
- Native storage engine: C++17, called from Kotlin through JNI
- Integrity primitive: Rust `cdylib`, linked into the C++ engine
- Local storage: app-private `filesDir/palchip-vault`
- CI: GitHub Actions builds the Rust Android library first, then the APK

## Implemented in this version
1. Initialize the private vault and create its object/index directories.
2. Import selected documents using Android's Storage Access Framework.
3. Stream files through a 1 MiB buffer into the native C++ engine (the full file is not loaded into RAM).
4. Store each object under a content-checksum-based identifier.
5. Maintain a persistent TSV index containing identifier, sanitized display name, size and checksum.
6. List/search indexed archives from the app.
7. Export an archive through the Storage Access Framework. The native engine re-reads it and checks size and checksum before allowing export.
8. Delete an indexed archive.
9. Calculate used archive bytes and available space on the app's storage volume.

Rust supplies the incremental FNV-1a 64-bit checksum function called by C++ for each streamed block. This detects accidental corruption; it is **not encryption or a cryptographic authentication code**. Encryption, authenticated metadata, crash-recovery journaling, duplicate policy improvements and comprehensive instrumentation tests remain future work. Do not treat the current checksum as protection against a malicious attacker.

## Build
GitHub Actions builds the Rust shared library for `arm64-v8a`, places it in `app/src/main/jniLibs/arm64-v8a`, then runs `gradle assembleDebug`. The app currently targets arm64-v8a only because the CI pipeline compiles the Rust native dependency for that ABI.

## Data location
Archives are stored in the application's private internal storage. They are removed if the application is uninstalled or its app data is cleared. Export important files to a user-selected location. The app does not claim to create storage capacity; it uses the actual available space reported by Android.
