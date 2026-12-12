## Install the APK on an Android phone

This APK is signed with the debug key of React Native. It is not a Play Store build, so Android asks you to allow installs from an unknown source.

1. On the phone, open this release page. Under **Assets**, download `hexablock-app-<tag>.apk`, where `<tag>` is the tag of this release (for example `hexablock-app-v1.0.0.apk`).
2. Open the downloaded file from the browser or from a file manager.
3. When Android asks, allow installs from unknown sources for that browser or file manager. Then go back to the file.
4. Tap **Install**.
5. Open the app.

The app talks to the published backend. The release workflow writes the address of the backend into the APK when it builds it. The backend runs on a free plan that sleeps after 15 idle minutes, so the first sign-in after a pause can take about one minute.
