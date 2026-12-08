package com.skillsathi.feature.profile;

import android.util.Log;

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

import java.util.List;

public final class ProfileEditViewModel extends ViewModel {
    private static final String TAG = "ProfileEditViewModel";

    private final AuthRepository authRepository;
    private final ProfileRepository profileRepository;
    private final MutableLiveData<ProfileEditUiState> state =
            new MutableLiveData<>(ProfileEditUiState.loading());

    public ProfileEditViewModel(AuthRepository authRepository, ProfileRepository profileRepository) {
        this.authRepository = authRepository;
        this.profileRepository = profileRepository;
    }

    public LiveData<ProfileEditUiState> getState() {
        return state;
    }

    public void load() {
        FirebaseUser user = authRepository.currentUser();
        if (user == null) {
            state.setValue(ProfileEditUiState.error("Your session has expired. Sign in again.", null, null));
            return;
        }

        state.setValue(ProfileEditUiState.loading());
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
                                return ProfileEditUiState.ready(account, profile);
                            });
                })
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishError("Profile could not be loaded", failureOf(task), null);
                        return;
                    }
                    state.setValue(task.getResult());
                });
    }

    public void saveWorker(
            String displayName,
            String category,
            String headline,
            String bio,
            List<String> skills,
            int experienceMonths
    ) {
        ProfileEditUiState current = editableAccount(ProfileRepository.ROLE_WORKER);
        if (current == null) {
            return;
        }
        state.setValue(ProfileEditUiState.saving(current.account, current.profile));
        profileRepository.updateWorkerProfile(
                        current.account.uid,
                        displayName,
                        category,
                        headline,
                        bio,
                        skills,
                        experienceMonths)
                .addOnCompleteListener(task -> finishSave(task, current));
    }

    public void saveContractor(
            String displayName,
            String organizationName,
            String businessType,
            String description
    ) {
        ProfileEditUiState current = editableAccount(ProfileRepository.ROLE_CONTRACTOR);
        if (current == null) {
            return;
        }
        state.setValue(ProfileEditUiState.saving(current.account, current.profile));
        profileRepository.updateContractorProfile(
                        current.account.uid,
                        displayName,
                        organizationName,
                        businessType,
                        description)
                .addOnCompleteListener(task -> finishSave(task, current));
    }

    private ProfileEditUiState editableAccount(String expectedRole) {
        ProfileEditUiState current = state.getValue();
        if (current == null
                || current.account == null
                || current.profile == null
                || !expectedRole.equals(current.account.role)) {
            state.setValue(ProfileEditUiState.error(
                    "Profile data is unavailable. Reopen the edit screen and try again.",
                    current == null ? null : current.account,
                    current == null ? null : current.profile));
            return null;
        }
        return current;
    }

    private void finishSave(Task<Void> task, ProfileEditUiState current) {
        if (!task.isSuccessful()) {
            publishError("Profile update failed", failureOf(task), current);
            return;
        }
        state.setValue(ProfileEditUiState.saved());
    }

    private void publishError(String action, Exception exception, ProfileEditUiState current) {
        Log.e(TAG, action, exception);
        state.setValue(ProfileEditUiState.error(
                messageOf(exception),
                current == null ? null : current.account,
                current == null ? null : current.profile));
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
