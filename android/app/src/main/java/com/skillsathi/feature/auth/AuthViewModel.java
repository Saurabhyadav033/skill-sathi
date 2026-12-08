package com.skillsathi.feature.auth;

import android.util.Log;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.lifecycle.ViewModel;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.AuthResult;
import com.google.firebase.auth.FirebaseUser;
import com.skillsathi.data.AuthRepository;
import com.skillsathi.data.ProfileRepository;
import com.skillsathi.domain.AccountProfile;

import java.util.List;

public final class AuthViewModel extends ViewModel {
    private static final String TAG = "AuthViewModel";

    private final AuthRepository authRepository;
    private final ProfileRepository profileRepository;
    private final MutableLiveData<AuthUiState> state = new MutableLiveData<>(AuthUiState.idle());

    public AuthViewModel(AuthRepository authRepository, ProfileRepository profileRepository) {
        this.authRepository = authRepository;
        this.profileRepository = profileRepository;
    }

    public LiveData<AuthUiState> getState() {
        return state;
    }

    public void registerWorker(
            String displayName,
            String email,
            String password,
            String category,
            List<String> skills,
            int experienceMonths
    ) {
        register(email, password, user -> profileRepository.createWorkerAccount(
                user.getUid(), displayName, email, category, skills, experienceMonths));
    }

    public void registerContractor(
            String displayName,
            String email,
            String password,
            String organizationName,
            String businessType
    ) {
        register(email, password, user -> profileRepository.createContractorAccount(
                user.getUid(), displayName, email, organizationName, businessType));
    }

    public void signIn(String email, String password, String expectedRole) {
        state.setValue(AuthUiState.loading());

        authRepository.signIn(email, password)
                .continueWithTask(signInTask -> {
                    if (!signInTask.isSuccessful()) {
                        return Tasks.forException(failureOf(signInTask));
                    }

                    AuthResult result = signInTask.getResult();
                    FirebaseUser user = result == null ? null : result.getUser();
                    if (user == null) {
                        return Tasks.forException(
                                new IllegalStateException("Authentication succeeded without a user session."));
                    }

                    return loadAndValidateAccount(user, expectedRole);
                })
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishError("Sign in failed", failureOf(task));
                        return;
                    }

