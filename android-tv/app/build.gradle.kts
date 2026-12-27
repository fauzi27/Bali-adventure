plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.sz.kelilingbali.tv"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.sz.kelilingbali.tv"
        minSdk = 24
        targetSdk = 34
        versionCode = 2
        versionName = "1.1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Sign with debug key so APK can be sideloaded immediately on Mi TV Stick
            signingConfig = signingConfigs.getByName("debug")
        }
        debug {
            isDebuggable = true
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
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    // Sengaja nol library eksternal berat agar APK sangat kecil (~2-4 MB)
    // dan build di GitHub Actions / Google Colab cepat serta hemat RAM di Mi TV Stick Gen 1.
}
