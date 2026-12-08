package com.skillsathi.feature.profile;

import android.os.Bundle;
import android.text.TextUtils;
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
import com.skillsathi.BuildConfig;
import com.skillsathi.R;
import com.skillsathi.data.ProfileRepository;
import com.skillsathi.domain.AccountProfile;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

public final class ProfileEditActivity extends AppCompatActivity {
    private ProfileEditViewModel viewModel;
    private ProgressBar progress;
    private TextView message;
    private LinearLayout form;
    private LinearLayout workerFields;
    private LinearLayout contractorFields;
    private TextInputEditText displayNameInput;
    private MaterialAutoCompleteTextView categoryInput;
    private TextInputEditText headlineInput;
    private TextInputEditText bioInput;
    private TextInputEditText skillsInput;
    private TextInputEditText experienceInput;
    private TextInputEditText organizationInput;
    private TextInputEditText businessTypeInput;
    private TextInputEditText descriptionInput;
    private MaterialButton saveButton;
    private boolean fieldsPopulated;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_edit_profile);

        bindViews();
        configureCategoryChoices();
        findViewById(R.id.edit_profile_back).setOnClickListener(view -> finish());
        saveButton.setOnClickListener(view -> save());

        if (!BuildConfig.FIREBASE_CONFIGURED) {
            showError(getString(R.string.firebase_missing_config));
            return;
        }

        viewModel = new ViewModelProvider(this, new ProfileEditViewModelFactory())
                .get(ProfileEditViewModel.class);
        viewModel.getState().observe(this, this::renderState);
        viewModel.load();
    }

    private void bindViews() {
        progress = findViewById(R.id.edit_profile_progress);
        message = findViewById(R.id.edit_profile_message);
        form = findViewById(R.id.edit_profile_form);
        workerFields = findViewById(R.id.edit_worker_fields);
        contractorFields = findViewById(R.id.edit_contractor_fields);
        displayNameInput = findViewById(R.id.edit_display_name);
        categoryInput = findViewById(R.id.edit_worker_category);
        headlineInput = findViewById(R.id.edit_worker_headline);
        bioInput = findViewById(R.id.edit_worker_bio);
        skillsInput = findViewById(R.id.edit_worker_skills);
        experienceInput = findViewById(R.id.edit_worker_experience);
        organizationInput = findViewById(R.id.edit_contractor_organization);
        businessTypeInput = findViewById(R.id.edit_contractor_business_type);
        descriptionInput = findViewById(R.id.edit_contractor_description);
        saveButton = findViewById(R.id.save_profile);
    }

    private void configureCategoryChoices() {
        categoryInput.setAdapter(new ArrayAdapter<>(
                this,
                android.R.layout.simple_list_item_1,
                new String[]{getString(R.string.category_skilled), getString(R.string.category_unskilled)}));
    }

    private void renderState(ProfileEditUiState editState) {
        boolean loading = editState.status == ProfileEditUiState.Status.LOADING;
        boolean saving = editState.status == ProfileEditUiState.Status.SAVING;
        progress.setVisibility(loading || saving ? View.VISIBLE : View.GONE);
        saveButton.setEnabled(!loading && !saving && editState.account != null);

        if (editState.status == ProfileEditUiState.Status.SAVED) {
            setResult(RESULT_OK);
            finish();
            return;
        }

        if (editState.account != null && editState.profile != null) {
            form.setVisibility(View.VISIBLE);
            if (!fieldsPopulated) {
                populateFields(editState.account, editState.profile);
                fieldsPopulated = true;
            }
        } else if (editState.status == ProfileEditUiState.Status.ERROR) {
            form.setVisibility(View.GONE);
        }

        boolean hasError = editState.status == ProfileEditUiState.Status.ERROR;
        message.setVisibility(hasError ? View.VISIBLE : View.GONE);
        if (hasError) {
            message.setText(editState.message);
        }
    }

    private void populateFields(AccountProfile account, com.google.firebase.firestore.DocumentSnapshot profile) {
        displayNameInput.setText(account.displayName);
        if (ProfileRepository.ROLE_WORKER.equals(account.role)) {
            workerFields.setVisibility(View.VISIBLE);
            contractorFields.setVisibility(View.GONE);
            String category = profile.getString("category");
            if ("skilled".equals(category)) {
                categoryInput.setText(getString(R.string.category_skilled), false);
            } else if ("unskilled".equals(category)) {
                categoryInput.setText(getString(R.string.category_unskilled), false);
            }
            headlineInput.setText(valueOrEmpty(profile.getString("headline")));
            bioInput.setText(valueOrEmpty(profile.getString("bio")));
            skillsInput.setText(skillsText(profile.get("skills")));
            Long months = profile.getLong("experienceMonths");
            experienceInput.setText(months == null ? "0" : String.valueOf(months));
        } else if (ProfileRepository.ROLE_CONTRACTOR.equals(account.role)) {
            workerFields.setVisibility(View.GONE);
            contractorFields.setVisibility(View.VISIBLE);
            organizationInput.setText(valueOrEmpty(profile.getString("organizationName")));
            businessTypeInput.setText(valueOrEmpty(profile.getString("businessType")));
            descriptionInput.setText(valueOrEmpty(profile.getString("description")));
        }
    }

    private void save() {
        String displayName = textOf(displayNameInput).trim();
        if (displayName.isEmpty()) {
            showError(getString(R.string.edit_profile_name_required));
            return;
        }

        message.setVisibility(View.GONE);
        ProfileEditUiState current = viewModel.getState().getValue();
        if (current == null || current.account == null) {
            showError(getString(R.string.edit_profile_unavailable));
            return;
        }
        AccountProfile account = current.account;
        if (ProfileRepository.ROLE_WORKER.equals(account.role)) {
            saveWorker(displayName);
        } else {
            saveContractor(displayName);
        }
    }

    private void saveWorker(String displayName) {
        String categoryLabel = categoryInput.getText() == null
                ? ""
                : categoryInput.getText().toString().trim();
        String category;
        if (getString(R.string.category_skilled).equals(categoryLabel)) {
            category = "skilled";
        } else if (getString(R.string.category_unskilled).equals(categoryLabel)) {
            category = "unskilled";
        } else {
            showError(getString(R.string.edit_profile_category_required));
            return;
        }

        List<String> skills = parseSkills(textOf(skillsInput));
        if (skills.size() > 30) {
            showError(getString(R.string.edit_profile_skills_limit));
            return;
        }
        if ("skilled".equals(category) && skills.isEmpty()) {
            showError(getString(R.string.edit_profile_skills_required));
            return;
        }

        int experienceMonths;
        try {
            String experience = textOf(experienceInput).trim();
            experienceMonths = experience.isEmpty() ? 0 : Integer.parseInt(experience);
        } catch (NumberFormatException exception) {
            showError(getString(R.string.edit_profile_experience_invalid));
            return;
        }
        if (experienceMonths < 0 || experienceMonths > 720) {
            showError(getString(R.string.edit_profile_experience_range));
            return;
        }

        viewModel.saveWorker(
                displayName,
                category,
                textOf(headlineInput).trim(),
                textOf(bioInput).trim(),
                skills,
                experienceMonths);
    }

    private void saveContractor(String displayName) {
        String organization = textOf(organizationInput).trim();
        String businessType = textOf(businessTypeInput).trim();
        if (organization.isEmpty() || businessType.isEmpty()) {
            showError(getString(R.string.edit_profile_contractor_required));
            return;
        }
        viewModel.saveContractor(
                displayName,
                organization,
                businessType,
                textOf(descriptionInput).trim());
    }

    private void showError(String text) {
        message.setText(text);
        message.setVisibility(View.VISIBLE);
    }

    private static String textOf(TextInputEditText input) {
        return input.getText() == null ? "" : input.getText().toString();
    }

    private static String valueOrEmpty(String value) {
        return value == null ? "" : value;
    }

    private static String skillsText(Object value) {
        if (!(value instanceof List<?>)) {
            return "";
        }
        return TextUtils.join(", ", (List<?>) value);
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