                    AccountProfile account = task.getResult();
                    if (account == null) {
                        publishError("Sign in failed", new IllegalStateException("Account details were unavailable."));
                    } else if (authRepository.currentUser() != null
                            && authRepository.currentUser().isEmailVerified()) {
                        state.setValue(AuthUiState.authenticated(account));
                    } else {
                        state.setValue(AuthUiState.verificationRequired(
                                "Verify your email address to activate your account."));
                    }
                });
    }

    public void resendVerificationEmail() {
        authRepository.sendVerificationEmail()
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishVerificationMessage(
                                "The verification email could not be sent. " + messageOf(failureOf(task)));
                        return;
                    }
                    publishVerificationMessage("A new verification email has been sent.");
                });
    }

    public void checkEmailVerification() {
        state.setValue(AuthUiState.loading());
        authRepository.refreshEmailVerification()
                .continueWithTask(verificationTask -> {
                    if (!verificationTask.isSuccessful()) {
                        return Tasks.forException(failureOf(verificationTask));
                    }
                    if (!Boolean.TRUE.equals(verificationTask.getResult())) {
                        return Tasks.forException(
                                new IllegalStateException("Email is not verified yet. Check your inbox and try again."));
                    }

                    FirebaseUser user = authRepository.currentUser();
                    if (user == null) {
                        return Tasks.forException(new IllegalStateException("Sign in again to continue."));
                    }
                    return loadAndValidateAccount(user, null);
                })
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        state.setValue(AuthUiState.verificationRequired(messageOf(failureOf(task))));
                        return;
                    }
                    state.setValue(AuthUiState.authenticated(task.getResult()));
                });
    }

    public void sendPasswordReset(String email) {
        state.setValue(AuthUiState.loading());
        authRepository.sendPasswordReset(email)
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        Exception exception = failureOf(task);
                        Log.e(TAG, "Password reset failed", exception);
                        state.setValue(AuthUiState.error(
                                "The reset request could not be completed. If the email is registered, try again."));
                        return;
                    }
                    state.setValue(AuthUiState.passwordResetSent(
                            "If an account exists for this email, a password reset link has been sent."));
                });
    }

    private void register(String email, String password, AccountProvisioner provisioner) {
        state.setValue(AuthUiState.loading());

        authRepository.createAccount(email, password)
                .continueWithTask(createTask -> {
                    if (!createTask.isSuccessful()) {
                        return Tasks.forException(failureOf(createTask));
                    }

                    AuthResult result = createTask.getResult();
                    FirebaseUser user = result == null ? null : result.getUser();
                    if (user == null) {
                        return Tasks.forException(
                                new IllegalStateException("Account creation returned no user session."));
                    }

                    return provisioner.provision(user)
                            .continueWithTask(profileTask -> {
                                if (profileTask.isSuccessful()) {
                                    return Tasks.forResult(user);
                                }
                                Exception profileFailure = failureOf(profileTask);
                                return user.delete().continueWithTask(deleteTask -> {
                                    if (!deleteTask.isSuccessful()) {
                                        return Tasks.forException(new IllegalStateException(
                                                "Profile setup failed and the new account could not be removed. "
                                                        + "Sign in and contact support.",
                                                failureOf(deleteTask)));
                                    }
                                    return Tasks.forException(profileFailure);
                                });
                            });
                })
                .addOnCompleteListener(task -> {
                    if (!task.isSuccessful()) {
                        publishError("Registration failed", failureOf(task));
                        return;
                    }

                    state.setValue(AuthUiState.verificationRequired(
                            "Your profile is saved. Verify your email to activate your account."));
                    authRepository.sendVerificationEmail()
                            .addOnCompleteListener(emailTask -> {
                                if (!emailTask.isSuccessful()) {
                                    publishVerificationMessage(
                                            "Your profile is saved, but the verification email could not be sent. "
                                                    + "Use Resend email to try again.");
                                }
                            });
                });
    }

    private Task<AccountProfile> loadAndValidateAccount(FirebaseUser user, String expectedRole) {
        return profileRepository.getAccount(user.getUid())
                .continueWithTask(accountTask -> {
                    if (!accountTask.isSuccessful()) {
                        authRepository.signOut();
                        return Tasks.forException(failureOf(accountTask));
                    }

                    AccountProfile account = accountTask.getResult();
                    if (expectedRole != null && !expectedRole.equals(account.role)) {
                        authRepository.signOut();
                        return Tasks.forException(new IllegalArgumentException(
                                "This account is registered as a " + account.role + ". Choose the matching role."));
                    }
                    if ("suspended".equals(account.accountStatus)) {
                        authRepository.signOut();
                        return Tasks.forException(
                                new IllegalStateException("This account is suspended. Contact Skill Sathi support."));
                    }

                    return authRepository.refreshEmailVerification()
                            .continueWithTask(verificationTask -> {
                                if (!verificationTask.isSuccessful()) {
                                    return Tasks.forException(failureOf(verificationTask));
                                }
                                if (!Boolean.TRUE.equals(verificationTask.getResult())) {
                                    return Tasks.forResult(account);
                                }
                                return activateIfPending(account);
                            });
                });
    }

    private Task<AccountProfile> activateIfPending(AccountProfile account) {
        if ("pending".equals(account.accountStatus)) {
            return profileRepository.activateVerifiedAccount(account.uid)
                    .continueWithTask(activationTask -> {
                        if (!activationTask.isSuccessful()) {
                            return Tasks.forException(failureOf(activationTask));
                        }
                        return profileRepository.getAccount(account.uid);
                    });
        }
        if ("active".equals(account.accountStatus)) {
            return Tasks.forResult(account);
        }
        return Tasks.forException(new IllegalStateException("This account cannot be activated."));
    }

    private void publishError(String action, Exception exception) {
        Log.e(TAG, action, exception);
        state.setValue(AuthUiState.error(messageOf(exception)));
    }

    private void publishVerificationMessage(String message) {
        state.setValue(AuthUiState.verificationRequired(message));
    }

    private static Exception failureOf(Task<?> task) {
        Exception exception = task.getException();
        return exception != null
                ? exception
                : new IllegalStateException("The request did not complete.");
    }

    private static String messageOf(Exception exception) {
        String message = exception.getLocalizedMessage();
        return message == null || message.trim().isEmpty()
                ? "Please try again. If the problem continues, contact support."
                : message;
    }

    private interface AccountProvisioner {
        Task<Void> provision(FirebaseUser user);
    }
}
