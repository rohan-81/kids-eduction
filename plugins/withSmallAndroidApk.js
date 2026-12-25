const { withGradleProperties, withSettingsGradle, withAndroidManifest } = require('@expo/config-plugins');

const WINDOWS_CMAKE_SNIPPET = `
// Fix Windows MAX_PATH (260-char) CMake/Ninja mkdir failures in deep node_modules paths
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
  def sysDrive = System.getenv("SystemDrive") ?: "C:"
  def configureCmake = { p ->
    def hasCmake = new File(p.projectDir, "CMakeLists.txt").exists() ||
      new File(p.projectDir, "src/main/jni/CMakeLists.txt").exists() ||
      p.name == "app" ||
      p.name == "react-native-screens"
    if (!hasCmake) return
    def androidExt = p.extensions.findByName("android")
    if (androidExt != null) {
      androidExt.externalNativeBuild {
        cmake {
          buildStagingDirectory new File("\${sysDrive}/kx/\${Math.abs(p.name.hashCode()) % 10000}")
        }
      }
      androidExt.defaultConfig {
        externalNativeBuild {
          cmake {
            // CMake converts NDK clang++.exe paths with spaces to 8.3 CLANG_~1.EXE, which with
            // -no-canonical-prefixes loses C++ driver detection and drops -lc++ when linking.
            arguments "-DCMAKE_OBJECT_PATH_MAX=240",
              "-DCMAKE_SHARED_LINKER_FLAGS=--driver-mode=g++",
              "-DCMAKE_MODULE_LINKER_FLAGS=--driver-mode=g++",
              "-DCMAKE_EXE_LINKER_FLAGS=--driver-mode=g++"
          }
        }
      }
    }
  }
  gradle.beforeProject { p ->
    if (p != rootProject) {
      p.pluginManager.withPlugin("com.android.library") { configureCmake(p) }
      p.pluginManager.withPlugin("com.android.application") { configureCmake(p) }
    }
  }
}
`;

/**
 * Expo config plugin to optimize Android binaries and fix Windows CMake path limits:
 * - Targets both 32-bit and 64-bit ARM phones (armeabi-v7a,arm64-v8a) on universal/release builds
 *   so every real Android mobile is supported (or arm64-v8a only when ANDROID_ARM64_ONLY=1)
 * - Sets expo.useLegacyPackaging=true so native .so libs are ZIP-compressed in APKs
 * - Disables unused Fresco GIF decoder and enables R8/shrinkResources with Expo keep rules
 */
module.exports = function withSmallAndroidApk(config) {
  config = withGradleProperties(config, (cfg) => {
    const profile = process.env.EAS_BUILD_PROFILE || '';
    // Only the opt-in test APK skips R8 and resource shrinking.
    const optimize = profile !== 'preview-fast';
    const arm64Only = process.env.ANDROID_ARM64_ONLY === '1' || profile === 'development';
    const archList = arm64Only ? 'arm64-v8a' : 'armeabi-v7a,arm64-v8a';
    const props = [
      { key: 'org.gradle.jvmargs', value: '-Xmx2560m -XX:MaxMetaspaceSize=512m' },
      { key: 'org.gradle.parallel', value: 'true' },
      { key: 'org.gradle.caching', value: 'true' },
      { key: 'org.gradle.workers.max', value: '4' },
      { key: 'kotlin.incremental', value: 'true' },
      { key: 'reactNativeArchitectures', value: archList },
      { key: 'expo.useLegacyPackaging', value: 'true' },
      { key: 'expo.gif.enabled', value: 'false' },
      { key: 'android.enableMinifyInReleaseBuilds', value: String(optimize) },
      { key: 'android.enableShrinkResourcesInReleaseBuilds', value: String(optimize) },
    ];
    for (const { key, value } of props) {
      // Generated projects may already contain duplicate keys. Gradle uses the last value.
      cfg.modResults = cfg.modResults.filter(item => item.type !== 'property' || item.key !== key);
      cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults?.manifest?.application?.[0];
    if (app?.$) {
      app.$['android:allowBackup'] = 'false';
    }
    return cfg;
  });

  return withSettingsGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('CMAKE_OBJECT_PATH_MAX')) {
      cfg.modResults.contents = `${cfg.modResults.contents.trimEnd()}\n${WINDOWS_CMAKE_SNIPPET}`;
    }
    return cfg;
  });
};
