package com.skillsathi;

import android.app.Application;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.storage.FirebaseStorage;

public final class SkillSathiApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();

        if (BuildConfig.USE_FIREBASE_EMULATORS) {
            if (FirebaseApp.getApps(this).isEmpty()) {
                FirebaseOptions options = new FirebaseOptions.Builder()
                        .setApplicationId("1:1234567890:android:demo")
                        .setApiKey("demo-api-key")
                        .setProjectId("demo-skill-sathi")
                        .setStorageBucket("demo-skill-sathi.firebasestorage.app")
                        .build();
                FirebaseApp.initializeApp(this, options);
            }

            FirebaseAuth.getInstance().useEmulator("10.0.2.2", 9099);
            FirebaseFirestore.getInstance().useEmulator("10.0.2.2", 8080);
            FirebaseStorage.getInstance().useEmulator("10.0.2.2", 9199);
            return;
        }

        if (!BuildConfig.FIREBASE_CONFIGURED) {
            return;
        }
    }
}
