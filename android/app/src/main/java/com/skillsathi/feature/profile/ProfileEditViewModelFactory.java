package com.skillsathi.feature.profile;

import androidx.annotation.NonNull;
import androidx.lifecycle.ViewModel;
import androidx.lifecycle.ViewModelProvider;

import com.skillsathi.data.AuthRepository;
import com.skillsathi.data.ProfileRepository;

public final class ProfileEditViewModelFactory implements ViewModelProvider.Factory {
    @NonNull
    @Override
    @SuppressWarnings("unchecked")
    public <T extends ViewModel> T create(@NonNull Class<T> modelClass) {
        if (modelClass.isAssignableFrom(ProfileEditViewModel.class)) {
            return (T) new ProfileEditViewModel(new AuthRepository(), new ProfileRepository());
        }
        throw new IllegalArgumentException("Unknown ViewModel class.");
    }
}
