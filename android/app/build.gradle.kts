plugins {
    id("com.android.application")
}

val hasGoogleServicesConfig = file("google-services.json").exists()

if (hasGoogleServicesConfig) {
    apply(plugin = "com.google.gms.google-services")
}

android {
    namespace = "com.skillsathi"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.skillsathi"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("boolean", "FIREBASE_CONFIGURED", hasGoogleServicesConfig.toString())
    }

    buildTypes {
        debug {
            buildConfigField("boolean", "FIREBASE_CONFIGURED", "true")
            buildConfigField("boolean", "USE_FIREBASE_EMULATORS", "true")
        }
        release {
            buildConfigField("boolean", "FIREBASE_CONFIGURED", hasGoogleServicesConfig.toString())
            buildConfigField("boolean", "USE_FIREBASE_EMULATORS", "false")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity:1.10.0")
    implementation("com.google.android.material:material:1.12.0")

    implementation("androidx.lifecycle:lifecycle-viewmodel:2.11.1")
    implementation("androidx.lifecycle:lifecycle-livedata:2.11.1")

    implementation(platform("com.google.firebase:firebase-bom:35.2.0"))
    implementation("com.google.firebase:firebase-auth")
    implementation("com.google.firebase:firebase-firestore")
    implementation("com.google.firebase:firebase-storage")
    implementation("com.google.firebase:firebase-messaging")
}
