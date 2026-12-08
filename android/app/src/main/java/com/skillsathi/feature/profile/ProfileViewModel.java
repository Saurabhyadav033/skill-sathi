package com.skillsathi.feature.profile;

import android.util.Log;
import android.text.TextUtils;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.lifecycle.ViewModel;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentSnapshot;
import com.skillsathi.data.AuthRepository;
import com.skillsathi.data.ProfileRepository;
import com.skillsathi.domain.AccountProfile;
import com.skillsathi.domain.ProfileSummary;

import java.util.ArrayList;
import java.util.List;

public final class ProfileViewModel extends ViewModel {
    private static final String TAG = "ProfileViewModel";

    private final AuthRepository authRepository;
    private final ProfileRepository profileRepository;
    private final MutableLiveData<ProfileUiState> state =
            new MutableLiveData<>(ProfileUiState.loading());

    public ProfileViewModel(AuthRepository authRepository, ProfileRepository profileRepository) {
        this.authRepository = authRepository;
        this.profileRepository = profileRepository;
    }

    public LiveData<ProfileUiState> getState() {
        return state;
    }

    public void load() {
        FirebaseUser user = authRepository.currentUser();
        if (user == null) {
            state.setValue(ProfileUiState.error("Your session has expired. Sign in again."));
            return;
        }

        state.setValue(ProfileUiState.loading());
        profileRepository.getAccount(user.getUid())
                .continueWithTask(accountTask -> {
                    if (!accountTask.isSuccessful()) {
                        return Tasks.forException(failureOf(accountTask));
                    }

                    AccountProfile account = accountTask.getResult();
                    if ("suspended".equals(account.accountStatus)) {
                        return Tasks.forException(
                                new IllegalStateException("This account is suspended. Contact Skill Sathi support."));
                    }
                    return profileRepository.getRoleProfile(account.uid, account.role)
                            .continueWith(profileTask -> {
                                if (!profileTask.isSuccessful()) {
                                    throw failureOf(profileTask);
                                }
                                DocumentSnapshot profile = profileTask.getResult();
                                if (profile == null || !profile.exists()) {
                                    throw new IllegalStateException(
                                            "Your profile is incomplete. Sign out and contact support.");
                                }
                                return new ProfileSummary(
                                        account,
                                        detailsFor(account.role, profile),
                                        user.isEmailVerified());
                            });
                })
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishError("Profile could not be loaded", failureOf(task));
                        return;
                    }
                    state.setValue(ProfileUiState.loaded(task.getResult(), ""));
                });
    }

    public void resendVerificationEmail() {
        authRepository.sendVerificationEmail()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishStatusMessage("Verification email could not be sent: "
                                + messageOf(failureOf(task)));
                        return;
                    }
                    publishStatusMessage("A new verification email has been sent.");
                });
    }

    public void checkEmailVerification() {
        FirebaseUser user = authRepository.currentUser();
        if (user == null) {
            state.setValue(ProfileUiState.error("Your session has expired. Sign in again."));
            return;
        }

        authRepository.refreshEmailVerification()
                .continueWithTask(verificationTask -> {
                    if (!verificationTask.isSuccessful()) {
                        return Tasks.forException(failureOf(verificationTask));
                    }
                    if (!Boolean.TRUE.equals(verificationTask.getResult())) {
                        return Tasks.forException(
                                new IllegalStateException("Email is not verified yet. Check your inbox and try again."));
                    }

                    return profileRepository.getAccount(user.getUid())
                            .continueWithTask(accountTask -> {
                                if (!accountTask.isSuccessful()) {
                                    return Tasks.forException(failureOf(accountTask));
                                }
                                AccountProfile account = accountTask.getResult();
                                if ("pending".equals(account.accountStatus)) {
                                    return profileRepository.activateVerifiedAccount(account.uid);
                                }
                                if ("active".equals(account.accountStatus)) {
                                    return Tasks.forResult(null);
                                }
                                return Tasks.forException(
                                        new IllegalStateException("This account cannot be activated."));
                            });
                })
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishStatusMessage(messageOf(failureOf(task)));
                        return;
                    }
                    load();
                });
    }

    public void signOut() {
        authRepository.signOut();
        state.setValue(ProfileUiState.signedOut());
    }

    private void publishStatusMessage(String message) {
        ProfileUiState current = state.getValue();
        if (current != null && current.summary != null) {
            state.setValue(ProfileUiState.loaded(current.summary, message));
        } else {
            state.setValue(ProfileUiState.error(message));
        }
    }

    private void publishError(String action, Exception exception) {
        Log.e(TAG, action, exception);
        state.setValue(ProfileUiState.error(messageOf(exception)));
    }

    private static List<String> detailsFor(String role, DocumentSnapshot profile) {
        List<String> details = new ArrayList<>();
        if (ProfileRepository.ROLE_WORKER.equals(role)) {
            details.add("Category: " + displayValue(profile.getString("category")));
            details.add("Skills: " + displaySkills(profile.get("skills")));
            Long months = profile.getLong("experienceMonths");
            details.add("Experience: " + (months == null ? "Not added" : months + " months"));
        } else {
            details.add("Organization: " + displayValue(profile.getString("organizationName")));
            details.add("Business type: " + displayValue(profile.getString("businessType")));
            details.add("Verification: " + displayValue(profile.getString("verificationStatus")));
        }
        return details;
    }

    private static String displaySkills(Object value) {
        if (!(value instanceof List<?>)) {
            return "Not added";
        }
        List<String> skills = new ArrayList<>();
        for (Object item : (List<?>) value) {
            if (item instanceof String && !((String) item).trim().isEmpty()) {
                skills.add((String) item);
            }
        }
        return skills.isEmpty() ? "Not added" : TextUtils.join(", ", skills);
    }

    private static String displayValue(String value) {
        return value == null || value.trim().isEmpty() ? "Not added" : value;
    }

    private static Exception failureOf(Task<?> task) {
        Exception exception = task.getException();
        return exception != null
                ? exception
                : new IllegalStateException("The profile request did not complete.");
    }

    private static String messageOf(Exception exception) {
        String message = exception.getLocalizedMessage();
        return message == null || message.trim().isEmpty()
                ? "Please try again. If the problem continues, contact support."
                : message;
    }
}
