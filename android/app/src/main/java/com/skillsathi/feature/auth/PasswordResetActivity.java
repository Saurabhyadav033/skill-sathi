package com.skillsathi.feature.auth;

import android.os.Bundle;
import android.util.Patterns;
import android.view.View;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.lifecycle.ViewModelProvider;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputEditText;
import com.skillsathi.BuildConfig;
import com.skillsathi.R;

public final class PasswordResetActivity extends AppCompatActivity {
    private AuthViewModel viewModel;
    private TextInputEditText emailInput;
    private TextView message;
    private ProgressBar progress;
    private MaterialButton sendButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_password_reset);

        emailInput = findViewById(R.id.reset_email_input);
        message = findViewById(R.id.reset_message);
        progress = findViewById(R.id.reset_progress);
        sendButton = findViewById(R.id.send_reset_link);
        findViewById(R.id.reset_back).setOnClickListener(view -> finish());
        sendButton.setOnClickListener(view -> sendReset());

        if (!BuildConfig.FIREBASE_CONFIGURED) {
            showMessage(getString(R.string.firebase_missing_config));
            sendButton.setEnabled(false);
            return;
        }

        viewModel = new ViewModelProvider(this, new AuthViewModelFactory())
                .get(AuthViewModel.class);
        viewModel.getState().observe(this, this::renderState);
    }

    private void sendReset() {
        String email = emailInput.getText() == null
                ? ""
                : emailInput.getText().toString().trim();
        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches()) {
            showMessage("Enter a valid email address.");
            return;
        }
        viewModel.sendPasswordReset(email);
    }

    private void renderState(AuthUiState state) {
        boolean loading = state.status == AuthUiState.Status.LOADING;
        progress.setVisibility(loading ? View.VISIBLE : View.GONE);
        sendButton.setEnabled(!loading);

        if (state.status == AuthUiState.Status.ERROR
                || state.status == AuthUiState.Status.PASSWORD_RESET_SENT) {
            showMessage(state.message);
        }
    }

    private void showMessage(String text) {
        message.setText(text);
        message.setVisibility(View.VISIBLE);
    }
}
