package com.skillsathi.feature.profile;

import androidx.annotation.NonNull;
import androidx.lifecycle.ViewModel;
import androidx.lifecycle.ViewModelProvider;

import com.skillsathi.data.AuthRepository;
import com.skillsathi.data.ProfileRepository;

public final class ProfileViewModelFactory implements ViewModelProvider.Factory {
    @NonNull
    @Override
    public <T extends ViewModel> T create(@NonNull Class<T> modelClass) {
        if (modelClass.isAssignableFrom(ProfileViewModel.class)) {
            return modelClass.cast(new ProfileViewModel(new AuthRepository(), new ProfileRepository()));
        }
        throw new IllegalArgumentException("Unsupported ViewModel: " + modelClass.getName());
    }
}
