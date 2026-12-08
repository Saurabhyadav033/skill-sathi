package com.skillsathi.feature.auth;

import android.content.Intent;
import android.os.Bundle;
import android.util.Patterns;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.lifecycle.ViewModelProvider;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.MaterialAutoCompleteTextView;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;
import com.skillsathi.BuildConfig;
import com.skillsathi.R;
import com.skillsathi.data.ProfileRepository;
import com.skillsathi.feature.profile.ProfileActivity;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public final class AuthActivity extends AppCompatActivity {
    public static final String EXTRA_ROLE = "com.skillsathi.extra.ROLE";
    public static final String EXTRA_REGISTER = "com.skillsathi.extra.REGISTER";

    private String role;
    private boolean registerMode;
    private boolean verificationFlow;
    private AuthViewModel viewModel;

    private TextView modeDescription;
    private TextView message;
    private ProgressBar progress;
    private LinearLayout authForm;
    private LinearLayout workerFields;
    private LinearLayout contractorFields;
    private LinearLayout verificationPanel;
    private TextView verificationMessage;
    private TextInputLayout nameLayout;
    private TextInputLayout confirmPasswordLayout;
    private TextInputEditText nameInput;
    private TextInputEditText emailInput;
    private TextInputEditText passwordInput;
    private TextInputEditText confirmPasswordInput;
    private MaterialAutoCompleteTextView categoryInput;
    private TextInputEditText skillsInput;
    private TextInputEditText experienceInput;
    private TextInputEditText organizationInput;
    private TextInputEditText businessTypeInput;
    private TextView forgotPassword;
    private MaterialButton submitButton;
    private MaterialButton modeButton;
    private MaterialButton checkVerifiedButton;
    private MaterialButton resendVerificationButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_auth);

        role = getIntent().getStringExtra(EXTRA_ROLE);
        registerMode = getIntent().getBooleanExtra(EXTRA_REGISTER, false);
        if (!ProfileRepository.ROLE_WORKER.equals(role)
                && !ProfileRepository.ROLE_CONTRACTOR.equals(role)) {
            finish();
            return;
        }

        bindViews();
        configureCategoryChoices();
        configureMode();
        findViewById(R.id.back_button).setOnClickListener(view -> finish());
        submitButton.setOnClickListener(view -> submit());
        modeButton.setOnClickListener(view -> {
            registerMode = !registerMode;
            message.setVisibility(View.GONE);
            configureMode();
        });
        forgotPassword.setOnClickListener(view ->
                startActivity(new Intent(this, PasswordResetActivity.class)));
        checkVerifiedButton.setOnClickListener(view -> viewModel.checkEmailVerification());
        resendVerificationButton.setOnClickListener(view -> viewModel.resendVerificationEmail());

        if (!BuildConfig.FIREBASE_CONFIGURED) {
            showError(getString(R.string.firebase_missing_config));
            submitButton.setEnabled(false);
            modeButton.setEnabled(false);
            return;
        }

        viewModel = new ViewModelProvider(this, new AuthViewModelFactory())
                .get(AuthViewModel.class);
        viewModel.getState().observe(this, this::renderState);
    }

    private void bindViews() {
        modeDescription = findViewById(R.id.auth_mode_description);
        message = findViewById(R.id.auth_message);
        progress = findViewById(R.id.auth_progress);
        authForm = findViewById(R.id.auth_form);
        workerFields = findViewById(R.id.worker_registration_fields);
        contractorFields = findViewById(R.id.contractor_registration_fields);
        verificationPanel = findViewById(R.id.verification_panel);
        verificationMessage = findViewById(R.id.verification_message);
        nameLayout = findViewById(R.id.name_layout);
        confirmPasswordLayout = findViewById(R.id.confirm_password_layout);
        nameInput = findViewById(R.id.name_input);
        emailInput = findViewById(R.id.email_input);
        passwordInput = findViewById(R.id.password_input);
        confirmPasswordInput = findViewById(R.id.confirm_password_input);
        categoryInput = findViewById(R.id.category_input);
        skillsInput = findViewById(R.id.skills_input);
        experienceInput = findViewById(R.id.experience_input);
        organizationInput = findViewById(R.id.organization_input);
        businessTypeInput = findViewById(R.id.business_type_input);
        forgotPassword = findViewById(R.id.forgot_password);
        submitButton = findViewById(R.id.submit_auth);
        modeButton = findViewById(R.id.switch_auth_mode);
        checkVerifiedButton = findViewById(R.id.check_verified);
        resendVerificationButton = findViewById(R.id.resend_verification);
    }

    private void configureCategoryChoices() {
        categoryInput.setAdapter(new ArrayAdapter<>(
                this,
                android.R.layout.simple_list_item_1,
                new String[]{getString(R.string.category_skilled), getString(R.string.category_unskilled)}));
    }

    private void configureMode() {
        boolean worker = ProfileRepository.ROLE_WORKER.equals(role);
        TextView title = findViewById(R.id.auth_role_title);
        title.setText(worker
                ? (registerMode ? R.string.worker_register_title : R.string.worker_login_title)
                : (registerMode ? R.string.contractor_register_title : R.string.contractor_login_title));
        modeDescription.setText(registerMode
                ? R.string.register_description
                : R.string.login_description);
        nameLayout.setVisibility(registerMode ? View.VISIBLE : View.GONE);
        confirmPasswordLayout.setVisibility(registerMode ? View.VISIBLE : View.GONE);
        workerFields.setVisibility(registerMode && worker ? View.VISIBLE : View.GONE);
        contractorFields.setVisibility(registerMode && !worker ? View.VISIBLE : View.GONE);
        forgotPassword.setVisibility(registerMode ? View.GONE : View.VISIBLE);
        submitButton.setText(registerMode ? R.string.create_account : R.string.sign_in);
        modeButton.setText(registerMode ? R.string.sign_in_instead : R.string.create_account_instead);
    }

    private void submit() {
        String email = textOf(emailInput).toLowerCase(Locale.ROOT);
        String password = textOf(passwordInput);
        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches()) {
            showError("Enter a valid email address.");
            return;
        }

        if (!registerMode) {
            if (password.isEmpty()) {
                showError("Enter your password.");
                return;
            }
            viewModel.signIn(email, password, role);
            return;
        }

        String displayName = textOf(nameInput).trim();
        if (displayName.isEmpty()) {
            showError("Enter your full name.");
            return;
        }
        if (password.length() < 8) {
            showError("Use a password with at least 8 characters.");
            return;
        }
        if (!password.equals(textOf(confirmPasswordInput))) {
            showError("The passwords do not match.");
            return;
        }

        if (ProfileRepository.ROLE_WORKER.equals(role)) {
            registerWorker(displayName, email, password);
        } else {
            registerContractor(displayName, email, password);
        }
    }

    private void registerWorker(String displayName, String email, String password) {
        String categoryLabel = categoryInput.getText() == null
                ? ""
                : categoryInput.getText().toString().trim();
        String category;
        if (getString(R.string.category_skilled).equals(categoryLabel)) {
            category = "skilled";
        } else if (getString(R.string.category_unskilled).equals(categoryLabel)) {
            category = "unskilled";
        } else {
            showError("Choose a work category.");
            return;
        }

        List<String> skills = parseSkills(textOf(skillsInput));
        if (skills.size() > 30) {
            showError("Add no more than 30 skills.");
            return;
        }
        if ("skilled".equals(category) && skills.isEmpty()) {
            showError("Add at least one skill for a skilled profile.");
            return;
        }

        int experienceMonths;
        String experience = textOf(experienceInput).trim();
        try {
            experienceMonths = experience.isEmpty() ? 0 : Integer.parseInt(experience);
        } catch (NumberFormatException exception) {
            showError("Enter experience as a whole number of months.");
            return;
        }
        if (experienceMonths < 0 || experienceMonths > 720) {
            showError("Experience must be between 0 and 720 months.");
            return;
        }

        viewModel.registerWorker(
                displayName, email, password, category, skills, experienceMonths);
    }

    private void registerContractor(String displayName, String email, String password) {
        String organization = textOf(organizationInput).trim();
        String businessType = textOf(businessTypeInput).trim();
        if (organization.isEmpty() || businessType.isEmpty()) {
            showError("Enter your organization name and business type.");
            return;
        }
        viewModel.registerContractor(displayName, email, password, organization, businessType);
    }

    private void renderState(AuthUiState authState) {
        boolean loading = authState.status == AuthUiState.Status.LOADING;
        progress.setVisibility(loading ? View.VISIBLE : View.GONE);
        submitButton.setEnabled(!loading);
        modeButton.setEnabled(!loading);
        forgotPassword.setEnabled(!loading);
        checkVerifiedButton.setEnabled(!loading);
        resendVerificationButton.setEnabled(!loading);

        if (authState.status == AuthUiState.Status.VERIFICATION_REQUIRED) {
            verificationFlow = true;
        } else if (authState.status == AuthUiState.Status.AUTHENTICATED) {
            verificationFlow = false;
        }
        authForm.setVisibility(verificationFlow ? View.GONE : View.VISIBLE);
        verificationPanel.setVisibility(verificationFlow ? View.VISIBLE : View.GONE);
        message.setVisibility(authState.status == AuthUiState.Status.ERROR ? View.VISIBLE : View.GONE);

        if (authState.status == AuthUiState.Status.ERROR) {
            message.setText(authState.message);
        } else if (authState.status == AuthUiState.Status.VERIFICATION_REQUIRED) {
            verificationMessage.setText(authState.message);
        } else if (authState.status == AuthUiState.Status.AUTHENTICATED) {
            startActivity(new Intent(this, ProfileActivity.class));
            finish();
        }
    }

    private void showError(String text) {
        message.setText(text);
        message.setVisibility(View.VISIBLE);
    }

    private static String textOf(TextInputEditText input) {
        return input.getText() == null ? "" : input.getText().toString();
    }

    private static List<String> parseSkills(String raw) {
        Set<String> uniqueSkills = new LinkedHashSet<>();
        for (String item : raw.split(",")) {
            String skill = item.trim();
            if (!skill.isEmpty()) {
                uniqueSkills.add(skill);
            }
        }
        return new ArrayList<>(uniqueSkills);
    }
}
