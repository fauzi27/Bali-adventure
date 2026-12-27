plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val geckoVersion: String = (project.findProperty("geckoVersion") as String?)
    ?.takeIf { it.isNotBlank() }
    ?: "134.0.20250113121357"

android {
    namespace = "com.sz.kelilingbali.gecko"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sz.kelilingbali.gecko"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "2.0.0"

        ndk {
            abiFilters += listOf("armeabi-v7a")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        jniLibs {
            useLegacyPackaging = true
        }
    }
}

dependencies {
    implementation("org.mozilla.geckoview:geckoview-armeabi-v7a:$geckoVersion")
}
