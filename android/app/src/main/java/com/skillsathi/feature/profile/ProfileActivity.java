package com.skillsathi.feature.profile;

import android.content.Intent;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.View;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.lifecycle.ViewModelProvider;

import com.google.android.material.button.MaterialButton;
import com.skillsathi.BuildConfig;
import com.skillsathi.MainActivity;
import com.skillsathi.R;
import com.skillsathi.data.ProfileRepository;
import com.skillsathi.domain.ProfileSummary;
import com.skillsathi.feature.chatbot.ChatbotActivity;

public final class ProfileActivity extends AppCompatActivity {
    private ProfileViewModel viewModel;
    private ProgressBar progress;
    private TextView statusMessage;
    private TextView displayName;
    private TextView email;
    private TextView role;
    private TextView details;
    private View profileCard;
    private View verificationPanel;
    private MaterialButton checkVerifiedButton;
    private MaterialButton resendVerificationButton;
    private MaterialButton editProfileButton;
    private ActivityResultLauncher<Intent> editProfileLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_profile);

        editProfileLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (result.getResultCode() == RESULT_OK && viewModel != null) {
                        viewModel.load();
                    }
                });
        bindViews();
        findViewById(R.id.profile_sign_out).setOnClickListener(view -> viewModel.signOut());
        checkVerifiedButton.setOnClickListener(view -> viewModel.checkEmailVerification());
        resendVerificationButton.setOnClickListener(view -> viewModel.resendVerificationEmail());
        editProfileButton.setOnClickListener(view ->
                editProfileLauncher.launch(new Intent(this, ProfileEditActivity.class)));
        findViewById(R.id.profile_open_assistant).setOnClickListener(view ->
                startActivity(new Intent(this, ChatbotActivity.class)));

        if (!BuildConfig.FIREBASE_CONFIGURED) {
            renderError(getString(R.string.firebase_missing_config));
            findViewById(R.id.profile_sign_out).setEnabled(false);
            checkVerifiedButton.setEnabled(false);
            resendVerificationButton.setEnabled(false);
            editProfileButton.setEnabled(false);
            return;
        }

        viewModel = new ViewModelProvider(this, new ProfileViewModelFactory())
                .get(ProfileViewModel.class);
        viewModel.getState().observe(this, this::renderState);
        viewModel.load();
    }

    private void bindViews() {
        progress = findViewById(R.id.profile_progress);
        statusMessage = findViewById(R.id.profile_status_message);
        displayName = findViewById(R.id.profile_display_name);
        email = findViewById(R.id.profile_email);
        role = findViewById(R.id.profile_role);
        details = findViewById(R.id.profile_details);
        profileCard = findViewById(R.id.profile_card);
        verificationPanel = findViewById(R.id.profile_verification_panel);
        checkVerifiedButton = findViewById(R.id.profile_check_verified);
        resendVerificationButton = findViewById(R.id.profile_resend_verification);
        editProfileButton = findViewById(R.id.profile_edit);
    }

    private void renderState(ProfileUiState state) {
        progress.setVisibility(state.status == ProfileUiState.Status.LOADING
                ? View.VISIBLE
                : View.GONE);
        if (state.status == ProfileUiState.Status.ERROR) {
            renderError(state.message);
            return;
        }
        if (state.status == ProfileUiState.Status.SIGNED_OUT) {
            Intent intent = new Intent(this, MainActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            finish();
            return;
        }
        if (state.status != ProfileUiState.Status.LOADED || state.summary == null) {
            return;
        }

        ProfileSummary summary = state.summary;
        profileCard.setVisibility(View.VISIBLE);
        displayName.setText(summary.account.displayName);
        email.setText(summary.account.email);
        role.setText(ProfileRepository.ROLE_WORKER.equals(summary.account.role)
                ? R.string.worker_role
                : R.string.contractor_role);
        details.setText(TextUtils.join("\n", summary.details));

        boolean needsVerification = !summary.emailVerified
                || !"active".equals(summary.account.accountStatus);
        verificationPanel.setVisibility(needsVerification ? View.VISIBLE : View.GONE);
        if (state.message.isEmpty()) {
            statusMessage.setText(needsVerification
                    ? R.string.status_pending
                    : R.string.status_active);
        } else {
            statusMessage.setText(state.message);
        }
    }

    private void renderError(String error) {
        progress.setVisibility(View.GONE);
        profileCard.setVisibility(View.GONE);
        verificationPanel.setVisibility(View.GONE);
        statusMessage.setText(error);
    }
}
