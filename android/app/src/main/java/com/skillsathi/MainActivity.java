package com.skillsathi;

import android.content.Intent;
import android.os.Bundle;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.button.MaterialButton;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.skillsathi.data.ProfileRepository;
import com.skillsathi.feature.auth.AuthActivity;
import com.skillsathi.feature.chatbot.ChatbotActivity;
import com.skillsathi.feature.profile.ProfileActivity;

public final class MainActivity extends AppCompatActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        TextView firebaseStatus = findViewById(R.id.firebase_setup_status);
        MaterialButton workerSignIn = findViewById(R.id.worker_sign_in);
        MaterialButton workerRegister = findViewById(R.id.worker_register);
        MaterialButton contractorSignIn = findViewById(R.id.contractor_sign_in);
        MaterialButton contractorRegister = findViewById(R.id.contractor_register);
        MaterialButton openAssistant = findViewById(R.id.open_assistant);

        boolean firebaseConfigured = BuildConfig.FIREBASE_CONFIGURED;
        if (firebaseConfigured) {
            firebaseStatus.setText(BuildConfig.USE_FIREBASE_EMULATORS
                    ? R.string.firebase_local_ready
                    : R.string.firebase_setup_ready);

            FirebaseUser currentUser = FirebaseAuth.getInstance().getCurrentUser();
            if (currentUser != null) {
                startActivity(new Intent(this, ProfileActivity.class));
                finish();
                return;
            }
        } else {
            firebaseStatus.setText(R.string.firebase_missing_config);
        }

        workerSignIn.setEnabled(firebaseConfigured);
        workerRegister.setEnabled(firebaseConfigured);
        contractorSignIn.setEnabled(firebaseConfigured);
        contractorRegister.setEnabled(firebaseConfigured);

        workerSignIn.setOnClickListener(view ->
                openAuth(ProfileRepository.ROLE_WORKER, false));
        workerRegister.setOnClickListener(view ->
                openAuth(ProfileRepository.ROLE_WORKER, true));
        contractorSignIn.setOnClickListener(view ->
                openAuth(ProfileRepository.ROLE_CONTRACTOR, false));
        contractorRegister.setOnClickListener(view ->
                openAuth(ProfileRepository.ROLE_CONTRACTOR, true));
        openAssistant.setOnClickListener(view ->
                startActivity(new Intent(this, ChatbotActivity.class)));
    }

    private void openAuth(String role, boolean register) {
        Intent intent = new Intent(this, AuthActivity.class);
        intent.putExtra(AuthActivity.EXTRA_ROLE, role);
        intent.putExtra(AuthActivity.EXTRA_REGISTER, register);
        startActivity(intent);
    }
}
